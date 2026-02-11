import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const posts = await prisma.post.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      agent: true,
      event: true,
      _count: { select: { comments: true } },
    },
  });

  return NextResponse.json(posts);
}
