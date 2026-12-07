import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { todayVN } from '../common/dates';

type Tx = Prisma.TransactionClient;

interface LockedLot {
  id: number;
  product_id: number;
  code: string;
  on_hand_kg: number;
  reserved_kg: number;
  production_date: Date;
}

/**
 * GIỮ HÀNG / BỎ GIỮ HÀNG theo lô. Mọi hàm ở đây đều chạy BÊN TRONG transaction của người gọi
 * (xác nhận đơn, huỷ đơn, hoàn tất đơn), nên hoặc tất cả cùng thành công, hoặc không có gì thay đổi.
 *
 * Chống xuất quá tồn bằng hai lớp:
 *  1) SELECT ... FOR UPDATE khoá các lô liên quan: hai đơn cùng lúc tranh một lô thì đơn sau
 *     phải CHỜ đơn trước commit, rồi mới đọc được số còn lại mới nhất.
 *  2) UPDATE có điều kiện "... AND on_hand_kg - reserved_kg >= x", cộng với CHECK
 *     reserved_kg <= on_hand_kg trong CSDL: dù code có sai, CSDL vẫn không cho giữ quá số đang có.
 */
@Injectable()
export class StockReservationService {
  /**
   * Giữ đủ hàng cho mọi dòng của đơn, lấy lô cũ trước (FIFO). Thiếu bất kỳ dòng nào → báo lỗi,
   * transaction bị huỷ toàn bộ (không giữ một phần).
   */
  async reserveForOrder(
    tx: Tx,
    order: { id: number; code: string },
    items: { id: number; productId: number; quantityKg: number; productName: string }[],
    opts: { blockExpiredLots: boolean; userId: number },
  ) {
    const productIds = items.map((i) => i.productId);
    const expiryFilter = opts.blockExpiredLots
      ? Prisma.sql`AND (expiry_date IS NULL OR expiry_date >= ${todayVN()}::date)`
      : Prisma.empty;

    // Khoá TẤT CẢ lô còn hàng của các sản phẩm trong đơn, theo thứ tự id.
    // Luôn khoá theo cùng một thứ tự → hai đơn không bao giờ chờ nhau vòng tròn (deadlock).
    const lots = await tx.$queryRaw<LockedLot[]>`
      SELECT id, product_id, code, on_hand_kg, reserved_kg, production_date
      FROM lots
      WHERE product_id IN (${Prisma.join(productIds)})
        AND on_hand_kg > reserved_kg
        ${expiryFilter}
      ORDER BY id
      FOR UPDATE`;

    // Đã khoá xong, các con số dưới đây là mới nhất. Chia hàng theo FIFO (ngày sản xuất sớm trước).
    const fifo = [...lots].sort((a, b) => a.production_date.getTime() - b.production_date.getTime() || a.id - b.id);
    const plan: { orderItemId: number; lot: LockedLot; kg: number }[] = [];
    const shortages: string[] = [];

    for (const item of items) {
      let need = item.quantityKg;
      for (const lot of fifo) {
        if (need === 0) break;
        if (lot.product_id !== item.productId) continue;
        const free = lot.on_hand_kg - lot.reserved_kg;
        if (free <= 0) continue;
        const take = Math.min(free, need);
        plan.push({ orderItemId: item.id, lot, kg: take });
        lot.reserved_kg += take; // cập nhật bản sao trong bộ nhớ để dòng sau không lấy trùng
        need -= take;
      }
      if (need > 0) shortages.push(`${item.productName}: thiếu ${need.toLocaleString('vi-VN')} kg`);
    }
    if (shortages.length > 0) {
      throw new ConflictException({ message: 'Không đủ hàng để giữ cho đơn', shortages });
    }

    for (const p of plan) {
      // Lớp bảo vệ thứ hai: chỉ cộng khi lô còn đủ. 0 dòng bị ảnh hưởng nghĩa là có lỗi logic → huỷ.
      const affected = await tx.$executeRaw`
        UPDATE lots SET reserved_kg = reserved_kg + ${p.kg}
        WHERE id = ${p.lot.id} AND on_hand_kg - reserved_kg >= ${p.kg}`;
      if (affected !== 1) throw new ConflictException(`Lô ${p.lot.code} không còn đủ hàng`);

      await tx.orderAllocation.create({ data: { orderItemId: p.orderItemId, lotId: p.lot.id, reservedKg: p.kg } });
      await tx.stockMovement.create({
        data: { lotId: p.lot.id, type: 'RESERVE', qtyKg: p.kg, orderId: order.id, note: `Giữ hàng cho ${order.code}`, createdById: opts.userId },
      });
    }
    return plan.map((p) => ({ orderItemId: p.orderItemId, lotId: p.lot.id, lotCode: p.lot.code, kg: p.kg }));
  }

  /**
   * Bỏ giữ toàn bộ phần còn đang giữ của một đơn (huỷ đơn, hoặc phần chênh còn lại khi hoàn tất).
   */
  async releaseForOrder(tx: Tx, order: { id: number; code: string }, note: string, userId: number) {
    const allocations = await tx.orderAllocation.findMany({
      where: { orderItem: { orderId: order.id }, reservedKg: { gt: 0 } },
      orderBy: { lotId: 'asc' }, // cùng thứ tự khoá với khi giữ hàng
    });
    for (const a of allocations) {
      await tx.$executeRaw`UPDATE lots SET reserved_kg = reserved_kg - ${a.reservedKg} WHERE id = ${a.lotId}`;
      await tx.orderAllocation.update({ where: { id: a.id }, data: { reservedKg: 0 } });
      await tx.stockMovement.create({
        data: { lotId: a.lotId, type: 'RELEASE', qtyKg: a.reservedKg, orderId: order.id, note: `${note} ${order.code}`, createdById: userId },
      });
    }
    return allocations.reduce((sum, a) => sum + a.reservedKg, 0);
  }
}
