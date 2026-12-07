import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [InventoryModule], // dùng lại cách tính tồn kho (lowStock)
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
