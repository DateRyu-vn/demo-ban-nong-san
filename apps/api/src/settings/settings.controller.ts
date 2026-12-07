import { Body, Controller, Get, Patch } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  // GET /api/settings: mọi nhân viên xem được (để giao diện biết có cần chờ duyệt không)
  @Get()
  list() {
    return this.settings.describe();
  }

  // PATCH /api/settings  { "adjustmentRequiresApproval": false }: chỉ Chủ
  // Body là đối tượng khoá–giá trị tuỳ ý nên kiểm tra ngay trong service thay vì DTO
  @Roles('OWNER')
  @Patch()
  update(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthUser) {
    return this.settings.update(body, user.id);
  }
}
