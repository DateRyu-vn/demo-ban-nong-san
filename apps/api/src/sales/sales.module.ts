import { Module } from '@nestjs/common';
import { CustomersModule } from '../customers/customers.module';
import { PricingModule } from '../pricing/pricing.module';
import { FulfillmentService } from './fulfillment.service';
import { LinePricingService } from './line-pricing.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { StockReservationService } from './stock-reservation.service';

// Quy trình bán: yêu cầu báo giá → báo giá → đơn hàng → giữ hàng → giao, cân → hoàn tất → thu tiền
@Module({
  imports: [PricingModule, CustomersModule],
  controllers: [QuotesController, OrdersController, PaymentsController],
  providers: [LinePricingService, StockReservationService, OrdersService, FulfillmentService, QuotesService, PaymentsService],
})
export class SalesModule {}
