import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

const jwt = new JwtService({ secret: 'bi-mat-kiem-thu', signOptions: { expiresIn: '1h' } });
const hash = bcrypt.hashSync('dung-mat-khau', 4); // cost thấp cho kiểm thử chạy nhanh

function makeService(user: object | null) {
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(user) },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
  };
  return { service: new AuthService(prisma as unknown as PrismaService, jwt), prisma };
}

const accountant = {
  id: 2,
  email: 'ketoan@phusa.test',
  passwordHash: hash,
  fullName: 'Kế Toán',
  role: 'ACCOUNTANT',
  isActive: true,
};

describe('AuthService.login', () => {
  it('đúng mật khẩu → trả token chứa id, không lộ passwordHash, ghi nhật ký', async () => {
    const { service, prisma } = makeService(accountant);
    const result = await service.login('ketoan@phusa.test', 'dung-mat-khau');

    expect(result.user).toEqual({ id: 2, email: 'ketoan@phusa.test', fullName: 'Kế Toán', role: 'ACCOUNTANT' });
    expect(result.user).not.toHaveProperty('passwordHash');
    expect((await jwt.verifyAsync(result.accessToken)).sub).toBe(2);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: 2, action: 'LOGIN' }),
    });
  });

  it('sai mật khẩu → 401', async () => {
    const { service, prisma } = makeService(accountant);
    await expect(service.login('ketoan@phusa.test', 'sai')).rejects.toThrow(UnauthorizedException);
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('email không tồn tại → 401 với cùng thông báo', async () => {
    const { service } = makeService(null);
    await expect(service.login('khongco@phusa.test', 'dung-mat-khau')).rejects.toThrow('Email hoặc mật khẩu không đúng');
  });

  it('tài khoản bị khoá → 401 dù đúng mật khẩu', async () => {
    const { service } = makeService({ ...accountant, isActive: false });
    await expect(service.login('ketoan@phusa.test', 'dung-mat-khau')).rejects.toThrow(UnauthorizedException);
  });
});
