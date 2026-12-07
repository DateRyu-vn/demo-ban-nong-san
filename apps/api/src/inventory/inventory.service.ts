import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { formatDateOnly, parseDateOnly, startOfDayVN, todayVN } from '../common/dates';
import { skipTake } from '../common/pagination';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { AdjustLotDto, AdjustmentQuery, CreateLotDto, LotQuery, MovementQuery } from './inventory.dto';

const EXPIRING_DAYS = 14; // lô hết hạn trong 14 ngày tới thì cảnh báo

export interface StockRow {
  productId: number;
  code: string;
  name: string;
  minStockKg: number;
  onHandKg: number; // tổng đang có trong kho (kể cả lô quá hạn)
  reservedKg: number; // đã giữ cho đơn
  expiredKg: number; // nằm trong lô đã quá hạn, không được bán
  availableKg: number; // CÓ THỂ BÁN = (đang có - đã giữ), trừ lô quá hạn nếu đang bật chặn bán
  lotCount: number; // số lô còn hàng
  nearestExpiry: string | null;
  lowStock: boolean; // availableKg < minStockKg
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** Tồn kho tổng hợp theo sản phẩm (một câu SQL gộp từ bảng lots) */
  async stockSummary(): Promise<StockRow[]> {
    const today = todayVN();
    // Cài đặt "chặn bán lô quá hạn": bật thì lô quá hạn không tính vào "có thể bán"
    const blockExpired = await this.settings.get('blockExpiredLots');
    const sellable = blockExpired
      ? Prisma.sql`l.expiry_date IS NULL OR l.expiry_date >= ${today}::date`
      : Prisma.sql`TRUE`;
    const rows = await this.prisma.$queryRaw<
      {
        id: number;
        code: string;
        name: string;
        min_stock_kg: number;
        on_hand: bigint;
        reserved: bigint;
        expired: bigint;
        available: bigint;
        lot_count: bigint;
        nearest_expiry: Date | null;
      }[]
    >`
      SELECT p.id, p.code, p.name, p.min_stock_kg,
             COALESCE(SUM(l.on_hand_kg), 0)  AS on_hand,
             COALESCE(SUM(l.reserved_kg), 0) AS reserved,
             COALESCE(SUM(l.on_hand_kg) FILTER (WHERE l.expiry_date < ${today}::date), 0) AS expired,
             COALESCE(SUM(l.on_hand_kg - l.reserved_kg) FILTER (WHERE ${sellable}), 0) AS available,
             COUNT(l.id) FILTER (WHERE l.on_hand_kg > 0) AS lot_count,
             MIN(l.expiry_date) FILTER (WHERE l.on_hand_kg > 0 AND l.expiry_date >= ${today}::date) AS nearest_expiry
      FROM products p
      LEFT JOIN lots l ON l.product_id = p.id
      WHERE p.is_active
      GROUP BY p.id
      ORDER BY p.id`;

    // SUM/COUNT của PostgreSQL trả về bigint → đổi sang number (khối lượng vài nghìn tấn vẫn an toàn)
    return rows.map((r) => {
      const available = Number(r.available);
      return {
        productId: r.id,
        code: r.code,
        name: r.name,
        minStockKg: r.min_stock_kg,
        onHandKg: Number(r.on_hand),
        reservedKg: Number(r.reserved),
        expiredKg: Number(r.expired),
        availableKg: available,
        lotCount: Number(r.lot_count),
        nearestExpiry: r.nearest_expiry ? formatDateOnly(r.nearest_expiry) : null,
        lowStock: available < r.min_stock_kg,
      };
    });
  }

  /** Danh sách lô, mặc định lô còn hàng xếp theo FIFO (sản xuất sớm trước) */
  async listLots(q: LotQuery) {
    const today = todayVN();
    const soon = new Date(today.getTime() + EXPIRING_DAYS * 86_400_000);
    const statusWhere: Record<string, Prisma.LotWhereInput> = {
      in_stock: { onHandKg: { gt: 0 } },
      expiring: { onHandKg: { gt: 0 }, expiryDate: { gte: today, lt: soon } },
      expired: { onHandKg: { gt: 0 }, expiryDate: { lt: today } },
      empty: { onHandKg: 0 },
      all: {},
    };
    const where: Prisma.LotWhereInput = { productId: q.productId, ...statusWhere[q.status] };

    const [lots, total] = await this.prisma.$transaction([
      this.prisma.lot.findMany({
        where,
        orderBy: [{ productionDate: 'asc' }, { id: 'asc' }],
        include: { product: { select: { code: true, name: true } } },
        ...skipTake(q),
      }),
      this.prisma.lot.count({ where }),
    ]);
    const items = lots.map((l) => ({
      ...l,
      availableKg: l.onHandKg - l.reservedKg,
      isExpired: l.expiryDate !== null && l.expiryDate < today,
    }));
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Chi tiết lô: lịch sử kho + đã giao cho khách nào (truy xuất nguồn gốc) */
  async lotDetail(id: number) {
    const lot = await this.prisma.lot.findUnique({
      where: { id },
      include: {
        product: { select: { code: true, name: true, fatPct: true, starchPct: true, moisturePct: true } },
        receivedBy: { select: { fullName: true } },
        movements: {
          orderBy: { createdAt: 'asc' },
          include: { order: { select: { code: true } }, createdBy: { select: { fullName: true } } },
        },
        deliveryLines: {
          include: {
            delivery: {
              select: {
                code: true,
                weighedAt: true,
                vehiclePlate: true,
                order: { select: { code: true, customer: { select: { code: true, name: true } } } },
              },
            },
          },
        },
      },
    });
    if (!lot) throw new NotFoundException('Không tìm thấy lô');
    return { ...lot, availableKg: lot.onHandKg - lot.reservedKg };
  }

  /**
   * Phiếu nhập lô: tạo lô + ghi lịch sử RECEIPT + nhật ký, trong một transaction.
   * Mã lô: L-<mã SP>-<YYMMDD>-<id>. Gắn id (do sequence cấp, luôn duy nhất) để hai phiếu nhập
   * cùng sản phẩm cùng ngày không bao giờ trùng mã.
   */
  async createLot(dto: CreateLotDto, userId: number) {
    const productionDate = parseDateOnly(dto.productionDate);
    const expiryDate = dto.expiryDate ? parseDateOnly(dto.expiryDate) : null;
    if (productionDate > todayVN()) throw new BadRequestException('Ngày sản xuất không được ở tương lai');
    if (expiryDate && expiryDate <= productionDate) {
      throw new BadRequestException('Hạn dùng phải sau ngày sản xuất');
    }

    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new BadRequestException('Sản phẩm không tồn tại');
    if (!product.isActive) throw new BadRequestException('Sản phẩm đã ngừng kinh doanh');

    return this.prisma.$transaction(async (tx) => {
      const lot = await tx.lot.create({
        data: {
          code: `TMP-${randomUUID()}`,
          productId: product.id,
          productionDate,
          expiryDate,
          fatPct: dto.fatPct,
          starchPct: dto.starchPct,
          moisturePct: dto.moisturePct,
          receivedKg: dto.receivedKg,
          onHandKg: dto.receivedKg,
          reservedKg: 0,
          receivedById: userId,
          note: dto.note,
        },
      });
      const yymmdd = formatDateOnly(productionDate).slice(2).replaceAll('-', '');
      const code = `L-${product.code}-${yymmdd}-${String(lot.id).padStart(4, '0')}`;
      const saved = await tx.lot.update({ where: { id: lot.id }, data: { code } });

      await tx.stockMovement.create({
        data: { lotId: lot.id, type: 'RECEIPT', qtyKg: dto.receivedKg, note: 'Nhập lô', createdById: userId },
      });
      await tx.auditLog.create({
        data: { userId, action: 'LOT_RECEIVE', entityType: 'Lot', entityId: String(lot.id), detail: { code, kg: dto.receivedKg } },
      });
      return saved;
    });
  }

  // ─────────── Kiểm kê ───────────

  /**
   * Thủ kho lập phiếu kiểm kê: nhập số kg ĐẾM ĐƯỢC, hệ thống tính chênh lệch = đếm được − trên hệ thống.
   * - Cài đặt "kiểm kê cần Chủ duyệt" TẮT, hoặc người lập là Chủ → áp dụng vào tồn ngay.
   * - Cài đặt BẬT → phiếu ở trạng thái PENDING, tồn kho chưa đổi cho đến khi Chủ duyệt.
   */
  async requestAdjustment(lotId: number, dto: AdjustLotDto, user: AuthUser) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const lot = await this.lockLot(tx, lotId);
        const deltaKg = dto.countedKg - lot.on_hand_kg;
        if (deltaKg === 0) throw new BadRequestException('Số đếm được bằng số trên hệ thống, không cần điều chỉnh');

        const needsApproval = (await this.settings.get('adjustmentRequiresApproval', tx)) && user.role !== 'OWNER';
        const now = new Date();
        const adjustment = await tx.stockAdjustment.create({
          data: {
            lotId,
            systemKg: lot.on_hand_kg,
            countedKg: dto.countedKg,
            deltaKg,
            reason: dto.reason,
            requestedById: user.id,
            status: needsApproval ? 'PENDING' : 'APPROVED',
            ...(!needsApproval && { reviewedById: user.id, reviewedAt: now, reviewNote: 'Tự áp dụng (không cần duyệt)' }),
          },
        });
        if (!needsApproval) await this.applyDelta(tx, lotId, deltaKg, dto.reason, user.id);

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: needsApproval ? 'LOT_ADJUST_REQUEST' : 'LOT_ADJUST',
            entityType: 'Lot',
            entityId: String(lotId),
            detail: { adjustmentId: adjustment.id, code: lot.code, systemKg: lot.on_hand_kg, countedKg: dto.countedKg, deltaKg },
          },
        });
        return adjustment;
      });
    } catch (e) {
      // Vi phạm unique index "mỗi lô một phiếu đang chờ"
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Lô này đang có một phiếu kiểm kê chờ duyệt');
      }
      throw e;
    }
  }

  /**
   * Chủ duyệt phiếu: áp chênh lệch đã ghi trên phiếu vào tồn HIỆN TẠI của lô.
   * (Áp chênh lệch chứ không ghi đè bằng số đếm, vì từ lúc đếm đến lúc duyệt lô có thể đã xuất giao.)
   */
  async approveAdjustment(id: number, ownerId: number, note?: string) {
    return this.prisma.$transaction(async (tx) => {
      // "Giành" phiếu bằng UPDATE có điều kiện: hai lần bấm duyệt cùng lúc thì chỉ một lần thành công
      const claimed = await tx.stockAdjustment.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedById: ownerId, reviewedAt: new Date(), reviewNote: note },
      });
      if (claimed.count === 0) throw new ConflictException('Phiếu không tồn tại hoặc đã được xử lý');

      const adj = await tx.stockAdjustment.findUniqueOrThrow({ where: { id } });
      const result = await this.applyDelta(tx, adj.lotId, adj.deltaKg, adj.reason, ownerId);
      await tx.auditLog.create({
        data: { userId: ownerId, action: 'LOT_ADJUST_APPROVE', entityType: 'Lot', entityId: String(adj.lotId), detail: { adjustmentId: id, ...result } },
      });
      return tx.stockAdjustment.findUniqueOrThrow({ where: { id } });
    });
  }

  async rejectAdjustment(id: number, ownerId: number, note: string) {
    const claimed = await this.prisma.stockAdjustment.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'REJECTED', reviewedById: ownerId, reviewedAt: new Date(), reviewNote: note },
    });
    if (claimed.count === 0) throw new ConflictException('Phiếu không tồn tại hoặc đã được xử lý');
    await this.prisma.auditLog.create({
      data: { userId: ownerId, action: 'LOT_ADJUST_REJECT', entityType: 'StockAdjustment', entityId: String(id), detail: { note } },
    });
    return this.prisma.stockAdjustment.findUniqueOrThrow({ where: { id } });
  }

  async listAdjustments(q: AdjustmentQuery) {
    const where: Prisma.StockAdjustmentWhereInput = { status: q.status, lotId: q.lotId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockAdjustment.findMany({
        where,
        orderBy: { requestedAt: 'desc' },
        include: {
          lot: { select: { code: true, onHandKg: true, reservedKg: true, product: { select: { code: true, name: true } } } },
          requestedBy: { select: { fullName: true } },
          reviewedBy: { select: { fullName: true } },
        },
        ...skipTake(q),
      }),
      this.prisma.stockAdjustment.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /**
   * SELECT ... FOR UPDATE: KHOÁ dòng lô đến hết transaction. Người khác muốn sửa lô này
   * (giữ hàng, xuất giao, kiểm kê) phải chờ, nên mọi phép tính dựa trên con số mới nhất.
   */
  private async lockLot(tx: Prisma.TransactionClient, lotId: number) {
    const [lot] = await tx.$queryRaw<{ id: number; code: string; on_hand_kg: number; reserved_kg: number }[]>`
      SELECT id, code, on_hand_kg, reserved_kg FROM lots WHERE id = ${lotId} FOR UPDATE`;
    if (!lot) throw new NotFoundException('Không tìm thấy lô');
    return lot;
  }

  /** Cộng chênh lệch vào tồn của lô + ghi lịch sử ADJUST. Không cho xuống dưới phần đang giữ cho đơn. */
  private async applyDelta(tx: Prisma.TransactionClient, lotId: number, deltaKg: number, reason: string, userId: number) {
    const lot = await this.lockLot(tx, lotId);
    const afterKg = lot.on_hand_kg + deltaKg;
    if (afterKg < lot.reserved_kg) {
      throw new BadRequestException(
        `Lô ${lot.code} đang giữ ${lot.reserved_kg} kg cho đơn hàng, không thể còn ${afterKg} kg. Hãy xử lý đơn trước.`,
      );
    }
    await tx.lot.update({ where: { id: lotId }, data: { onHandKg: afterKg } });
    await tx.stockMovement.create({ data: { lotId, type: 'ADJUST', qtyKg: deltaKg, note: reason, createdById: userId } });
    return { code: lot.code, beforeKg: lot.on_hand_kg, afterKg, deltaKg };
  }

  /** Lịch sử kho, mới nhất trước */
  async listMovements(q: MovementQuery) {
    const where: Prisma.StockMovementWhereInput = {
      lotId: q.lotId,
      type: q.type,
      ...(q.productId && { lot: { productId: q.productId } }),
      ...((q.from || q.to) && {
        createdAt: {
          ...(q.from && { gte: startOfDayVN(q.from) }),
          // "đến ngày X" = trước 00:00 ngày X+1
          ...(q.to && { lt: new Date(startOfDayVN(q.to).getTime() + 86_400_000) }),
        },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          lot: { select: { code: true, product: { select: { code: true, name: true } } } },
          order: { select: { code: true } },
          delivery: { select: { code: true } },
          createdBy: { select: { fullName: true } },
        },
        ...skipTake(q),
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }
}
