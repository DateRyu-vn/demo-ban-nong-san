import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { FulfillmentService } from './fulfillment.service';
import { OrdersService } from './orders.service';
import { PaymentsService } from './payments.service';
import { CancelOrderDto, ConfirmOrderDto, CreateDeliveryDto, CreateOrderDto, CreatePaymentDto, OrderQuery } from './sales.dto';

/**
 * Vòng đời đơn: PENDING → (xác nhận, giữ hàng) CONFIRMED → (phiếu giao) DELIVERING → (hoàn tất) COMPLETED
 *                    └──────────── huỷ ────────────┘ CANCELLED
 * Quyền: Kinh doanh tạo / xác nhận / huỷ; Kho lập phiếu giao, hoàn tất; Kế toán thu tiền; Chủ làm được tất cả.
 */
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly fulfillment: FulfillmentService,
    private readonly payments: PaymentsService,
  ) {}

  // GET /api/orders?status=&customerId=&search=&from=&to=&page=
  @Get()
  list(@Query() q: OrderQuery) {
    return this.orders.list(q);
  }

  // GET /api/orders/:id: đơn kèm dòng, lô đã giữ, các chuyến giao, phiếu thu
  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.orders.detail(id);
  }

  @Roles('SALES')
  @Post()
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.create(dto, user.id);
  }

  // POST /api/orders/:id/confirm  { overrideCredit?: true }
  @Roles('SALES')
  @Post(':id/confirm')
  @HttpCode(200)
  confirm(@Param('id', ParseIntPipe) id: number, @Body() dto: ConfirmOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.confirm(id, user, dto.overrideCredit ?? false);
  }

  @Roles('SALES')
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseIntPipe) id: number, @Body() dto: CancelOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.cancel(id, dto.reason, user.id);
  }

  // POST /api/orders/:id/deliveries: phiếu giao kiêm phiếu cân
  @Roles('WAREHOUSE')
  @Post(':id/deliveries')
  deliver(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateDeliveryDto, @CurrentUser() user: AuthUser) {
    return this.fulfillment.createDelivery(id, dto, user.id);
  }

  @Roles('WAREHOUSE')
  @Post(':id/complete')
  @HttpCode(200)
  complete(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.fulfillment.complete(id, user.id);
  }

  // POST /api/orders/:id/payments  { amount, method, reference?, paidAt? }
  // Lối tắt thu tiền cho đúng một đơn: tạo phiếu thu của khách, gạch toàn bộ vào đơn này.
  @Roles('ACCOUNTANT')
  @Post(':id/payments')
  async pay(@Param('id', ParseIntPipe) id: number, @Body() dto: CreatePaymentDto, @CurrentUser() user: AuthUser) {
    const order = await this.orders.findCustomer(id);
    return this.payments.create({ ...dto, customerId: order.customerId, allocations: [{ orderId: id, amount: dto.amount }] }, user.id);
  }
}
