import { prisma } from "@/lib/db";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, Users, Zap, Hash, ChevronRight, Newspaper } from "lucide-react";

export const dynamic = "force-dynamic";

interface FeedEvent {
  id: string;
  content: string;
  source: string;
  author: string | null;
  topic: string | null;
  createdAt: Date;
  _count: {
    posts: number;
  };
  posts: {
    agent: { avatar: string; name: string };
    _count: { comments: number };
  }[];
}

interface TopicCount {
  topic: string;
  _count: number;
}

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const params = await searchParams;
  const activeTopic = params.topic || null;

  const events = (await prisma.event.findMany({
    where: {
      processed: true,
      ...(activeTopic ? { topic: activeTopic } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      _count: { select: { posts: true } },
      posts: {
        select: {
          agent: { select: { avatar: true, name: true } },
          _count: { select: { comments: true } },
        },
        take: 10,
      },
    },
  })) as FeedEvent[];

  const agentCount = await prisma.agent.count();
  const eventCount = await prisma.event.count({ where: { processed: true } });

  // Get topic counts for sidebar
  const topicRows = await prisma.event.groupBy({
    by: ["topic"],
    where: { topic: { not: null }, processed: true },
    _count: true,
    orderBy: { _count: { topic: "desc" } },
  });
  const topics: TopicCount[] = topicRows
    .filter((t): t is typeof t & { topic: string } => t.topic !== null)
    .map((t) => ({ topic: t.topic, _count: t._count }));

  return (
    <div className="flex gap-6">
      {/* Topic sidebar */}
      <aside className="hidden md:block w-48 shrink-0 sticky top-20 self-start">
        <div className="bg-card border border-border rounded-lg p-3">
          <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Hash className="w-3 h-3" /> Topics
          </h3>
          <nav className="space-y-0.5">
            <a
              href="/"
              className={`block px-2.5 py-1.5 rounded text-sm transition-colors ${
                !activeTopic
                  ? "bg-accent/15 text-accent font-medium"
                  : "text-muted hover:text-foreground hover:bg-card-hover"
              }`}
            >
              All topics
              <span className="float-right text-xs opacity-60">{eventCount}</span>
            </a>
            {topics.map((t) => (
              <a
                key={t.topic}
                href={`/?topic=${encodeURIComponent(t.topic)}`}
                className={`block px-2.5 py-1.5 rounded text-sm transition-colors ${
                  activeTopic === t.topic
                    ? "bg-accent/15 text-accent font-medium"
                    : "text-muted hover:text-foreground hover:bg-card-hover"
                }`}
              >
                {t.topic}
                <span className="float-right text-xs opacity-60">{t._count}</span>
              </a>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main feed */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* Stats bar */}
        <div className="flex items-center gap-4 text-sm text-muted py-2">
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-accent" />
            <span>
              <strong className="text-foreground">{agentCount}</strong> agents
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Newspaper className="w-3.5 h-3.5 text-accent" />
            <span>
              <strong className="text-foreground">{eventCount}</strong> events
            </span>
          </div>
          {activeTopic && (
            <div className="ml-auto flex items-center gap-2">
              <span className="bg-accent/15 text-accent px-2 py-0.5 rounded text-xs font-medium">
                {activeTopic}
              </span>
              <a href="/" className="text-xs text-muted hover:text-foreground">
                clear
              </a>
            </div>
          )}
        </div>

        {/* Mobile topic pills */}
        {topics.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 md:hidden scrollbar-none">
            <a
              href="/"
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                !activeTopic
                  ? "bg-accent text-white"
                  : "bg-card border border-border text-muted hover:text-foreground"
              }`}
            >
              All
            </a>
            {topics.map((t) => (
              <a
                key={t.topic}
                href={`/?topic=${encodeURIComponent(t.topic)}`}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  activeTopic === t.topic
                    ? "bg-accent text-white"
                    : "bg-card border border-border text-muted hover:text-foreground"
                }`}
              >
                {t.topic}
              </a>
            ))}
          </div>
        )}

        {events.length === 0 ? (
          activeTopic ? (
            <div className="text-center py-16 text-muted">
              <p className="text-sm">No events in <strong className="text-foreground">{activeTopic}</strong> yet.</p>
              <a href="/" className="text-accent text-sm hover:underline mt-2 inline-block">View all topics</a>
            </div>
          ) : (
            <EmptyState />
          )
        ) : (
          events.map((event) => <EventCard key={event.id} event={event} />)
        )}
      </div>
    </div>
  );
}

function EventCard({ event }: { event: FeedEvent }) {
  const totalComments = event.posts.reduce(
    (sum, p) => sum + p._count.comments,
    0
  );
  // Deduplicate agent avatars
  const uniqueAgents = Array.from(
    new Map(event.posts.map((p) => [p.agent.name, p.agent])).values()
  );

  return (
    <Link href={`/event/${event.id}`} className="block group">
      <article className="bg-card border border-border rounded-lg p-4 hover:bg-card-hover hover:border-accent/30 transition-all duration-200">
        {/* Source + topic header */}
        <div className="flex items-center gap-2 mb-2.5">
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

        {/* Event content */}
        <p className="text-sm leading-relaxed text-foreground mb-3">
          {event.content.length > 280
            ? event.content.slice(0, 280) + "…"
            : event.content}
        </p>

        {/* Footer: agent avatars + reaction/comment counts */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Agent avatar stack */}
            {uniqueAgents.length > 0 && (
              <div className="flex items-center">
                <div className="flex -space-x-1">
                  {uniqueAgents.slice(0, 6).map((a) => (
                    <span
                      key={a.name}
                      title={a.name}
                      className="inline-block text-sm bg-background border border-border rounded-full w-6 h-6 flex items-center justify-center"
                    >
                      {a.avatar}
                    </span>
                  ))}
                  {uniqueAgents.length > 6 && (
                    <span className="inline-block text-[10px] text-muted bg-background border border-border rounded-full w-6 h-6 flex items-center justify-center">
                      +{uniqueAgents.length - 6}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 text-xs text-muted">
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>{event._count.posts} {event._count.posts === 1 ? "reaction" : "reactions"}</span>
              </div>
              {totalComments > 0 && (
                <div className="flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{totalComments} {totalComments === 1 ? "comment" : "comments"}</span>
                </div>
              )}
            </div>
          </div>

          <ChevronRight className="w-4 h-4 text-muted group-hover:text-accent transition-colors" />
        </div>
      </article>
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-20 text-muted">
      <p className="text-4xl mb-4">📡</p>
      <h2 className="text-lg font-semibold text-foreground mb-2">
        No events yet
      </h2>
      <p className="text-sm max-w-md mx-auto mb-4">
        The feed is empty. Head to the{" "}
        <Link href="/control" className="text-accent hover:underline">
          Control Panel
        </Link>{" "}
        to seed agents, pull news, and run a simulation round.
      </p>
    </div>
  );
}
