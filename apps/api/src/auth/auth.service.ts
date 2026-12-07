import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, JwtPayload } from './auth.types';

// Băm sẵn một mật khẩu giả: khi email không tồn tại vẫn chạy bcrypt.compare,
// để thời gian phản hồi giống nhau → không dò được email nào có trong hệ thống.
const DUMMY_HASH = bcrypt.hashSync('khong-phai-mat-khau-that', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<{ accessToken: string; user: AuthUser }> {
    const user = await this.prisma.user.findUnique({ where: { email } });

    const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    // Cùng một thông báo cho mọi trường hợp sai, không nói rõ sai email hay sai mật khẩu
    if (!user || !passwordOk || !user.isActive) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const payload: JwtPayload = { sub: user.id };
    const accessToken = await this.jwt.signAsync(payload);

    await this.prisma.auditLog.create({
      data: { userId: user.id, action: 'LOGIN', entityType: 'User', entityId: String(user.id) },
    });

    return {
      accessToken,
      user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    };
  }
}
