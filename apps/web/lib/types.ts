// Kiểu dữ liệu API trả về (chỉ khai báo những trường giao diện dùng). Tiền (Decimal) là chuỗi.

export interface Product {
  id: number;
  code: string;
  name: string;
  nameEn: string | null;
  category: string;
  description: string | null;
  saleUnit: string;
  kgPerUnit: number;
  fatPct: string | null;
  starchPct: string | null;
  moisturePct: string | null;
  listPricePerTon: string;
  vatRate: number; // thuế suất GTGT mặc định, %
  minStockKg: number;
  isActive: boolean;
}

export interface CurrentPrice {
  productId: number;
  priceGroup: string;
  pricePerTon: string;
  effectiveFrom: string;
}

export interface Debt {
  creditLimit: string;
  currentDebt: string;
  overdueDebt: string;
  dueSoonDebt: string;
  openOrdersAmount: string;
  availableCredit: string;
}

export interface Customer {
  id: number;
  code: string;
  name: string;
  contactName: string | null;
  phone: string;
  email: string | null;
  taxCode: string | null;
  address: string | null;
  province: string | null;
  priceGroup: string;
  creditLimit: string;
  paymentTermDays: number;
  note: string | null;
  isActive: boolean;
  debt: Debt;
}

/** Phiếu thu theo khách, kèm các dòng gạch nợ vào đơn */
export interface Payment {
  id: number;
  code: string;
  amount: string;
  method: string;
  reference: string | null;
  paidAt: string;
  note: string | null;
  customer: { id: number; code: string; name: string };
  createdBy?: { fullName: string };
  allocations: {
    id: number;
    amount: string;
    order: { id: number; code: string; dueDate?: string | null; totalAmount?: string; paidAmount?: string };
  }[];
}

/** Đề xuất gạch nợ FIFO cho một khách (GET /payments/suggest) */
export interface PaymentSuggestion {
  customer: { id: number; code: string; name: string };
  totalOutstanding: string;
  unallocated: string;
  orders: { orderId: number; code: string; dueDate: string | null; totalAmount: string; paidAmount: string; outstanding: string; suggested: string }[];
}
