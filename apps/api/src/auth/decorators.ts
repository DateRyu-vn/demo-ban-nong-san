import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from './auth.types';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** Đánh dấu route không cần đăng nhập (mặc định MỌI route đều phải đăng nhập). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Giới hạn route cho một số vai trò. Chủ (OWNER) luôn được phép.
 * Ví dụ: @Roles('ACCOUNTANT') → chỉ Kế toán và Chủ.
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Lấy người dùng đang đăng nhập trong controller: me(@CurrentUser() user: AuthUser) */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
