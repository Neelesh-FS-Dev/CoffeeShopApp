import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CartItem, CustomizationSelection, OrderType, Product } from '../types/models';

interface CartState {
  items: CartItem[];
  orderType: OrderType;
  couponCode: string | null;
  couponDiscount: number;
  redeemPoints: number;
  tableId: string | null;
}

const initialState: CartState = {
  items: [],
  orderType: 'takeaway',
  couponCode: null,
  couponDiscount: 0,
  redeemPoints: 0,
  tableId: null,
};

/* A cart line is keyed by product + the exact set of selected options, so two
 * differently-customised versions of the same drink are separate lines. */
function buildKey(productId: string, selections: CustomizationSelection[]): string {
  const opts = [...selections.map((s) => s.optionId)].sort().join(',');
  return `${productId}::${opts}`;
}

function unitPrice(product: Product, selections: CustomizationSelection[]): number {
  return product.basePrice + selections.reduce((sum, s) => sum + s.priceDelta, 0);
}

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem(
      state,
      action: PayloadAction<{ product: Product; selections: CustomizationSelection[]; quantity?: number; notes?: string }>
    ) {
      const { product, selections, quantity = 1, notes } = action.payload;
      const key = buildKey(product.id, selections);
      const existing = state.items.find((i) => i.key === key);
      if (existing) {
        existing.quantity += quantity;
      } else {
        state.items.push({ key, product, selections, quantity, notes, unitPrice: unitPrice(product, selections) });
      }
      // Coupon may no longer be valid once the cart changes - clear it.
      state.couponCode = null;
      state.couponDiscount = 0;
    },
    incrementItem(state, action: PayloadAction<string>) {
      const item = state.items.find((i) => i.key === action.payload);
      if (item) item.quantity += 1;
    },
    decrementItem(state, action: PayloadAction<string>) {
      const item = state.items.find((i) => i.key === action.payload);
      if (item) {
        item.quantity -= 1;
        if (item.quantity <= 0) state.items = state.items.filter((i) => i.key !== action.payload);
      }
    },
    removeItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((i) => i.key !== action.payload);
    },
    setOrderType(state, action: PayloadAction<OrderType>) {
      state.orderType = action.payload;
    },
    setTable(state, action: PayloadAction<string | null>) {
      state.tableId = action.payload;
    },
    applyCoupon(state, action: PayloadAction<{ code: string; discount: number }>) {
      state.couponCode = action.payload.code;
      state.couponDiscount = action.payload.discount;
    },
    clearCoupon(state) {
      state.couponCode = null;
      state.couponDiscount = 0;
    },
    setRedeemPoints(state, action: PayloadAction<number>) {
      state.redeemPoints = action.payload;
    },
    clearCart() {
      return initialState;
    },
  },
});

export const {
  addItem,
  incrementItem,
  decrementItem,
  removeItem,
  setOrderType,
  setTable,
  applyCoupon,
  clearCoupon,
  setRedeemPoints,
  clearCart,
} = cartSlice.actions;
export default cartSlice.reducer;

/* Selectors */
export const selectCartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
export const selectCartSubtotal = (items: CartItem[]) =>
  Math.round(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0) * 100) / 100;
