import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { docCode } from '../common/codes';
import { todayVN } from '../common/dates';
import { lineAmount, vatAmount } from '../common/money';
import { LinePricingService } from './line-pricing.service';
import { PrismaService } from '../prisma/prisma.service';
import { lockOrder, TX_OPTIONS } from './orders.service';
import { CreateDeliveryDto } from './sales.dto';
import { StockReservationService } from './stock-reservation.service';

// Cân thực tế được vượt khối lượng đặt tối đa 5% (cân dư); vượt hơn coi như nhập nhầm
const OVER_DELIVERY_TOLERANCE = 0.05;

/**
 * Sau khi đơn đã giữ hàng: giao hàng theo chuyến (phiếu cân) → hoàn tất (chốt tiền theo cân).
 * Thu tiền nằm ở PaymentsService (phiếu thu theo khách, gạch nợ nhiều đơn).
 */
@Injectable()
export class FulfillmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservation: StockReservationService,
  ) {}

  // ─────────── Phiếu giao kiêm phiếu cân ───────────

  /**
   * Một chuyến xe: cân cả xe (gross), cân xe rỗng (tare) → net = gross - tare.
   * Thủ kho chia net cho từng dòng đơn. Hệ thống tự xuất từ các lô ĐÃ GIỮ cho dòng đó (lô cũ trước):
   *  - trừ tồn (on_hand) theo số cân, trừ phần đang giữ (reserved) tương ứng;
   *  - cân dư hơn phần đã giữ thì lấy thêm phần còn trống của chính các lô đó.
   */
  async createDelivery(orderId: number, dto: CreateDeliveryDto, userId: number) {
    const netKg = dto.grossKg - dto.tareKg;
    if (netKg <= 0) throw new BadRequestException('Cân cả xe phải lớn hơn cân xe rỗng');
    const linesTotal = dto.lines.reduce((s, l) => s + l.qtyKg, 0);
    if (linesTotal !== netKg) {
      throw new BadRequestException(`Tổng các dòng (${linesTotal} kg) phải bằng khối lượng hàng trên cân (${netKg} kg)`);
    }
    const itemIds = dto.lines.map((l) => l.orderItemId);
    if (new Set(itemIds).size !== itemIds.length) throw new BadRequestException('Mỗi dòng đơn chỉ ghi một lần trên phiếu');

    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId, ['CONFIRMED', 'DELIVERING']);
      const items = await tx.orderItem.findMany({
        where: { orderId, id: { in: itemIds } },
        include: { allocations: { include: { lot: { select: { productionDate: true } } } }, product: { select: { name: true } } },
      });
      if (items.length !== itemIds.length) throw new BadRequestException('Có dòng không thuộc đơn này');

      // Khoá các lô sẽ xuất, theo thứ tự id (cùng thứ tự với lúc giữ hàng → không deadlock)
      const lotIds = [...new Set(items.flatMap((i) => i.allocations.map((a) => a.lotId)))].sort((a, b) => a - b);
      if (lotIds.length === 0) throw new ConflictException('Đơn chưa giữ hàng ở lô nào');
      const lots = await tx.$queryRaw<{ id: number; code: string; on_hand_kg: number; reserved_kg: number }[]>`
        SELECT id, code, on_hand_kg, reserved_kg FROM lots WHERE id IN (${Prisma.join(lotIds)}) ORDER BY id FOR UPDATE`;

      const delivery = await tx.delivery.create({
        data: {
          code: `TMP-${randomUUID()}`,
          orderId,
          vehiclePlate: dto.vehiclePlate.toUpperCase(),
          driverName: dto.driverName,
          grossKg: dto.grossKg,
          tareKg: dto.tareKg,
          netKg,
          note: dto.note,
          createdById: userId,
        },
      });

      for (const line of dto.lines) {
        const item = items.find((i) => i.id === line.orderItemId)!;
        const maxKg = Math.floor(item.quantityKg * (1 + OVER_DELIVERY_TOLERANCE));
        if (item.deliveredKg + line.qtyKg > maxKg) {
          throw new BadRequestException(
            `${item.product.name}: đã giao ${item.deliveredKg} kg, giao thêm ${line.qtyKg} kg sẽ vượt quá ${maxKg} kg (đặt ${item.quantityKg} kg + 5%)`,
          );
        }

        let remaining = line.qtyKg;
        const allocs = [...item.allocations].sort(
          (a, b) => a.lot.productionDate.getTime() - b.lot.productionDate.getTime() || a.lotId - b.lotId,
        );
        // Lượt 1: xuất từ phần đã giữ. Lượt 2 (cân dư): lấy phần còn trống của cùng các lô.
        for (const pass of ['reserved', 'free'] as const) {
          for (const a of allocs) {
            if (remaining === 0) break;
            const lot = lots.find((l) => l.id === a.lotId)!;
            const available = pass === 'reserved' ? a.reservedKg : lot.on_hand_kg - lot.reserved_kg;
            const take = Math.min(available, remaining);
            if (take <= 0) continue;
            const fromReserved = pass === 'reserved' ? take : 0;

            await tx.lot.update({
              where: { id: lot.id },
              data: { onHandKg: { decrement: take }, reservedKg: { decrement: fromReserved } },
            });
            lot.on_hand_kg -= take;
            lot.reserved_kg -= fromReserved;
            if (fromReserved > 0) {
              await tx.orderAllocation.update({ where: { id: a.id }, data: { reservedKg: { decrement: fromReserved } } });
              a.reservedKg -= fromReserved;
            }
            await tx.deliveryLine.create({ data: { deliveryId: delivery.id, orderItemId: item.id, lotId: lot.id, qtyKg: take } });
            await tx.stockMovement.create({
              data: { lotId: lot.id, type: 'ISSUE', qtyKg: take, orderId, deliveryId: delivery.id, note: `Xuất giao ${order.code}`, createdById: userId },
            });
            remaining -= take;
          }
        }
        if (remaining > 0) {
          throw new ConflictException(`${item.product.name}: các lô đã giữ không còn đủ ${remaining} kg để giao`);
        }
        await tx.orderItem.update({ where: { id: item.id }, data: { deliveredKg: { increment: line.qtyKg } } });
      }

      const code = docCode('PG', delivery.createdAt, delivery.id);
      await tx.delivery.update({ where: { id: delivery.id }, data: { code } });
      await tx.order.update({ where: { id: orderId }, data: { status: 'DELIVERING' } });
      await tx.auditLog.create({
        data: { userId, action: 'DELIVERY_CREATE', entityType: 'Order', entityId: String(orderId), detail: { code, orderCode: order.code, netKg } },
      });
      return tx.delivery.findUniqueOrThrow({ where: { id: delivery.id }, include: { lines: true } });
    }, TX_OPTIONS);
  }

  // ─────────── Hoàn tất đơn ───────────

  /**
   * Giao xong: bỏ giữ phần chênh còn lại, TÍNH LẠI tiền theo khối lượng cân thực tế,
   * đặt hạn trả = hôm nay + số ngày được nợ của khách. Từ đây đơn bắt đầu tính vào công nợ.
   */
  async complete(orderId: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId, ['DELIVERING']);
      const full = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { items: true, customer: { select: { paymentTermDays: true } } },
      });

      const releasedKg = await this.reservation.releaseForOrder(tx, order, 'Bỏ giữ phần chênh cân', userId);

      // Tính lại tiền hàng và thuế từng dòng theo số cân, với thuế suất đã chép vào dòng lúc tạo đơn
      const lines = [];
      for (const item of full.items) {
        const amount = lineAmount(item.deliveredKg, item.pricePerTon);
        const vat = vatAmount(amount, item.vatRate);
        lines.push({ lineAmount: amount, vatAmount: vat });
        await tx.orderItem.update({ where: { id: item.id }, data: { lineAmount: amount, vatAmount: vat } });
      }
      const totals = LinePricingService.totals(lines, full.shippingFee);

      const today = todayVN();
      const dueDate = new Date(today.getTime() + full.customer.paymentTermDays * 86_400_000);
      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: 'COMPLETED', ...totals, completedAt: new Date(), dueDate },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: 'ORDER_COMPLETE',
          entityType: 'Order',
          entityId: String(orderId),
          detail: { code: order.code, estimatedTotal: full.totalAmount.toString(), finalTotal: totals.totalAmount.toString(), releasedKg },
        },
      });
      return updated;
    }, TX_OPTIONS);
  }
}
