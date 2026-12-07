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
