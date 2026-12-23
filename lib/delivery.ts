import { prisma } from "@/lib/prisma";
import {
  findZone,
  zoneFee,
  type DeliveryMethod,
  type DeliveryOptions,
  type DeliveryZoneOption,
} from "@/lib/delivery-shared";

/** Active zones and pickup settings, as checkout shows them. */
export async function getDeliveryOptions(): Promise<DeliveryOptions> {
  const [zones, settings] = await Promise.all([
    prisma.deliveryZone.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.storeSettings.findUnique({ where: { id: "default" } }),
  ]);

  return {
    zones: zones.map(
      (z): DeliveryZoneOption => ({
        id: z.id,
        name: z.name,
        region: z.region,
        areas: z.areas,
        fee: Number(z.fee),
        freeOver: z.freeOver == null ? null : Number(z.freeOver),
        eta: z.eta,
      })
    ),
    pickup: {
      enabled: !!settings?.pickupEnabled && !!settings.pickupAddress?.trim(),
      address: settings?.pickupAddress ?? null,
      hours: settings?.pickupHours ?? null,
      note: settings?.pickupNote ?? null,
    },
  };
}

export type ResolvedDelivery =
  | { ok: true; method: "pickup"; fee: 0; label: string; pickupAddress: string }
  | { ok: true; method: "delivery"; fee: number; label: string; zone: DeliveryZoneOption; area: string }
  | { ok: false; error: string; field: "method" | "area" };

/**
 * Server-side check of the customer's delivery choice and the fee to charge.
 * The browser shows the same numbers, but this is what decides them.
 */
export async function resolveDelivery(
  input: { method?: string; zoneId?: string; area?: string },
  discountedSubtotal: number
): Promise<ResolvedDelivery> {
  const options = await getDeliveryOptions();
  const method = input.method as DeliveryMethod;

  if (method === "pickup") {
    if (!options.pickup.enabled) return { ok: false, error: "Pickup isn't available right now", field: "method" };
    return { ok: true, method: "pickup", fee: 0, label: "Pickup", pickupAddress: options.pickup.address! };
  }
  if (method !== "delivery") return { ok: false, error: "Choose delivery or pickup", field: "method" };

  const found = findZone(options.zones, input.zoneId, input.area);
  if (!found) return { ok: false, error: "Choose your area from the list", field: "area" };

  return {
    ok: true,
    method: "delivery",
    fee: zoneFee(found.zone, discountedSubtotal),
    label: `Delivery (${found.zone.name})`,
    zone: found.zone,
    area: found.area,
  };
}
