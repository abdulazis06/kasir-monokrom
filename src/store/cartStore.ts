import { create } from "zustand";

export interface CartItem {
  key: string; // unique composite key: menuItemId + variants + notes
  menuItemId: number;
  name: string;
  description?: string | null;
  categoryType: "BEVERAGE" | "FOOD";
  unitPrice: number;
  quantity: number;
  selectedVariants: Record<string, string>;
  notes: string;
}

interface CartState {
  items: CartItem[];
  standNumber: string;
  orderType: "DINE_IN" | "TAKEAWAY";
  discountAmount: number;
  addItem: (item: Omit<CartItem, "key">) => void;
  updateQty: (key: string, delta: number) => void;
  updateNotes: (key: string, notes: string) => void;
  removeItem: (key: string) => void;
  setStandNumber: (val: string) => void;
  setOrderType: (val: "DINE_IN" | "TAKEAWAY") => void;
  setDiscountAmount: (val: number) => void;
  clearCart: () => void;
}

function makeKey(
  menuItemId: number,
  selectedVariants: Record<string, string>,
  notes: string
): string {
  const sortedVar = Object.entries(selectedVariants)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join("|");
  return `${menuItemId}__${sortedVar}__${notes.trim().toLowerCase()}`;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  standNumber: "",
  orderType: "DINE_IN",
  discountAmount: 0,

  addItem: (newItem) =>
    set((state) => {
      const key = makeKey(newItem.menuItemId, newItem.selectedVariants, newItem.notes);
      const existing = state.items.find((i) => i.key === key);
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + newItem.quantity } : i
          ),
        };
      }
      return {
        items: [...state.items, { ...newItem, key }],
      };
    }),

  updateQty: (key, delta) =>
    set((state) => ({
      items: state.items
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    })),

  updateNotes: (key, notes) =>
    set((state) => {
      const target = state.items.find((i) => i.key === key);
      if (!target) return state;
      const nextKey = makeKey(target.menuItemId, target.selectedVariants, notes);
      if (nextKey === key) {
        return {
          items: state.items.map((i) => (i.key === key ? { ...i, notes } : i)),
        };
      }
      const duplicate = state.items.find((i) => i.key === nextKey);
      if (duplicate) {
        return {
          items: state.items
            .filter((i) => i.key !== key)
            .map((i) =>
              i.key === nextKey
                ? { ...i, quantity: i.quantity + target.quantity }
                : i
            ),
        };
      }
      return {
        items: state.items.map((i) =>
          i.key === key ? { ...i, key: nextKey, notes } : i
        ),
      };
    }),

  removeItem: (key) =>
    set((state) => ({
      items: state.items.filter((i) => i.key !== key),
    })),

  setStandNumber: (val) => set({ standNumber: val }),
  setOrderType: (val) => set({ orderType: val }),
  setDiscountAmount: (val) => set({ discountAmount: Math.max(0, val) }),

  clearCart: () =>
    set({
      items: [],
      standNumber: "",
      orderType: "DINE_IN",
      discountAmount: 0,
    }),
}));
