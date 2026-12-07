import { Role } from '@prisma/client';

// Nội dung bên trong JWT. Chỉ để id; vai trò luôn đọc lại từ CSDL (xem JwtAuthGuard).
export interface JwtPayload {
  sub: number; // id người dùng
}

// Người dùng đã đăng nhập, được gắn vào request.user sau khi qua JwtAuthGuard
export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: Role;
}
