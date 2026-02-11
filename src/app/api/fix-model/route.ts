import { prisma } from "@/lib/db";
import { AGENT_ROSTER } from "@/lib/agents";
import { NextResponse } from "next/server";

export async function POST() {
  // Sync agents: add any from AGENT_ROSTER that don't exist yet, fix stale model IDs
  const existing = await prisma.agent.findMany();
  const existingNames = new Set(existing.map((a) => a.name));

  let added = 0;
  for (const def of AGENT_ROSTER) {
    if (!existingNames.has(def.name)) {
      await prisma.agent.create({ data: def });
      added++;
    }
  }

  // Fix any stale model IDs
  const updated = await prisma.agent.updateMany({
    where: { model: "mistralai/mistral-large-latest" },
    data: { model: "mistralai/mistral-large" },
  });

  return NextResponse.json({ added, modelsFixed: updated.count });
}
