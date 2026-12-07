import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import {
  AdjustLotDto,
  AdjustmentQuery,
  CreateLotDto,
  LotQuery,
  MovementQuery,
  RejectAdjustmentDto,
  ReviewAdjustmentDto,
} from './inventory.dto';
import { InventoryService } from './inventory.service';

// Xem tồn kho, lô, lịch sử: mọi nhân viên. Nhập lô, kiểm kê: Kho (và Chủ).
@Controller()
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  // GET /api/stock: tồn theo sản phẩm, có cờ tồn thấp
  @Get('stock')
  stock() {
    return this.inventory.stockSummary();
  }

  // GET /api/lots?productId=1&status=in_stock|expiring|expired|empty|all
  @Get('lots')
  lots(@Query() q: LotQuery) {
    return this.inventory.listLots(q);
  }

  // GET /api/lots/:id: chi tiết lô, lịch sử, đã giao cho ai
  @Get('lots/:id')
  lot(@Param('id', ParseIntPipe) id: number) {
    return this.inventory.lotDetail(id);
  }

  // POST /api/lots: phiếu nhập lô
  @Roles('WAREHOUSE')
  @Post('lots')
  createLot(@Body() dto: CreateLotDto, @CurrentUser() user: AuthUser) {
    return this.inventory.createLot(dto, user.id);
  }

  // POST /api/lots/:id/adjust  { countedKg, reason }: lập phiếu kiểm kê
  // Trả về phiếu: status APPROVED (đã áp dụng) hoặc PENDING (chờ Chủ duyệt, tuỳ cài đặt)
  @Roles('WAREHOUSE')
  @Post('lots/:id/adjust')
  adjust(@Param('id', ParseIntPipe) id: number, @Body() dto: AdjustLotDto, @CurrentUser() user: AuthUser) {
    return this.inventory.requestAdjustment(id, dto, user);
  }

  // GET /api/stock-adjustments?status=PENDING: danh sách phiếu kiểm kê
  @Get('stock-adjustments')
  adjustments(@Query() q: AdjustmentQuery) {
    return this.inventory.listAdjustments(q);
  }

  // POST /api/stock-adjustments/:id/approve  { note? }: chỉ Chủ
  @Roles('OWNER')
  @Post('stock-adjustments/:id/approve')
  approve(@Param('id', ParseIntPipe) id: number, @Body() dto: ReviewAdjustmentDto, @CurrentUser() user: AuthUser) {
    return this.inventory.approveAdjustment(id, user.id, dto.note);
  }

  // POST /api/stock-adjustments/:id/reject  { note }: chỉ Chủ
  @Roles('OWNER')
  @Post('stock-adjustments/:id/reject')
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectAdjustmentDto, @CurrentUser() user: AuthUser) {
    return this.inventory.rejectAdjustment(id, user.id, dto.note);
  }

  // GET /api/stock-movements?lotId=&productId=&type=&from=YYYY-MM-DD&to=YYYY-MM-DD
  @Get('stock-movements')
  movements(@Query() q: MovementQuery) {
    return this.inventory.listMovements(q);
  }
}
