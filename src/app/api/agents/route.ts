import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const agents = await prisma.agent.findMany({
    include: {
      _count: {
        select: { posts: true, comments: true },
      },
    },
  });

  return NextResponse.json(agents);
}
