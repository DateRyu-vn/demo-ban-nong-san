import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard';

// Tạo ExecutionContext giả với người dùng có vai trò cho trước
function contextWith(role?: Role): ExecutionContext {
  const request = { user: role ? { id: 1, email: 'x@phusa.test', fullName: 'X', role } : undefined };
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function guardRequiring(roles: Role[] | undefined) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(roles) } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('route không gắn @Roles: nhân viên nào cũng vào được', () => {
    expect(guardRequiring(undefined).canActivate(contextWith('WAREHOUSE'))).toBe(true);
  });

  it('cho phép đúng vai trò', () => {
    expect(guardRequiring(['ACCOUNTANT']).canActivate(contextWith('ACCOUNTANT'))).toBe(true);
  });

  it('chặn sai vai trò bằng 403', () => {
    expect(() => guardRequiring(['ACCOUNTANT']).canActivate(contextWith('SALES'))).toThrow(ForbiddenException);
  });

  it('Chủ luôn được phép, kể cả khi không có trong danh sách', () => {
    expect(guardRequiring(['WAREHOUSE']).canActivate(contextWith('OWNER'))).toBe(true);
  });
});
