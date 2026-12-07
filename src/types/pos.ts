export interface MenuVariantDTO {
  id: number;
  menuItemId: number;
  groupName: string;
  optionName: string;
  priceDelta: number;
  isPriceOverride: boolean;
}

export interface MenuItemDTO {
  id: number;
  categoryId: number;
  name: string;
  description: string | null;
  basePrice: number;
  hasVariants: boolean;
  isAvailable: boolean;
  variants: MenuVariantDTO[];
}

export interface CategoryDTO {
  id: number;
  name: string;
  slug: string;
  type: "BEVERAGE" | "FOOD";
  sortOrder: number;
  items: MenuItemDTO[];
}

export interface OrderItemDTO {
  id: number;
  menuItemId: number | null;
  itemNameSnapshot: string;
  categoryTypeSnapshot: string;
  selectedVariantsJson: string | null;
  notes: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderDTO {
  id: number;
  receiptCode: string;
  standNumber: string;
  orderType: "DINE_IN" | "TAKEAWAY";
  status: "PAID" | "VOID";
  paymentMethod: "CASH" | "QRIS";
  totalItems: number;
  totalQty: number;
  subtotal: number;
  discountAmount: number;
  grandTotal: number;
  cashReceived: number;
  changeAmount: number;
  reprintCount: number;
  voidReason: string | null;
  createdAt: string;
  user: {
    id?: number;
    name: string;
    username?: string;
  };
  items: OrderItemDTO[];
}

export interface ActiveShiftDTO {
  id: number;
  userId: number;
  openingCash: number;
  status: string;
  openedAt: string;
  orderCount: number;
  cashSales: number;
  qrisSales: number;
  totalSales: number;
  expectedCash: number;
}

export interface SessionUser {
  userId: number;
  name: string;
  username: string;
  role: "OWNER" | "CASHIER";
}
