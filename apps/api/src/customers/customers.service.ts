import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { skipTake } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto, CustomerQuery, UpdateCreditDto, UpdateCustomerDto } from './customers.dto';
import { DebtService } from './debt.service';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly debt: DebtService,
  ) {}

  /** Danh sách khách, kèm công nợ của từng khách trong trang */
  async list(q: CustomerQuery) {
    const where: Prisma.CustomerWhereInput = {
      priceGroup: q.priceGroup,
      isActive: q.active,
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { code: { contains: q.search, mode: 'insensitive' } },
          { phone: { contains: q.search.replace(/[\s.-]/g, '') } },
        ],
      }),
    };
    const [customers, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({ where, orderBy: { id: 'asc' }, ...skipTake(q) }),
      this.prisma.customer.count({ where }),
    ]);
    const debts = await this.debt.summaries(customers.map((c) => c.id));
    const items = customers.map((c) => ({ ...c, debt: debts.get(c.id) }));
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Chi tiết khách: thông tin + công nợ + 20 đơn gần nhất */
  async detail(id: number) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        orders: {
          orderBy: { orderedAt: 'desc' },
          take: 20,
          select: {
            id: true,
            code: true,
            status: true,
            orderedAt: true,
            completedAt: true,
            dueDate: true,
            totalAmount: true,
            paidAmount: true,
          },
        },
      },
    });
    if (!customer) throw new NotFoundException('Không tìm thấy khách hàng');
    return { ...customer, debt: await this.debt.summary(id) };
  }

  /**
   * Tạo khách, mã sinh theo id: KH0031.
   * Không tính "mã lớn nhất + 1" vì hai người tạo cùng lúc sẽ ra trùng mã.
   * Thay vào đó: ghi tạm một mã ngẫu nhiên, lấy id do sequence của PostgreSQL cấp (luôn duy nhất),
   * rồi đặt mã theo id, tất cả trong một transaction.
   */
  create(dto: CreateCustomerDto) {
    return this.prisma.$transaction(async (tx) => {
      const temp = await tx.customer.create({ data: { ...dto, code: `TMP-${randomUUID()}` } });
      return tx.customer.update({
        where: { id: temp.id },
        data: { code: `KH${String(temp.id).padStart(4, '0')}` },
      });
    });
  }

  async update(id: number, dto: UpdateCustomerDto) {
    await this.ensureExists(id);
    return this.prisma.customer.update({ where: { id }, data: dto });
  }

  /** Đổi hạn mức công nợ (chỉ Chủ), ghi nhật ký giá trị cũ và mới */
  async updateCredit(id: number, dto: UpdateCreditDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.customer.findUnique({
        where: { id },
        select: { creditLimit: true, paymentTermDays: true },
      });
      if (!before) throw new NotFoundException('Không tìm thấy khách hàng');

      const updated = await tx.customer.update({
        where: { id },
        data: { creditLimit: dto.creditLimit, paymentTermDays: dto.paymentTermDays },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: 'CUSTOMER_CREDIT_UPDATE',
          entityType: 'Customer',
          entityId: String(id),
          detail: {
            before: { creditLimit: before.creditLimit.toString(), paymentTermDays: before.paymentTermDays },
            after: { creditLimit: String(dto.creditLimit), paymentTermDays: dto.paymentTermDays },
            reason: dto.reason ?? null,
          },
        },
      });
      return updated;
    });
  }

  private async ensureExists(id: number) {
    const found = await this.prisma.customer.count({ where: { id } });
    if (!found) throw new NotFoundException('Không tìm thấy khách hàng');
  }
}
