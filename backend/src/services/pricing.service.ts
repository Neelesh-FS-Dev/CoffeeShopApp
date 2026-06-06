import { Product, CustomizationGroup, CustomizationOption } from '../models';
import { CartLineInput, CustomizationSelection, OrderType } from '../types';
import { ApiError } from '../utils/ApiError';

export interface PricedLine {
  productId: string;
  productName: string;
  unitBasePrice: number;
  customizations: CustomizationSelection[];
  customizationTotal: number;
  quantity: number;
  lineTotal: number;
  notes?: string;
  isFreebie?: boolean;
  preparationTime: number;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotal: number;
  prepMinutes: number;
}

const TAX_RATE = 0.05; // 5% GST illustration
const DELIVERY_FEE = 40;

/* Re-prices a cart server-side from the DB - never trust client prices.
 * Validates product + customization availability and snapshots names/prices. */
export async function priceCart(items: CartLineInput[]): Promise<PricedCart> {
  if (!items || items.length === 0) throw ApiError.badRequest('Cart is empty');

  const productIds = [...new Set(items.map((i) => i.productId))];
  const products = await Product.findAll({
    where: { id: productIds },
    include: [
      {
        model: CustomizationGroup,
        as: 'customizationGroups',
        include: [{ model: CustomizationOption, as: 'options' }],
      },
    ],
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  const lines: PricedLine[] = [];
  let subtotal = 0;
  let prepMinutes = 0;

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) throw ApiError.badRequest(`Product not found: ${item.productId}`);
    if (!product.isAvailable) throw ApiError.badRequest(`${product.name} is currently unavailable`);
    if (item.quantity < 1) throw ApiError.badRequest('Quantity must be at least 1');

    const groups = (product as Product & { customizationGroups?: CustomizationGroup[] }).customizationGroups || [];
    const selections: CustomizationSelection[] = [];
    let customizationTotal = 0;

    const chosen = item.customizations || [];
    for (const sel of chosen) {
      const group = groups.find((g) => g.id === sel.groupId);
      if (!group) throw ApiError.badRequest(`Invalid customization group for ${product.name}`);
      const option = ((group as CustomizationGroup & { options?: CustomizationOption[] }).options || []).find(
        (o) => o.id === sel.optionId
      );
      if (!option) throw ApiError.badRequest(`Invalid option for ${group.name}`);
      if (!option.isAvailable) throw ApiError.badRequest(`${option.name} is unavailable`);
      selections.push({
        groupId: group.id,
        groupName: group.name,
        optionId: option.id,
        optionName: option.name,
        priceDelta: option.priceDelta,
      });
      customizationTotal += option.priceDelta;
    }

    // Enforce required groups.
    for (const group of groups) {
      if (group.required && !selections.some((s) => s.groupId === group.id)) {
        throw ApiError.badRequest(`Please choose a ${group.name} for ${product.name}`);
      }
    }

    const unitBasePrice = product.basePrice;
    const lineTotal = (unitBasePrice + customizationTotal) * item.quantity;
    subtotal += lineTotal;
    prepMinutes += product.preparationTime * item.quantity;

    lines.push({
      productId: product.id,
      productName: product.name,
      unitBasePrice,
      customizations: selections,
      customizationTotal: Math.round(customizationTotal * 100) / 100,
      quantity: item.quantity,
      lineTotal: Math.round(lineTotal * 100) / 100,
      notes: item.notes,
      preparationTime: product.preparationTime,
    });
  }

  return {
    lines,
    subtotal: Math.round(subtotal * 100) / 100,
    prepMinutes,
  };
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  loyaltyRedeemed: number;
  tax: number;
  deliveryFee: number;
  total: number;
}

/* Final money math. Tax is charged on the post-discount goods value; loyalty
 * redemption then comes off the grand total (capped so total >= 0). */
export function computeTotals(params: {
  subtotal: number;
  discount: number;
  loyaltyRedeemed: number;
  orderType: OrderType;
}): OrderTotals {
  const { subtotal, discount, loyaltyRedeemed, orderType } = params;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * TAX_RATE * 100) / 100;
  const deliveryFee = orderType === OrderType.DELIVERY ? DELIVERY_FEE : 0;
  const beforeLoyalty = taxable + tax + deliveryFee;
  const appliedLoyalty = Math.min(loyaltyRedeemed, beforeLoyalty);
  const total = Math.max(0, Math.round((beforeLoyalty - appliedLoyalty) * 100) / 100);
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(discount * 100) / 100,
    loyaltyRedeemed: Math.round(appliedLoyalty * 100) / 100,
    tax,
    deliveryFee,
    total,
  };
}
