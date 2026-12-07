import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AuthUser } from './auth.types';
import { ROLES_KEY } from './decorators';

/**
 * Guard toàn cục, chạy SAU JwtAuthGuard: kiểm tra vai trò theo @Roles(...).
 * - Route không gắn @Roles → mọi nhân viên đã đăng nhập đều vào được.
 * - Chủ (OWNER) luôn được phép.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const user: AuthUser | undefined = context.switchToHttp().getRequest().user;
    if (!user) return true; // route @Public: không có user, không xét vai trò

    if (user.role === 'OWNER' || required.includes(user.role)) return true;
    throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này');
  }
}
