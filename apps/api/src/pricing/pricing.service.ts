import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PriceGroup } from '@prisma/client';
import { formatDateOnly, parseDateOnly, todayVN } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePriceChangeDto } from './pricing.dto';

export interface CurrentPriceRow {
  productId: number;
  priceGroup: PriceGroup;
  pricePerTon: string; // Decimal trả về dạng chuỗi để không mất chính xác
  effectiveFrom: string; // YYYY-MM-DD
}

@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Giá áp dụng cho MỘT sản phẩm, MỘT nhóm khách tại một ngày:
   * dòng có effective_from lớn nhất mà <= ngày đó.
   * Hàm này được dùng khi lập báo giá / đơn hàng (bước 6) để gợi ý giá.
   */
  async getPrice(productId: number, priceGroup: PriceGroup, date: Date = todayVN()) {
    const row = await this.prisma.priceListItem.findFirst({
      where: { productId, priceGroup, effectiveFrom: { lte: date } },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!row) {
      throw new NotFoundException(`Sản phẩm #${productId} chưa có giá cho nhóm ${priceGroup} tại ngày ${formatDateOnly(date)}`);
    }
    return row;
  }

  /**
   * Bảng giá đang áp dụng của TẤT CẢ sản phẩm × nhóm khách tại một ngày.
   * DISTINCT ON của PostgreSQL: với mỗi (sản phẩm, nhóm) chỉ lấy dòng đầu tiên
   * theo thứ tự effective_from giảm dần, tức là dòng mới nhất còn hiệu lực.
   */
  async currentPrices(date: Date = todayVN()): Promise<CurrentPriceRow[]> {
    const rows = await this.prisma.$queryRaw<
      { product_id: number; price_group: PriceGroup; price_per_ton: Prisma.Decimal; effective_from: Date }[]
    >`
      SELECT DISTINCT ON (product_id, price_group)
             product_id, price_group, price_per_ton, effective_from
      FROM price_list_items
      WHERE effective_from <= ${date}::date
      ORDER BY product_id, price_group, effective_from DESC`;

    return rows.map((r) => ({
      productId: r.product_id,
      priceGroup: r.price_group,
      pricePerTon: r.price_per_ton.toString(),
      effectiveFrom: formatDateOnly(r.effective_from),
    }));
  }

  /** Lịch sử giá của một sản phẩm (mới nhất trước), gồm cả giá đã lên lịch cho tương lai. */
  history(productId: number) {
    return this.prisma.priceListItem.findMany({
      where: { productId },
      orderBy: [{ effectiveFrom: 'desc' }, { priceGroup: 'asc' }],
      include: { createdBy: { select: { fullName: true } } },
    });
  }

  /**
   * Đợt đổi giá: nhiều dòng giá cùng một ngày hiệu lực, ghi trong một transaction
   * (hoặc tất cả thành công, hoặc không dòng nào được ghi).
   * Chỉ được đặt giá từ HÔM NAY trở đi: không sửa quá khứ, vì đơn cũ đã chốt theo giá cũ.
   */
  async createPriceChange(dto: CreatePriceChangeDto, userId: number) {
    const effectiveFrom = parseDateOnly(dto.effectiveFrom);
    if (effectiveFrom < todayVN()) {
      throw new BadRequestException('Ngày hiệu lực không được trước hôm nay');
    }

    const productIds = [...new Set(dto.items.map((i) => i.productId))];
    const found = await this.prisma.product.count({ where: { id: { in: productIds } } });
    if (found !== productIds.length) throw new BadRequestException('Có sản phẩm không tồn tại');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.priceListItem.createManyAndReturn({
          data: dto.items.map((i) => ({
            productId: i.productId,
            priceGroup: i.priceGroup,
            pricePerTon: i.pricePerTon,
            effectiveFrom,
            note: dto.note,
            createdById: userId,
          })),
        });
        await tx.auditLog.create({
          data: {
            userId,
            action: 'PRICE_CHANGE',
            entityType: 'PriceListItem',
            entityId: created.map((c) => c.id).join(','),
            detail: { effectiveFrom: dto.effectiveFrom, count: created.length, note: dto.note ?? null },
          },
        });
        return created;
      });
    } catch (e) {
      // Trùng (sản phẩm, nhóm, ngày hiệu lực) → vi phạm khoá UNIQUE
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Đã có giá cho sản phẩm/nhóm khách này ở ngày hiệu lực đó');
      }
      throw e;
    }
  }
}
