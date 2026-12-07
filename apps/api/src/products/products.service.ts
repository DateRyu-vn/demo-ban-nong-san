import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Page, skipTake } from '../common/pagination';
import { PricingService } from '../pricing/pricing.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, ProductQuery, UpdateProductDto } from './products.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
  ) {}

  async list(q: ProductQuery): Promise<Page<Prisma.ProductGetPayload<object>>> {
    const where: Prisma.ProductWhereInput = {
      category: q.category,
      isActive: q.active,
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { code: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, orderBy: { id: 'asc' }, ...skipTake(q) }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Chi tiết sản phẩm + giá đang áp dụng theo từng nhóm khách + lịch sử giá */
  async detail(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');

    const current = (await this.pricing.currentPrices()).filter((p) => p.productId === id);
    const priceHistory = await this.pricing.history(id);
    return { ...product, currentPrices: current, priceHistory };
  }

  async create(dto: CreateProductDto) {
    try {
      return await this.prisma.product.create({
        data: { ...dto, slug: dto.code.toLowerCase() },
      });
    } catch (e) {
      throw this.mapUniqueError(e);
    }
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.ensureExists(id);
    // Không cho đổi mã sản phẩm: mã in trên chứng từ cũ, đổi sẽ gây nhầm lẫn
    const { code: _ignored, ...data } = dto;
    return this.prisma.product.update({ where: { id }, data });
  }

  private async ensureExists(id: number) {
    const found = await this.prisma.product.count({ where: { id } });
    if (!found) throw new NotFoundException('Không tìm thấy sản phẩm');
  }

  private mapUniqueError(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return new ConflictException('Mã sản phẩm đã tồn tại');
    }
    return e;
  }
}
