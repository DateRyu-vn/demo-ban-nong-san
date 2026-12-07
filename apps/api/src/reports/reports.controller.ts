import { Controller, Get, Query, StreamableFile } from '@nestjs/common';
import { Roles } from '../auth/decorators';
import { buildReportWorkbook } from './reports.excel';
import { DebtQuery, PeriodQuery, SalesQuery } from './reports.dto';
import { ReportsService } from './reports.service';

// Báo cáo có doanh thu, công nợ: chỉ Kế toán và Chủ
@Roles('ACCOUNTANT')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  // GET /api/reports/sales?from=2026-07-01&to=2026-12-07&groupBy=day|month|customer|product
  @Get('sales')
  sales(@Query() q: SalesQuery) {
    return this.reports.sales(this.reports.period(q.from, q.to), q.groupBy);
  }

  // GET /api/reports/debts?dueSoonDays=7
  @Get('debts')
  debts(@Query() q: DebtQuery) {
    return this.reports.debts(q.dueSoonDays);
  }

  // GET /api/reports/low-stock
  @Get('low-stock')
  lowStock() {
    return this.reports.lowStock();
  }

  // GET /api/reports/export?from=&to= → file .xlsx nhiều trang tính
  @Get('export')
  async export(@Query() q: PeriodQuery) {
    const p = this.reports.period(q.from, q.to);
    const [byDay, byMonth, byCustomer, byProduct, debts, lowStock] = await Promise.all([
      this.reports.sales(p, 'day'),
      this.reports.sales(p, 'month'),
      this.reports.sales(p, 'customer'),
      this.reports.sales(p, 'product'),
      this.reports.debts(7),
      this.reports.lowStock(),
    ]);
    const file = await buildReportWorkbook({ byDay, byMonth, byCustomer, byProduct, debts, lowStock });
    return new StreamableFile(file, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="bao-cao-${p.from}_${p.to}.xlsx"`,
    });
  }
}
