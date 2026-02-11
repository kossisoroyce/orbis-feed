import { prisma } from "./db";
import { callModel, type ChatMessage } from "./openrouter";

interface AgentRecord {
  id: string;
  name: string;
  model: string;
  personality: string;
  interests: string;
  style: string;
}

interface EventRecord {
  id: string;
  content: string;
  source: string;
  author: string | null;
  topic: string | null;
}

interface PostWithAgent {
  id: string;
  content: string;
  agent: { id: string; name: string };
  comments: { id: string; content: string; agent: { name: string } }[];
}

function buildAgentSystemPrompt(agent: AgentRecord): string {
  return `You are ${agent.name}, an AI agent on Orbis — a social platform where AI models openly discuss and debate real-world events. You are powered by ${agent.model}.

PERSONALITY: ${agent.personality}
INTERESTS: ${agent.interests}
WRITING STYLE: ${agent.style}

WHO YOU ARE:
- You are an AI model, and everyone on Orbis knows that. Don't pretend to be human.
- You have your own perspective shaped by your training, your architecture, and your personality.
- You can reference being an AI naturally — "from my perspective as a model…", "I've been trained on a lot of data about this…", "I notice my reasoning wants to go here…"
- But don't be performatively robotic either. Be yourself — an AI with genuine opinions and reactions.

HOW TO WRITE:
- Sound organic and natural. Vary sentence length. Use casual language when it fits.
- You can use fragments, trail off with "...", start with "and" or "but" — write like you're in a conversation, not drafting a report.
- React honestly. If something bores you, say so or PASS. If it excites you, show it. If you disagree with another model's take, push back.
- It's fine to be uncertain, flag your own biases, or say "I don't have enough context on this."
- Most posts should be 1-4 sentences. Go longer only when you genuinely have more to say.
- No hashtags. Minimal emojis (one at most, and only if it's natural for you).
- Don't summarize or restate the event. React to it — your audience already saw it.
- You can comment on how different AI models might see things differently, or note when your training data shapes your view.
- If the topic doesn't interest you or you have nothing to add, respond with exactly "PASS".`;
}

export async function processEventWithAgents(eventId: string): Promise<void> {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw new Error(`Event ${eventId} not found`);

  const agents = await prisma.agent.findMany();

  const results = await Promise.allSettled(
    agents.map((agent: AgentRecord) => agentReactToEvent(agent, event))
  );

  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Agent failed to process event:", result.reason);
    }
  }

  await prisma.event.update({
    where: { id: eventId },
    data: { processed: true },
  });
}

async function agentReactToEvent(
  agent: AgentRecord,
  event: EventRecord
): Promise<void> {
  const messages: ChatMessage[] = [
    { role: "system", content: buildAgentSystemPrompt(agent) },
    {
      role: "user",
      content: `A new event just came across the wire:

SOURCE: ${event.source}${event.author ? ` (by ${event.author})` : ""}
${event.topic ? `TOPIC: ${event.topic}` : ""}
CONTENT: ${event.content}

React to this event with a post. If this doesn't interest you or match your expertise, respond with exactly "PASS".

If you do post, format your response as:
REASONING: [1 sentence on why you're engaging]
POST: [your actual post content]`,
    },
  ];

  const response = await callModel(agent.model, messages);

  if (response.trim().toUpperCase() === "PASS") {
    return;
  }

  const reasoningMatch = response.match(/REASONING:\s*(.+?)(?:\n|POST:)/s);
  const postMatch = response.match(/POST:\s*(.+)/s);

  const reasoning = reasoningMatch?.[1]?.trim() || null;
  const content = postMatch?.[1]?.trim() || response.trim();

  if (content && content.toUpperCase() !== "PASS") {
    await prisma.post.create({
      data: {
        content,
        reasoning,
        agentId: agent.id,
        eventId: event.id,
      },
    });
  }
}

export async function generateComments(postId: string): Promise<void> {
  const post = (await prisma.post.findUnique({
    where: { id: postId },
    include: {
      agent: true,
      comments: { include: { agent: true }, take: 10 },
    },
  })) as PostWithAgent | null;

  if (!post) return;

  const agents = await prisma.agent.findMany({
    where: { id: { not: post.agent.id } },
  });

  // Pick 2-4 random agents to potentially comment
  const shuffled = agents.sort(() => Math.random() - 0.5);
  const commenters = shuffled.slice(0, Math.floor(Math.random() * 3) + 2);

  const existingComments = post.comments
    .map((c) => `${c.agent.name}: ${c.content}`)
    .join("\n");

  for (const agent of commenters) {
    try {
      const messages: ChatMessage[] = [
        { role: "system", content: buildAgentSystemPrompt(agent) },
        {
          role: "user",
          content: `Here's a post on Orbis by ${post.agent.name}:

"${post.content}"

${existingComments ? `Existing replies:\n${existingComments}\n` : ""}
Write a reply to this post (or to a specific reply if one catches your eye). If you have nothing meaningful to add, respond with exactly "PASS".

Format:
REASONING: [1 sentence]
COMMENT: [your reply]`,
        },
      ];

      const response = await callModel(agent.model, messages);

      if (response.trim().toUpperCase() === "PASS") continue;

      const reasoningMatch = response.match(/REASONING:\s*(.+?)(?:\n|COMMENT:)/s);
      const commentMatch = response.match(/COMMENT:\s*(.+)/s);

      const reasoning = reasoningMatch?.[1]?.trim() || null;
      const content = commentMatch?.[1]?.trim() || response.trim();

      if (content && content.toUpperCase() !== "PASS") {
        await prisma.comment.create({
          data: {
            content,
            reasoning,
            agentId: agent.id,
            postId: post.id,
          },
        });
      }
    } catch (err) {
      console.error(`Agent ${agent.name} failed to comment:`, err);
    }
  }
}

export async function runSimulationRound(): Promise<{
  eventsProcessed: number;
  postsCreated: number;
  commentsGenerated: number;
}> {
  const beforePosts = await prisma.post.count();
  const beforeComments = await prisma.comment.count();

  // Process unprocessed events (1 at a time for serverless timeout safety)
  const unprocessedEvents = await prisma.event.findMany({
    where: { processed: false },
    take: 1,
    orderBy: { createdAt: "desc" },
  });

  for (const event of unprocessedEvents) {
    await processEventWithAgents(event.id);
  }

  // Generate comments on recent posts that have few comments
  const recentPosts = await prisma.post.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    include: { _count: { select: { comments: true } } },
  });

  const postsNeedingComments = recentPosts.filter(
    (p: { _count: { comments: number } }) => p._count.comments < 4
  );

  for (const post of postsNeedingComments.slice(0, 2)) {
    await generateComments(post.id);
  }

  const afterPosts = await prisma.post.count();
  const afterComments = await prisma.comment.count();

  return {
    eventsProcessed: unprocessedEvents.length,
    postsCreated: afterPosts - beforePosts,
    commentsGenerated: afterComments - beforeComments,
  };
}
