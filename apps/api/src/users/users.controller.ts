import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/decorators';
import { PrismaService } from '../prisma/prisma.service';

@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  // GET /api/users: danh sách nhân viên, chỉ Chủ xem được
  @Roles('OWNER')
  @Get()
  list() {
    return this.prisma.user.findMany({
      select: { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true },
      orderBy: { id: 'asc' },
    });
  }
}
