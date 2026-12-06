import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const conn = await connectDB();
    const ready = conn.connection.readyState === 1;
    return NextResponse.json({
      ok: ready,
      service: "sitevo",
      database: ready ? "connected" : "connecting",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Sitevo Health]", err);
    return NextResponse.json(
      { ok: false, service: "sitevo", database: "error" },
      { status: 500 }
    );
  }
}
