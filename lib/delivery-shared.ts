// Delivery types and fee rules, safe to use in the browser and on the server.

export type DeliveryMethod = "delivery" | "pickup";

export interface DeliveryZoneOption {
  id: string;
  name: string;
  region: string;
  areas: string[];
  fee: number;
  freeOver: number | null;
  eta: string | null;
}

export interface PickupOption {
  enabled: boolean;
  address: string | null;
  hours: string | null;
  note: string | null;
}

export interface DeliveryOptions {
  zones: DeliveryZoneOption[];
  pickup: PickupOption;
}

/** Fee for a zone, given what the customer pays for the items (after discount). */
export function zoneFee(zone: Pick<DeliveryZoneOption, "fee" | "freeOver">, discountedSubtotal: number) {
  if (zone.freeOver != null && discountedSubtotal >= zone.freeOver) return 0;
  return zone.fee;
}

/** Find the zone an area belongs to (area names are matched case-insensitively). */
export function findZone(zones: DeliveryZoneOption[], zoneId: string | undefined, area: string | undefined) {
  const zone = zones.find((z) => z.id === zoneId);
  if (!zone) return null;
  const wanted = (area ?? "").trim().toLowerCase();
  const match = zone.areas.find((a) => a.toLowerCase() === wanted);
  return match ? { zone, area: match } : null;
}

export const GAMBIA_REGIONS = [
  "Banjul",
  "Kanifing",
  "West Coast",
  "North Bank",
  "Lower River",
  "Central River",
  "Upper River",
] as const;

/**
 * Starting point the admin can load in one click. Zones are created switched
 * off with no fee, so nothing goes live until the shop sets its prices.
 */
export const SUGGESTED_ZONES: { name: string; region: string; areas: string[]; eta: string }[] = [
  { name: "Banjul", region: "Banjul", eta: "Same or next day", areas: ["Banjul", "Half Die", "Box Bar", "Crab Island", "Tobacco Road"] },
  {
    name: "Kanifing (KMC)",
    region: "Kanifing",
    eta: "Same or next day",
    areas: [
      "Bakau", "Fajara", "Kololi", "Kotu", "Serrekunda", "Latrikunda", "Bundung", "Dippa Kunda", "Ebo Town",
      "Kanifing", "Bakoteh", "Manjai Kunda", "Talinding", "Westfield", "Pipeline", "Kairaba Avenue", "London Corner",
    ],
  },
  {
    name: "Kombo North",
    region: "West Coast",
    eta: "Next day",
    areas: [
      "Brusubi", "Bijilo", "Brufut", "Sukuta", "Kerr Serign", "Wellingara", "Nema Kunku", "Jabang", "Sinchu Alagie",
      "Yundum", "Old Yundum", "Lamin", "Abuko", "Banjulinding", "Busumbala", "Tabokoto", "Tanji",
    ],
  },
  {
    name: "Brikama & Kombo South",
    region: "West Coast",
    eta: "1–2 days",
    areas: ["Brikama", "Farato", "Faraba", "Sanyang", "Gunjur", "Kartong", "Tujereng", "Siffoe", "Kombo Sanyang"],
  },
  { name: "North Bank", region: "North Bank", eta: "2–4 days", areas: ["Barra", "Essau", "Kerewan", "Farafenni", "Ngeyen Sanjal"] },
  { name: "Lower River", region: "Lower River", eta: "2–4 days", areas: ["Soma", "Mansakonko", "Pakalinding", "Kwinella"] },
  { name: "Central River", region: "Central River", eta: "3–5 days", areas: ["Janjanbureh", "Bansang", "Kuntaur", "Brikama Ba", "Wassu"] },
  { name: "Upper River", region: "Upper River", eta: "3–5 days", areas: ["Basse", "Fatoto", "Gambissara", "Sabi"] },
];

/** Google Maps link for a dropped pin, for the driver. */
export const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;
