import { fetchTrendingTweets } from "@/lib/twitter";
import { fetchAllNews } from "@/lib/news";
import { runSimulationRound } from "@/lib/engine";
import { NextResponse } from "next/server";

export const maxDuration = 60; // Allow up to 60s for Netlify Pro / Vercel

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const simulate = searchParams.get("simulate") !== "false";
  const sourceParam = searchParams.get("source") || "all";

  try {
    let totalSaved = 0;
    const sourceResults: Record<string, unknown> = {};

    // News sources (RSS + NewsAPI + GNews)
    if (sourceParam === "all" || sourceParam === "news") {
      const news = await fetchAllNews();
      sourceResults.news = news.results;
      totalSaved += news.totalSaved;
    }

    // Twitter (only if token is configured)
    if (sourceParam === "all" || sourceParam === "twitter") {
      try {
        const twitter = await fetchTrendingTweets();
        sourceResults.twitter = twitter;
        totalSaved += twitter.saved;
      } catch {
        sourceResults.twitter = { skipped: true, reason: "TWITTER_BEARER_TOKEN not set or invalid" };
      }
    }

    // Optionally run simulation on new events
    let simulation = null;
    if (simulate && totalSaved > 0) {
      simulation = await runSimulationRound();
    }

    return NextResponse.json({
      sources: sourceResults,
      totalSaved,
      simulation,
      message: `Ingested ${totalSaved} new events${
        simulation
          ? `, generated ${simulation.postsCreated} posts and ${simulation.commentsGenerated} comments`
          : ""
      }`,
    });
  } catch (error) {
    console.error("Ingestion error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Ingestion failed" },
      { status: 500 }
    );
  }
}
