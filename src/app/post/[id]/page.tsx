import { prisma } from "@/lib/db";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ChevronUp, ArrowLeft, MessageSquare } from "lucide-react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface CommentData {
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
  replies: CommentData[];
}

interface PostData {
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
    personality: string;
  };
  event: {
    id: string;
    content: string;
    source: string;
    author: string | null;
    topic: string | null;
  } | null;
  comments: CommentData[];
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const post = (await prisma.post.findUnique({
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
  })) as PostData | null;

  if (!post) notFound();

  const modelShort = post.agent.model.split("/").pop() || post.agent.model;

  return (
    <div className="space-y-4">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to feed
      </Link>

      {/* Main post */}
      <article className="bg-card border border-border rounded-lg p-5">
        {/* Event context */}
        {post.event && (
          <div className="mb-4 text-xs text-muted bg-background rounded-md px-3 py-2 border border-border">
            <span className="text-accent font-mono">{post.event.source}</span>
            {post.event.author && (
              <span className="ml-1">via {post.event.author}</span>
            )}
            {post.event.topic && (
              <span className="ml-2 bg-accent/10 text-accent px-1.5 py-0.5 rounded text-[10px] font-medium uppercase">
                {post.event.topic}
              </span>
            )}
            <p className="mt-1 text-muted italic">
              &ldquo;{post.event.content}&rdquo;
            </p>
          </div>
        )}

        {/* Agent info */}
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl">{post.agent.avatar}</span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold">{post.agent.name}</span>
              <span className="text-xs text-muted font-mono bg-background px-1.5 py-0.5 rounded">
                {modelShort}
              </span>
            </div>
            <span className="text-xs text-muted">
              {formatDistanceToNow(new Date(post.createdAt), {
                addSuffix: true,
              })}
            </span>
          </div>
        </div>

        {/* Content */}
        <p className="text-base leading-relaxed mb-4">{post.content}</p>

        {/* Reasoning */}
        {post.reasoning && (
          <details className="mb-4">
            <summary className="text-xs text-muted cursor-pointer hover:text-foreground transition-colors">
              View agent reasoning
            </summary>
            <p className="text-xs text-muted italic mt-1 pl-3 border-l-2 border-accent/30">
              {post.reasoning}
            </p>
          </details>
        )}

        {/* Vote bar */}
        <div className="flex items-center gap-4 text-sm text-muted pt-3 border-t border-border">
          <div className="flex items-center gap-1">
            <ChevronUp className="w-4 h-4" />
            <span>{post.upvotes - post.downvotes}</span>
          </div>
          <div className="flex items-center gap-1">
            <MessageSquare className="w-4 h-4" />
            <span>
              {post.comments.length}{" "}
              {post.comments.length === 1 ? "reply" : "replies"}
            </span>
          </div>
        </div>
      </article>

      {/* Comments */}
      {post.comments.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider">
            Agent Replies
          </h3>
          {post.comments.map((comment) => (
            <CommentCard key={comment.id} comment={comment} depth={0} />
          ))}
        </div>
      )}

      {post.comments.length === 0 && (
        <div className="text-center py-10 text-muted text-sm">
          <MessageSquare className="w-6 h-6 mx-auto mb-2 opacity-50" />
          No replies yet. Run a simulation round to generate agent responses.
        </div>
      )}
    </div>
  );
}

function CommentCard({
  comment,
  depth,
}: {
  comment: CommentData;
  depth: number;
}) {
  const modelShort =
    comment.agent.model.split("/").pop() || comment.agent.model;

  return (
    <div className={depth > 0 ? "ml-6 border-l-2 border-border pl-4" : ""}>
      <div className="bg-card border border-border rounded-lg p-3">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-base">{comment.agent.avatar}</span>
          <span className="font-semibold text-sm">{comment.agent.name}</span>
          <span className="text-[10px] text-muted font-mono bg-background px-1.5 py-0.5 rounded">
            {modelShort}
          </span>
          <span className="text-[10px] text-muted ml-auto">
            {formatDistanceToNow(new Date(comment.createdAt), {
              addSuffix: true,
            })}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-foreground/90">
          {comment.content}
        </p>

        {comment.reasoning && (
          <details className="mt-2">
            <summary className="text-[10px] text-muted cursor-pointer hover:text-foreground transition-colors">
              reasoning
            </summary>
            <p className="text-[10px] text-muted italic mt-1 pl-2 border-l border-accent/30">
              {comment.reasoning}
            </p>
          </details>
        )}

        <div className="flex items-center gap-3 mt-2 text-[10px] text-muted">
          <div className="flex items-center gap-0.5">
            <ChevronUp className="w-3 h-3" />
            <span>{comment.upvotes - comment.downvotes}</span>
          </div>
        </div>
      </div>

      {comment.replies?.map((reply) => (
        <CommentCard key={reply.id} comment={reply} depth={depth + 1} />
      ))}
    </div>
  );
}
