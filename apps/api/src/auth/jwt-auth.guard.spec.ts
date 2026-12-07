import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';

const jwt = new JwtService({ secret: 'bi-mat-kiem-thu', signOptions: { expiresIn: '1h' } });

function contextWith(authorization?: string) {
  const request: Record<string, any> = { headers: { authorization } };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

function makeGuard(opts: { isPublic?: boolean; user?: object | null }) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(opts.isPublic ?? false) } as unknown as Reflector;
  const prisma = { user: { findUnique: jest.fn().mockResolvedValue(opts.user ?? null) } } as unknown as PrismaService;
  return new JwtAuthGuard(reflector, jwt, prisma);
}

const activeSales = { id: 3, email: 'kinhdoanh@phusa.test', fullName: 'KD', role: 'SALES', isActive: true };

describe('JwtAuthGuard', () => {
  it('route @Public không cần token', async () => {
    const { context } = contextWith(undefined);
    await expect(makeGuard({ isPublic: true }).canActivate(context)).resolves.toBe(true);
  });

  it('thiếu token → 401', async () => {
    const { context } = contextWith(undefined);
    await expect(makeGuard({}).canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('token sai chữ ký → 401', async () => {
    const forged = await new JwtService({ secret: 'bi-mat-khac' }).signAsync({ sub: 3 });
    const { context } = contextWith(`Bearer ${forged}`);
    await expect(makeGuard({ user: activeSales }).canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('token hợp lệ → gắn request.user, vai trò lấy từ CSDL', async () => {
    const token = await jwt.signAsync({ sub: 3 });
    const { context, request } = contextWith(`Bearer ${token}`);
    await expect(makeGuard({ user: activeSales }).canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: 3, email: 'kinhdoanh@phusa.test', fullName: 'KD', role: 'SALES' });
  });

  it('tài khoản đã bị khoá → 401 dù token còn hạn', async () => {
    const token = await jwt.signAsync({ sub: 3 });
    const { context } = contextWith(`Bearer ${token}`);
    await expect(makeGuard({ user: { ...activeSales, isActive: false } }).canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
