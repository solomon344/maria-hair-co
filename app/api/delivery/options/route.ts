import { NextResponse } from "next/server";
import { getDeliveryOptions } from "@/lib/delivery";

export const dynamic = "force-dynamic";

/** Delivery areas, fees and pickup details for checkout. */
export async function GET() {
  try {
    return NextResponse.json(await getDeliveryOptions());
  } catch (error) {
    console.error("Delivery options error:", error);
    return NextResponse.json({ error: "Couldn't load delivery options" }, { status: 500 });
  }
}
