import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { formatDateOnly, todayVN } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';
import { PricingService } from './pricing.service';

function makePrisma(overrides: Record<string, unknown> = {}) {
  const tx = {
    priceListItem: { createManyAndReturn: jest.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]) },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    priceListItem: { findFirst: jest.fn() },
    product: { count: jest.fn().mockResolvedValue(1) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    ...overrides,
  };
  return { prisma, tx, service: new PricingService(prisma as unknown as PrismaService) };
}

const tomorrow = formatDateOnly(new Date(todayVN().getTime() + 86_400_000));
const yesterday = formatDateOnly(new Date(todayVN().getTime() - 86_400_000));
const items = [{ productId: 1, priceGroup: 'DEALER_L1' as const, pricePerTon: 7_000_000 }];

describe('PricingService.getPrice', () => {
  it('tìm dòng mới nhất có effectiveFrom <= ngày cần tra', async () => {
    const { prisma, service } = makePrisma();
    prisma.priceListItem.findFirst.mockResolvedValue({ pricePerTon: new Prisma.Decimal(7_000_000) });
    const date = new Date('2026-12-10T00:00:00Z');

    await service.getPrice(1, 'DEALER_L1', date);

    expect(prisma.priceListItem.findFirst).toHaveBeenCalledWith({
      where: { productId: 1, priceGroup: 'DEALER_L1', effectiveFrom: { lte: date } },
      orderBy: { effectiveFrom: 'desc' },
    });
  });

  it('chưa có giá → 404', async () => {
    const { prisma, service } = makePrisma();
    prisma.priceListItem.findFirst.mockResolvedValue(null);
    await expect(service.getPrice(1, 'RETAIL')).rejects.toThrow(NotFoundException);
  });
});

describe('PricingService.createPriceChange', () => {
  it('không cho đặt giá vào ngày đã qua', async () => {
    const { service } = makePrisma();
    await expect(service.createPriceChange({ effectiveFrom: yesterday, items }, 1)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('sản phẩm không tồn tại → 400', async () => {
    const { service } = makePrisma({ product: { count: jest.fn().mockResolvedValue(0) } });
    await expect(service.createPriceChange({ effectiveFrom: tomorrow, items }, 1)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('ghi giá và nhật ký trong cùng transaction', async () => {
    const { tx, service } = makePrisma();
    await service.createPriceChange({ effectiveFrom: tomorrow, note: 'Vụ Đông Xuân', items }, 1);

    expect(tx.priceListItem.createManyAndReturn).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'PRICE_CHANGE', entityId: '10,11' }),
    });
  });

  it('trùng (sản phẩm, nhóm, ngày) → 409', async () => {
    const { tx, service } = makePrisma();
    tx.priceListItem.createManyAndReturn.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }),
    );
    await expect(service.createPriceChange({ effectiveFrom: tomorrow, items }, 1)).rejects.toThrow(
      ConflictException,
    );
  });
});
