import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const { items } = body;
    // Take the sharer's identity from the session, not the request body —
    // orders paid through this link are attached to that account.
    const userName = session?.user?.name || body.userName;
    const userEmail = session?.user?.email || "";

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    const token = crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const shared = await prisma.sharedCart.create({
      data: {
        token,
        userId: userEmail || "guest",
        userName: userName || "Someone special",
        userEmail: userEmail || "",
        items,
        expiresAt,
      },
    });

    // Build the link from the site the customer is actually on (www, preview or
    // local), so it always points at the deployment whose database holds the cart.
    const url = `${new URL(request.url).origin}/cart/share/${shared.token}`;

    return NextResponse.json({ url, token: shared.token });
  } catch (error) {
    console.error("Share cart error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}