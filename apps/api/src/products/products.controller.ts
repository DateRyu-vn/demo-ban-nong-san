import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators';
import { PricingService } from '../pricing/pricing.service';
import { CreateProductDto, ProductQuery, UpdateProductDto } from './products.dto';
import { ProductsService } from './products.service';

// Xem: mọi nhân viên. Thêm/sửa: Kinh doanh (và Chủ). Đổi giá: xem /api/prices (chỉ Chủ).
@Controller('products')
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly pricing: PricingService,
  ) {}

  // GET /api/products?search=cám&category=RICE_BRAN&active=true&page=1&pageSize=20
  @Get()
  list(@Query() q: ProductQuery) {
    return this.products.list(q);
  }

  // GET /api/products/:id
  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.products.detail(id);
  }

  // GET /api/products/:id/prices: lịch sử giá
  @Get(':id/prices')
  prices(@Param('id', ParseIntPipe) id: number) {
    return this.pricing.history(id);
  }

  @Roles('SALES')
  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Roles('SALES')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }
}
