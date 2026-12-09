import { prisma } from "@/lib/prisma";

const fail = (error: string) => ({ ok: false as const, error });

/** Prices a cart from the database. Anything the browser says about prices is ignored. */
export async function priceCart(items: unknown) {
  if (!Array.isArray(items) || items.length === 0) return fail("Your cart is empty");

  const quantities = new Map<string, number>();
  for (const item of items) {
    const qty = Number(item?.quantity);
    if (typeof item?.productId !== "string" || !Number.isInteger(qty) || qty < 1) {
      return fail("Invalid cart item");
    }
    quantities.set(item.productId, (quantities.get(item.productId) || 0) + qty);
  }

  const products = await prisma.product.findMany({
    where: { id: { in: Array.from(quantities.keys()) } },
    select: { id: true, name: true, price: true, image: true, stockQty: true },
  });

  if (products.length !== quantities.size) return fail("Some items in your cart are no longer available");

  for (const p of products) {
    if (p.stockQty < quantities.get(p.id)!) return fail(`Not enough stock for ${p.name}`);
  }

  const subtotal = products.reduce((sum, p) => sum + Number(p.price) * quantities.get(p.id)!, 0);
  return { ok: true as const, products, quantities, subtotal: Math.round(subtotal * 100) / 100 };
}
