import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, JwtPayload } from './auth.types';
import { IS_PUBLIC_KEY } from './decorators';

/**
 * Guard toàn cục: mọi request phải có header "Authorization: Bearer <token>",
 * trừ route gắn @Public().
 *
 * Sau khi kiểm chữ ký token, guard đọc lại người dùng từ CSDL:
 * - nhân viên nghỉ việc (is_active = false) bị chặn ngay, không chờ token hết hạn;
 * - đổi vai trò có hiệu lực ngay ở request kế tiếp.
 * Đổi lại mỗi request tốn thêm một câu SELECT theo khoá chính (rất nhẹ).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request.headers?.authorization);
    if (!token) throw new UnauthorizedException('Chưa đăng nhập');

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Tài khoản không còn hoạt động');

    const authUser: AuthUser = { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
    request.user = authUser;
    return true;
  }

  private extractToken(header?: string): string | null {
    if (!header) return null;
    const [type, token] = header.split(' ');
    return type === 'Bearer' && token ? token : null;
  }
}
