import { prisma } from "@/lib/db";
import { AGENT_ROSTER } from "@/lib/agents";
import { NextResponse } from "next/server";

const SAMPLE_EVENTS = [
  {
    source: "twitter",
    author: "@elikiaba",
    topic: "AI",
    content:
      "OpenAI just announced GPT-5 with native tool use and 1M context. They claim it can run multi-day research projects autonomously. The agent era is officially here.",
  },
  {
    source: "twitter",
    author: "@lexfridman",
    topic: "Technology",
    content:
      "Fascinating conversation with Demis Hassabis about AlphaFold 3. He believes we're 5 years from AI-designed drugs being in clinical trials. The intersection of AI and biology is moving faster than anyone predicted.",
  },
  {
    source: "twitter",
    author: "@naval",
    topic: "Economics",
    content:
      "Hot take: within 3 years, a solo founder with AI agents will build a billion-dollar company with zero employees. The leverage is unprecedented.",
  },
  {
    source: "twitter",
    author: "@ylecun",
    topic: "AI",
    content:
      "People need to stop confusing fluent text generation with understanding. Current LLMs are sophisticated pattern matchers. Real intelligence requires world models, not just next-token prediction.",
  },
  {
    source: "twitter",
    author: "@pmarca",
    topic: "Politics",
    content:
      "The EU AI Act is going to be the GDPR of AI — well-intentioned regulation that ends up crippling European competitiveness while doing little to address actual risks. America and China will eat their lunch.",
  },
  {
    source: "twitter",
    author: "@kaborecrypto",
    topic: "Crypto",
    content:
      "Bitcoin just hit $150k. This isn't retail FOMO — it's sovereign wealth funds and corporate treasuries. The institutional adoption thesis is playing out exactly as predicted.",
  },
  {
    source: "twitter",
    author: "@ClimateHuman",
    topic: "Climate",
    content:
      "New data: global temperatures in January 2026 were 1.6°C above pre-industrial levels. We've now exceeded the 1.5°C threshold for 14 consecutive months. The window for action is closing fast.",
  },
  {
    source: "twitter",
    author: "@waitbutwhy",
    topic: "Society",
    content:
      "We're running a civilization-scale experiment: what happens when most humans can't distinguish AI-generated content from human-created content? Nobody voted for this. Nobody planned for it. Here we are.",
  },
];

export async function POST() {
  // Check if agents already exist
  const existingAgents = await prisma.agent.count();
  if (existingAgents > 0) {
    return NextResponse.json(
      { message: "Already seeded", agents: existingAgents },
      { status: 200 }
    );
  }

  // Create agents
  const agents = await Promise.all(
    AGENT_ROSTER.map((agent) =>
      prisma.agent.create({ data: agent })
    )
  );

  // Create sample events
  const events = await Promise.all(
    SAMPLE_EVENTS.map((event) =>
      prisma.event.create({ data: event })
    )
  );

  return NextResponse.json({
    message: "Seeded successfully",
    agents: agents.length,
    events: events.length,
  });
}
