import { z } from "zod";

export const orderItemsSchema = z.array(z.object({
  variantId: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(99),
})).min(1).max(50);

export function consolidateItems(items: Array<{ variantId: string; quantity: number }>) {
  const quantities = new Map<string, number>();
  for (const item of items) quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + item.quantity);
  if ([...quantities.values()].some((quantity) => quantity > 99)) throw new Error("You can order up to 99 units of one variant");
  return [...quantities].map(([variantId, quantity]) => ({ variantId, quantity }));
}
