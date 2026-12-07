import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ClientIpThrottlerGuard } from '../common/client-ip-throttler.guard';
import { Public } from '../auth/decorators';
import { OrderLookupDto, PublicQuoteRequestDto } from './public.dto';
import { PublicService } from './public.service';

// API cho trang web công khai: KHÔNG cần đăng nhập. Chỉ trả dữ liệu được phép cho khách xem.
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly service: PublicService) {}

  // GET /api/public/products
  @Get('products')
  products() {
    return this.service.listProducts();
  }

  // GET /api/public/products/cam-lau
  @Get('products/:slug')
  product(@Param('slug') slug: string) {
    return this.service.productBySlug(slug);
  }

  // POST /api/public/quote-requests — tối đa 5 yêu cầu mỗi 10 phút cho một IP (chống spam)
  @UseGuards(ClientIpThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @Post('quote-requests')
  quoteRequest(@Body() dto: PublicQuoteRequestDto) {
    return this.service.createQuoteRequest(dto);
  }

  // POST /api/public/orders/lookup  { code, phone } — tối đa 10 lần mỗi phút cho một IP (chống dò mã đơn)
  @UseGuards(ClientIpThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('orders/lookup')
  @HttpCode(200)
  lookup(@Body() dto: OrderLookupDto) {
    return this.service.lookupOrder(dto);
  }
}
