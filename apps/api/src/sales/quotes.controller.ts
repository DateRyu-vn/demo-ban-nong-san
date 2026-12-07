import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { QuotesService } from './quotes.service';
import { CreateQuoteDto, QuoteQuery, QuoteRequestQuery, UpdateQuoteRequestDto } from './sales.dto';

// Xem: mọi nhân viên. Lập, gửi, chốt báo giá: Kinh doanh (và Chủ).
@Controller()
export class QuotesController {
  constructor(private readonly quotes: QuotesService) {}

  // GET /api/quote-requests?status=NEW
  @Get('quote-requests')
  listRequests(@Query() q: QuoteRequestQuery) {
    return this.quotes.listRequests(q);
  }

  // PATCH /api/quote-requests/:id  { status: 'REJECTED' } hoặc { customerId }
  @Roles('SALES')
  @Patch('quote-requests/:id')
  updateRequest(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateQuoteRequestDto) {
    return this.quotes.updateRequest(id, dto);
  }

  @Get('quotes')
  list(@Query() q: QuoteQuery) {
    return this.quotes.list(q);
  }

  @Get('quotes/:id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.quotes.detail(id);
  }

  @Roles('SALES')
  @Post('quotes')
  create(@Body() dto: CreateQuoteDto, @CurrentUser() user: AuthUser) {
    return this.quotes.create(dto, user.id);
  }

  @Roles('SALES')
  @Post('quotes/:id/send')
  send(@Param('id', ParseIntPipe) id: number) {
    return this.quotes.send(id);
  }

  // Khách đồng ý → tạo đơn hàng PENDING
  @Roles('SALES')
  @Post('quotes/:id/accept')
  accept(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.quotes.accept(id, user.id);
  }

  @Roles('SALES')
  @Post('quotes/:id/reject')
  reject(@Param('id', ParseIntPipe) id: number) {
    return this.quotes.reject(id);
  }
}
