import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CustomersService } from './customers.service';
import { DebtService } from './debt.service';

function makeService() {
  const tx = {
    customer: {
      create: jest.fn().mockResolvedValue({ id: 31 }),
      update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 31, ...data })),
      findUnique: jest.fn(),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = { $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
  const service = new CustomersService(prisma as unknown as PrismaService, {} as DebtService);
  return { tx, service };
}

describe('CustomersService.create', () => {
  it('mã khách sinh theo id do CSDL cấp: id 31 → KH0031', async () => {
    const { tx, service } = makeService();
    const created = await service.create({ name: 'Đại lý Thử', phone: '0901234567' });

    expect(tx.customer.create.mock.calls[0][0].data.code).toMatch(/^TMP-/);
    expect(created.code).toBe('KH0031');
  });
});

describe('CustomersService.updateCredit', () => {
  it('ghi nhật ký giá trị trước và sau', async () => {
    const { tx, service } = makeService();
    tx.customer.findUnique.mockResolvedValue({ creditLimit: new Prisma.Decimal(500_000_000), paymentTermDays: 15 });

    await service.updateCredit(5, { creditLimit: 800_000_000, paymentTermDays: 30, reason: 'Mua đều' }, 1);

    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'CUSTOMER_CREDIT_UPDATE',
        entityId: '5',
        detail: {
          before: { creditLimit: '500000000', paymentTermDays: 15 },
          after: { creditLimit: '800000000', paymentTermDays: 30 },
          reason: 'Mua đều',
        },
      }),
    });
  });

  it('khách không tồn tại → 404, không ghi gì', async () => {
    const { tx, service } = makeService();
    tx.customer.findUnique.mockResolvedValue(null);
    await expect(service.updateCredit(999, { creditLimit: 1, paymentTermDays: 0 }, 1)).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.customer.update).not.toHaveBeenCalled();
  });
});
