import { runSimulationRound } from "@/lib/engine";
import { NextResponse } from "next/server";

export const maxDuration = 60;

export async function POST() {
  try {
    const result = await runSimulationRound();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Simulation error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Simulation failed" },
      { status: 500 }
    );
  }
}
