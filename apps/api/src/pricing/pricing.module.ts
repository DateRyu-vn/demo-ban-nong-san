import { Module } from '@nestjs/common';
import { PricingController } from './pricing.controller';
import { PricingService } from './pricing.service';

@Module({
  controllers: [PricingController],
  providers: [PricingService],
  exports: [PricingService], // dùng lại ở sản phẩm, báo giá, đơn hàng
})
export class PricingModule {}
