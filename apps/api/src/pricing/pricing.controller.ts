import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { parseDateOnly } from '../common/dates';
import { CreatePriceChangeDto, CurrentPriceQuery } from './pricing.dto';
import { PricingService } from './pricing.service';

@Controller('prices')
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  // GET /api/prices/current?date=YYYY-MM-DD  (bỏ trống = hôm nay)
  @Get('current')
  current(@Query() q: CurrentPriceQuery) {
    return this.pricing.currentPrices(q.date ? parseDateOnly(q.date) : undefined);
  }

  // POST /api/prices: đợt đổi giá, chỉ Chủ
  @Roles('OWNER')
  @Post()
  create(@Body() dto: CreatePriceChangeDto, @CurrentUser() user: AuthUser) {
    return this.pricing.createPriceChange(dto, user.id);
  }
}
