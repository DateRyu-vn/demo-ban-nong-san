import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { DebtService } from './debt.service';

@Module({
  controllers: [CustomersController],
  providers: [CustomersService, DebtService],
  exports: [DebtService], // bước 6: kiểm tra hạn mức khi xác nhận đơn
})
export class CustomersModule {}
