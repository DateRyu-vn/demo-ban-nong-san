import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { THROTTLER_OPTIONS } from './common/throttler.config';
import { CustomersModule } from './customers/customers.module';
import { HealthController } from './health.controller';
import { InventoryModule } from './inventory/inventory.module';
import { PricingModule } from './pricing/pricing.module';
import { PrismaModule } from './prisma/prisma.module';
import { PublicModule } from './public/public.module';
import { ReportsModule } from './reports/reports.module';
import { SalesModule } from './sales/sales.module';
import { ProductsModule } from './products/products.module';
import { SettingsModule } from './settings/settings.module';
import { UsersController } from './users/users.controller';

@Module({
  imports: [
    ThrottlerModule.forRoot(THROTTLER_OPTIONS), // giới hạn số lần thử theo IP (xem common/throttler.config.ts)
    PrismaModule,
    SettingsModule,
    AuthModule,
    PricingModule,
    ProductsModule,
    CustomersModule,
    InventoryModule,
    SalesModule,
    PublicModule,
    ReportsModule,
  ],
  controllers: [HealthController, UsersController],
})
export class AppModule {}
