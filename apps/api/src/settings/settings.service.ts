import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Danh sách cài đặt hợp lệ. Thêm cài đặt mới = thêm một dòng ở đây.
 * CSDL chỉ lưu những cài đặt đã bị đổi; chưa đổi thì dùng giá trị mặc định.
 */
export const SETTING_DEFINITIONS = {
  adjustmentRequiresApproval: {
    default: true,
    label: 'Kiểm kê cần Chủ duyệt',
    description: 'Bật: phiếu kiểm kê chờ Chủ duyệt mới thay đổi tồn kho. Tắt: áp dụng ngay khi thủ kho lưu.',
  },
  blockExpiredLots: {
    default: true,
    label: 'Chặn bán lô quá hạn',
    description: 'Bật: lô đã quá hạn dùng không được giữ hàng cho đơn. Tắt: vẫn bán được (vd bán thanh lý).',
  },
} as const;

export type SettingKey = keyof typeof SETTING_DEFINITIONS;
export type Settings = Record<SettingKey, boolean>;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Toàn bộ cài đặt (giá trị trong CSDL, nếu chưa có thì lấy mặc định) */
  async getAll(db: Db = this.prisma): Promise<Settings> {
    const rows = await db.appSetting.findMany();
    const result = {} as Settings;
    for (const key of Object.keys(SETTING_DEFINITIONS) as SettingKey[]) {
      const row = rows.find((r) => r.key === key);
      result[key] = row ? Boolean(row.value) : SETTING_DEFINITIONS[key].default;
    }
    return result;
  }

  async get(key: SettingKey, db: Db = this.prisma): Promise<boolean> {
    const row = await db.appSetting.findUnique({ where: { key } });
    return row ? Boolean(row.value) : SETTING_DEFINITIONS[key].default;
  }

  /** Danh sách kèm nhãn, mô tả: dùng cho màn hình cài đặt */
  async describe() {
    const values = await this.getAll();
    return (Object.keys(SETTING_DEFINITIONS) as SettingKey[]).map((key) => ({
      key,
      value: values[key],
      default: SETTING_DEFINITIONS[key].default,
      label: SETTING_DEFINITIONS[key].label,
      description: SETTING_DEFINITIONS[key].description,
    }));
  }

  /** Đổi một hoặc nhiều cài đặt (chỉ Chủ), ghi nhật ký giá trị cũ → mới */
  async update(changes: Record<string, unknown>, userId: number) {
    if (Object.keys(changes).length === 0) throw new BadRequestException('Không có cài đặt nào để đổi');
    for (const [key, value] of Object.entries(changes)) {
      if (!(key in SETTING_DEFINITIONS)) throw new BadRequestException(`Cài đặt không tồn tại: ${key}`);
      if (typeof value !== 'boolean') throw new BadRequestException(`Giá trị của ${key} phải là true/false`);
    }
    const entries = Object.entries(changes) as [SettingKey, boolean][]; // đã kiểm tra ở trên

    await this.prisma.$transaction(async (tx) => {
      const before = await this.getAll(tx);
      for (const [key, value] of entries) {
        await tx.appSetting.upsert({
          where: { key },
          create: { key, value, updatedById: userId },
          update: { value, updatedById: userId },
        });
      }
      await tx.auditLog.create({
        data: {
          userId,
          action: 'SETTING_UPDATE',
          entityType: 'AppSetting',
          entityId: entries.map(([k]) => k).join(','),
          detail: Object.fromEntries(entries.map(([k, v]) => [k, { before: before[k], after: v }])),
        },
      });
    });
    return this.describe();
  }
}
