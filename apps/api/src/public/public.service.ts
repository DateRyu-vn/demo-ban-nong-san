import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderLookupDto, PublicQuoteRequestDto } from './public.dto';

// Chỉ những trường được phép hiện cho khách. KHÔNG có giá theo nhóm, tồn kho, giá niêm yết nội bộ.
const PUBLIC_PRODUCT_FIELDS = {
  id: true,
  slug: true,
  code: true,
  name: true,
  nameEn: true,
  category: true,
  description: true,
  saleUnit: true,
  kgPerUnit: true,
  fatPct: true,
  starchPct: true,
  moisturePct: true,
} as const;

@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  listProducts() {
    return this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
      select: PUBLIC_PRODUCT_FIELDS,
    });
  }

  async productBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: PUBLIC_PRODUCT_FIELDS,
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    return product;
  }

  /**
   * Lưu yêu cầu báo giá với trạng thái NEW để nhân viên kinh doanh xử lý.
   * Không tự tạo khách hàng: nhân viên gọi lại, xác minh rồi mới thêm khách (tránh rác trong danh sách khách).
   */
  async createQuoteRequest(dto: PublicQuoteRequestDto) {
    // Bot điền ô bẫy → trả về như thành công nhưng không lưu (để bot không biết mà đổi cách)
    if (dto.website) return { ok: true };

    if (dto.productId) {
      const found = await this.prisma.product.count({ where: { id: dto.productId, isActive: true } });
      if (!found) throw new BadRequestException('Sản phẩm không tồn tại');
    }
    await this.prisma.quoteRequest.create({
      data: {
        contactName: dto.contactName,
        companyName: dto.companyName,
        phone: dto.phone,
        email: dto.email,
        productId: dto.productId,
        quantityKg: Math.round(dto.quantityTons * 1000),
        deliveryAddress: dto.deliveryAddress,
        message: dto.message,
      },
    });
    // Không trả id: khách không cần, và tránh lộ số lượng yêu cầu của công ty
    return { ok: true };
  }

  /**
   * Tra cứu đơn: phải đúng CẢ mã đơn và số điện thoại của khách.
   * Sai mã hay sai số đều trả cùng một thông báo, để người lạ không dò được mã nào có thật.
   */
  async lookupOrder(dto: OrderLookupDto) {
    const order = await this.prisma.order.findUnique({
      where: { code: dto.code },
      select: {
        code: true,
        status: true,
        orderedAt: true,
        confirmedAt: true,
        completedAt: true,
        dueDate: true,
        totalAmount: true,
        paidAmount: true,
        customer: { select: { name: true, phone: true } },
        items: {
          orderBy: { id: 'asc' },
          select: { quantityKg: true, deliveredKg: true, product: { select: { name: true, nameEn: true } } },
        },
        deliveries: { orderBy: { weighedAt: 'asc' }, select: { code: true, weighedAt: true, netKg: true } },
      },
    });
    if (!order || order.customer.phone !== dto.phone) {
      throw new NotFoundException('Không tìm thấy đơn với mã và số điện thoại này');
    }
    const { customer, ...rest } = order;
    return {
      ...rest,
      customerName: customer.name, // không trả lại số điện thoại
      outstanding: order.totalAmount.minus(order.paidAmount).toString(),
    };
  }
}
