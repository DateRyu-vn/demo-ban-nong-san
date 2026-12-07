import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { CreateCustomerDto, CustomerQuery, UpdateCreditDto, UpdateCustomerDto } from './customers.dto';
import { CustomersService } from './customers.service';

// Xem: mọi nhân viên (kho cần địa chỉ giao). Thêm/sửa thông tin: Kinh doanh. Hạn mức: chỉ Chủ.
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  // GET /api/customers?search=hưng&priceGroup=DEALER_L1&active=true&page=1
  @Get()
  list(@Query() q: CustomerQuery) {
    return this.customers.list(q);
  }

  // GET /api/customers/:id: thông tin, công nợ, lịch sử mua
  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.customers.detail(id);
  }

  @Roles('SALES')
  @Post()
  create(@Body() dto: CreateCustomerDto) {
    return this.customers.create(dto);
  }

  @Roles('SALES')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCustomerDto) {
    return this.customers.update(id, dto);
  }

  // PATCH /api/customers/:id/credit  { creditLimit, paymentTermDays, reason }
  @Roles('OWNER')
  @Patch(':id/credit')
  updateCredit(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCreditDto, @CurrentUser() user: AuthUser) {
    return this.customers.updateCredit(id, dto, user.id);
  }
}
