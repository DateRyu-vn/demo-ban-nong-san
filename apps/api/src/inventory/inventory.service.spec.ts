import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { formatDateOnly, todayVN } from '../common/dates';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { InventoryService } from './inventory.service';

function makeService(opts: { product?: object | null; lockedLot?: object | null; requiresApproval?: boolean } = {}) {
  const tx = {
    lot: {
      create: jest.fn().mockResolvedValue({ id: 381 }),
      update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 381, ...data })),
    },
    stockMovement: { create: jest.fn().mockResolvedValue({}) },
    stockAdjustment: {
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 1, ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 1, lotId: 7, deltaKg: -200, reason: 'Hao hụt' }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    // giả lập SELECT ... FOR UPDATE
    $queryRaw: jest.fn().mockResolvedValue(opts.lockedLot === null ? [] : [opts.lockedLot]),
  };
  const prisma = {
    product: {
      findUnique: jest
        .fn()
        .mockResolvedValue(opts.product === undefined ? { id: 1, code: 'CAM-LAU', isActive: true } : opts.product),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const settings = { get: jest.fn().mockResolvedValue(opts.requiresApproval ?? false) } as unknown as SettingsService;
  return { tx, service: new InventoryService(prisma as unknown as PrismaService, settings) };
}

const day = (offset: number) => formatDateOnly(new Date(todayVN().getTime() + offset * 86_400_000));

describe('InventoryService.createLot', () => {
  const base = { productId: 1, productionDate: '2026-12-05', receivedKg: 30_000 };

  it('tạo lô, mã gồm mã SP + ngày sản xuất + id, ghi lịch sử RECEIPT', async () => {
    const { tx, service } = makeService();
    const lot = await service.createLot(base, 4);

    expect(lot.code).toBe('L-CAM-LAU-261205-0381');
    expect(tx.lot.create.mock.calls[0][0].data).toMatchObject({ receivedKg: 30_000, onHandKg: 30_000, reservedKg: 0 });
    expect(tx.stockMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ lotId: 381, type: 'RECEIPT', qtyKg: 30_000 }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'LOT_RECEIVE' }) });
  });

  it('ngày sản xuất ở tương lai → 400', async () => {
    const { service } = makeService();
    await expect(service.createLot({ ...base, productionDate: day(1) }, 4)).rejects.toThrow(BadRequestException);
  });

  it('hạn dùng không sau ngày sản xuất → 400', async () => {
    const { service } = makeService();
    await expect(service.createLot({ ...base, expiryDate: '2026-12-05' }, 4)).rejects.toThrow('Hạn dùng phải sau');
  });

  it('sản phẩm ngừng kinh doanh → 400', async () => {
    const { tx, service } = makeService({ product: { id: 1, code: 'X', isActive: false } });
    await expect(service.createLot(base, 4)).rejects.toThrow(BadRequestException);
    expect(tx.lot.create).not.toHaveBeenCalled();
  });
});

describe('InventoryService kiểm kê', () => {
  const lot = { id: 7, code: 'L-7', on_hand_kg: 10_000, reserved_kg: 3_000 };
  const kho: AuthUser = { id: 4, email: 'kho@phusa.test', fullName: 'Kho', role: 'WAREHOUSE' };
  const chu: AuthUser = { id: 1, email: 'chu@phusa.test', fullName: 'Chủ', role: 'OWNER' };

  it('không cần duyệt: áp dụng ngay, ghi ADJUST âm đúng phần chênh', async () => {
    const { tx, service } = makeService({ lockedLot: lot, requiresApproval: false });
    const adj = await service.requestAdjustment(7, { countedKg: 9_800, reason: 'Hao hụt do ẩm' }, kho);

    expect(adj).toMatchObject({ status: 'APPROVED', systemKg: 10_000, countedKg: 9_800, deltaKg: -200 });
    expect(tx.lot.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { onHandKg: 9_800 } });
    expect(tx.stockMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ lotId: 7, type: 'ADJUST', qtyKg: -200 }),
    });
  });

  it('cần duyệt: phiếu PENDING, tồn kho CHƯA đổi', async () => {
    const { tx, service } = makeService({ lockedLot: lot, requiresApproval: true });
    const adj = await service.requestAdjustment(7, { countedKg: 9_800, reason: 'Hao hụt do ẩm' }, kho);

    expect(adj.status).toBe('PENDING');
    expect(tx.lot.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('cần duyệt nhưng người lập là Chủ: áp dụng ngay', async () => {
    const { tx, service } = makeService({ lockedLot: lot, requiresApproval: true });
    const adj = await service.requestAdjustment(7, { countedKg: 9_800, reason: 'Kiểm kê cuối tháng' }, chu);

    expect(adj.status).toBe('APPROVED');
    expect(tx.lot.update).toHaveBeenCalled();
  });

  it('Chủ duyệt: áp chênh lệch của phiếu vào tồn HIỆN TẠI của lô', async () => {
    // Lúc đếm lô có 10.000 kg (chênh -200); đến lúc duyệt lô đã xuất bớt, còn 8.000 kg
    const { tx, service } = makeService({ lockedLot: { ...lot, on_hand_kg: 8_000 } });
    await service.approveAdjustment(1, 1, 'Đồng ý');

    expect(tx.lot.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { onHandKg: 7_800 } });
  });

  it('duyệt phiếu đã xử lý (hoặc hai lần bấm cùng lúc) → 409', async () => {
    const { tx, service } = makeService({ lockedLot: lot });
    tx.stockAdjustment.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.approveAdjustment(1, 1)).rejects.toThrow(ConflictException);
    expect(tx.lot.update).not.toHaveBeenCalled();
  });

  it('không cho điều chỉnh xuống dưới phần đang giữ cho đơn', async () => {
    const { tx, service } = makeService({ lockedLot: lot });
    await expect(service.requestAdjustment(7, { countedKg: 2_000, reason: 'Kiểm kê' }, kho)).rejects.toThrow(
      BadRequestException,
    );
    expect(tx.lot.update).not.toHaveBeenCalled();
  });

  it('không có chênh lệch → 400', async () => {
    const { service } = makeService({ lockedLot: lot });
    await expect(service.requestAdjustment(7, { countedKg: 10_000, reason: 'Kiểm kê' }, kho)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('lô không tồn tại → 404', async () => {
    const { service } = makeService({ lockedLot: null });
    await expect(service.requestAdjustment(999, { countedKg: 1, reason: 'Kiểm kê' }, kho)).rejects.toThrow(
      NotFoundException,
    );
  });
});
