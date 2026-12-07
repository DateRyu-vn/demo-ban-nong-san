import { cache } from 'react';
import { api } from './api';

export type Role = 'OWNER' | 'ACCOUNTANT' | 'SALES' | 'WAREHOUSE';
export interface Me {
  id: number;
  email: string;
  fullName: string;
  role: Role;
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: 'Chủ',
  ACCOUNTANT: 'Kế toán',
  SALES: 'Kinh doanh',
  WAREHOUSE: 'Kho',
};

/** Người đang đăng nhập. cache(): nhiều component gọi trong cùng một request chỉ tốn một lần gọi API. */
export const getMe = cache(() => api<Me>('/auth/me'));

/** Có được làm thao tác dành cho các vai trò này không (Chủ luôn được) — chỉ để ẩn/hiện nút; API vẫn kiểm tra lại. */
export function can(me: Me, ...roles: Role[]) {
  return me.role === 'OWNER' || roles.includes(me.role);
}
