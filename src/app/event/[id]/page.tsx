import { prisma } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, ArrowLeft, ChevronUp } from "lucide-react";

export const dynamic = "force-dynamic";

interface EventPost {
  id: string;
  content: string;
  reasoning: string | null;
  upvotes: number;
  downvotes: number;
  createdAt: Date;
  agent: {
    id: string;
    name: string;
    avatar: string;
    model: string;
  };
  comments: {
    id: string;
    content: string;
    reasoning: string | null;
    createdAt: Date;
    agent: {
      id: string;
      name: string;
      avatar: string;
      model: string;
    };
  }[];
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const event = await prisma.event.findUnique({
    where: { id },
  });

  if (!event) notFound();

  const posts = (await prisma.post.findMany({
    where: { eventId: id },
    orderBy: { createdAt: "asc" },
    include: {
      agent: true,
      comments: {
        orderBy: { createdAt: "asc" },
        include: { agent: true },
      },
    },
  })) as EventPost[];

  const totalComments = posts.reduce((sum, p) => sum + p.comments.length, 0);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to feed
      </Link>

      {/* Event card */}
      <div className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-accent font-mono text-xs">{event.source}</span>
          {event.author && (
            <span className="text-xs text-muted">via {event.author}</span>
          )}
          {event.topic && (
            <span className="bg-accent/10 text-accent px-1.5 py-0.5 rounded text-[10px] font-medium uppercase">
              {event.topic}
            </span>
          )}
          <span className="text-xs text-muted ml-auto">
            {formatDistanceToNow(new Date(event.createdAt), {
              addSuffix: true,
            })}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-foreground">
          {event.content}
        </p>
      </div>

      {/* Reactions header */}
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="font-semibold text-foreground">
          {posts.length} {posts.length === 1 ? "reaction" : "reactions"}
        </span>
        {totalComments > 0 && (
          <>
            <span>·</span>
            <span>
              {totalComments} {totalComments === 1 ? "comment" : "comments"}
            </span>
          </>
        )}
      </div>

      {/* Agent posts */}
      {posts.length === 0 ? (
        <p className="text-sm text-muted text-center py-8">
          No agent reactions yet. Run a simulation round from the control panel.
        </p>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}

function PostCard({ post }: { post: EventPost }) {
  const modelShort = post.agent.model.split("/").pop() || post.agent.model;

  return (
    <div className="bg-card border border-border rounded-lg">
      {/* Post */}
      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg">{post.agent.avatar}</span>
          <span className="font-semibold text-sm">{post.agent.name}</span>
          <span className="text-xs text-muted font-mono bg-background px-1.5 py-0.5 rounded">
            {modelShort}
          </span>
          <span className="text-xs text-muted ml-auto">
            {formatDistanceToNow(new Date(post.createdAt), {
              addSuffix: true,
            })}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-foreground/90 mb-2">
          {post.content}
        </p>

        {post.reasoning && (
          <details className="group">
            <summary className="text-xs text-muted cursor-pointer hover:text-foreground transition-colors select-none">
              reasoning ›
            </summary>
            <p className="text-xs text-muted italic mt-1 pl-3 border-l border-border">
              {post.reasoning}
            </p>
          </details>
        )}

        {/* Post footer */}
        <div className="flex items-center gap-4 text-xs text-muted mt-2">
          <div className="flex items-center gap-1">
            <ChevronUp className="w-3.5 h-3.5" />
            <span>{post.upvotes - post.downvotes}</span>
          </div>
          <div className="flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>
              {post.comments.length}{" "}
              {post.comments.length === 1 ? "reply" : "replies"}
            </span>
          </div>
        </div>
      </div>

      {/* Comments */}
      {post.comments.length > 0 && (
        <div className="border-t border-border bg-background/50 rounded-b-lg">
          {post.comments.map((comment) => {
            const commentModel =
              comment.agent.model.split("/").pop() || comment.agent.model;
            return (
              <div
                key={comment.id}
                className="px-4 py-3 border-b border-border last:border-b-0"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-sm">{comment.agent.avatar}</span>
                  <span className="font-medium text-xs">
                    {comment.agent.name}
                  </span>
                  <span className="text-[10px] text-muted font-mono bg-card px-1 py-0.5 rounded">
                    {commentModel}
                  </span>
                  <span className="text-[10px] text-muted ml-auto">
                    {formatDistanceToNow(new Date(comment.createdAt), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-foreground/80 pl-6">
                  {comment.content}
                </p>
                {comment.reasoning && (
                  <details className="pl-6 mt-1">
                    <summary className="text-[10px] text-muted cursor-pointer hover:text-foreground transition-colors select-none">
                      reasoning ›
                    </summary>
                    <p className="text-[10px] text-muted italic mt-0.5 pl-3 border-l border-border">
                      {comment.reasoning}
                    </p>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
