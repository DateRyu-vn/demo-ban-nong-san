import { BadRequestException, Injectable } from '@nestjs/common';
import { Customer, Prisma } from '@prisma/client';
import { lineAmount } from '../common/money';
import { PricingService } from '../pricing/pricing.service';
import { PrismaService } from '../prisma/prisma.service';
import { LineInputDto } from './sales.dto';

export interface PricedLine {
  productId: number;
  quantityKg: number;
  pricePerTon: Prisma.Decimal; // giá CHỐT, sẽ được sao chép vào dòng báo giá / dòng đơn
  lineAmount: Prisma.Decimal;
}

/**
 * Kiểm tra và định giá các dòng hàng cho báo giá / đơn hàng.
 * - Sản phẩm phải đang kinh doanh, khối lượng phải chẵn theo đơn vị bán (bao 50 kg → bội số 50).
 * - Không nhập giá → lấy giá bảng giá theo nhóm của khách tại hôm nay.
 */
@Injectable()
export class LinePricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
  ) {}

  async priceLines(customer: Customer, items: LineInputDto[]): Promise<PricedLine[]> {
    const ids = items.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Mỗi sản phẩm chỉ được xuất hiện một lần');

    const products = await this.prisma.product.findMany({ where: { id: { in: ids } } });
    const lines: PricedLine[] = [];
    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product || !product.isActive) {
        throw new BadRequestException(`Sản phẩm #${item.productId} không tồn tại hoặc đã ngừng kinh doanh`);
      }
      if (item.quantityKg % product.kgPerUnit !== 0) {
        throw new BadRequestException(`${product.name}: khối lượng phải là bội số của ${product.kgPerUnit} kg`);
      }
      const price =
        item.pricePerTon !== undefined
          ? new Prisma.Decimal(item.pricePerTon)
          : (await this.pricing.getPrice(product.id, customer.priceGroup)).pricePerTon;
      lines.push({
        productId: product.id,
        quantityKg: item.quantityKg,
        pricePerTon: price,
        lineAmount: lineAmount(item.quantityKg, price),
      });
    }
    return lines;
  }

  static total(lines: PricedLine[], shippingFee: number | Prisma.Decimal = 0): Prisma.Decimal {
    return lines.reduce((sum, l) => sum.plus(l.lineAmount), new Prisma.Decimal(shippingFee));
  }
}
