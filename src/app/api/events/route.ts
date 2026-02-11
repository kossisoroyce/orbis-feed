import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const events = await prisma.event.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { _count: { select: { posts: true } } },
  });

  return NextResponse.json(events);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { content, source, author, topic } = body;

  if (!content || !source) {
    return NextResponse.json(
      { error: "content and source are required" },
      { status: 400 }
    );
  }

  const event = await prisma.event.create({
    data: { content, source, author, topic },
  });

  return NextResponse.json(event, { status: 201 });
}
