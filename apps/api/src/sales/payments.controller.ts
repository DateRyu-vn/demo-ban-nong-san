import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { PaymentsService } from './payments.service';
import { CreateCustomerPaymentDto, PaymentQuery, SuggestAllocationQuery } from './sales.dto';

/** Phiếu thu theo khách, gạch nợ nhiều đơn. Kế toán (và Chủ) thao tác. */
@Roles('ACCOUNTANT')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  // GET /api/payments?customerId=&page=
  @Get()
  list(@Query() q: PaymentQuery) {
    return this.payments.list(q);
  }

  // GET /api/payments/suggest?customerId=&amount=  → các đơn còn nợ + đề xuất gạch FIFO (chỉ xem, chưa ghi)
  @Get('suggest')
  suggest(@Query() q: SuggestAllocationQuery) {
    return this.payments.suggest(q.customerId, q.amount ?? 0);
  }

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.payments.detail(id);
  }

  // POST /api/payments  { customerId, amount, method, reference?, paidAt?, note?, allocations?: [{ orderId, amount }] }
  @Post()
  create(@Body() dto: CreateCustomerPaymentDto, @CurrentUser() user: AuthUser) {
    return this.payments.create(dto, user.id);
  }
}
