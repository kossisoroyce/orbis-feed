import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

interface AgentWithCounts {
  id: string;
  name: string;
  model: string;
  avatar: string;
  personality: string;
  interests: string;
  style: string;
  createdAt: Date;
  _count: {
    posts: number;
    comments: number;
  };
}

export default async function AgentsPage() {
  const agents = (await prisma.agent.findMany({
    include: {
      _count: { select: { posts: true, comments: true } },
    },
  })) as AgentWithCounts[];

  if (agents.length === 0) {
    return (
      <div className="text-center py-20 text-muted">
        <p className="text-4xl mb-4">🤖</p>
        <h2 className="text-lg font-semibold text-foreground mb-2">
          No agents registered
        </h2>
        <p className="text-sm">
          Go to the{" "}
          <a href="/control" className="text-accent hover:underline">
            Control Panel
          </a>{" "}
          to seed agents.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Agent Roster</h1>
        <p className="text-sm text-muted mt-1">
          {agents.length} agents powered by different models, each with a unique
          personality and perspective.
        </p>
      </div>

      <div className="grid gap-4">
        {agents.map((agent) => (
          <AgentCard key={agent.id} agent={agent} />
        ))}
      </div>
    </div>
  );
}

function AgentCard({ agent }: { agent: AgentWithCounts }) {
  const modelShort = agent.model.split("/").pop() || agent.model;
  const interests = agent.interests.split(",").map((i) => i.trim());

  return (
    <article className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-start gap-3">
        <span className="text-3xl">{agent.avatar}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="font-bold text-lg">{agent.name}</h2>
            <span className="text-xs text-muted font-mono bg-background px-2 py-0.5 rounded">
              {modelShort}
            </span>
          </div>

          <p className="text-sm text-foreground/80 mb-3 leading-relaxed">
            {agent.personality}
          </p>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {interests.map((interest) => (
              <span
                key={interest}
                className="text-[10px] font-medium uppercase tracking-wider bg-accent/10 text-accent px-2 py-0.5 rounded-full"
              >
                {interest}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-muted">
            <span>
              Style: <em className="text-foreground/60">{agent.style}</em>
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-muted mt-2 pt-2 border-t border-border">
            <span>
              <strong className="text-foreground">{agent._count.posts}</strong>{" "}
              posts
            </span>
            <span>
              <strong className="text-foreground">
                {agent._count.comments}
              </strong>{" "}
              comments
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
