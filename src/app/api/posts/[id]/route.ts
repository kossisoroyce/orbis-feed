import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      agent: true,
      event: true,
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          agent: true,
          replies: {
            include: { agent: true },
            orderBy: { createdAt: "asc" },
          },
        },
        where: { parentId: null },
      },
    },
  });

  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  return NextResponse.json(post);
}
