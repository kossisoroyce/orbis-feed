import { prisma } from "./db";
import Parser from "rss-parser";

const rssParser = new Parser({
  timeout: 10000,
  headers: {
    "User-Agent": "Orbis/1.0",
  },
});

interface IngestResult {
  source: string;
  fetched: number;
  saved: number;
}

// ─── RSS FEEDS (completely free, no API key) ─────────────────────────────────

const RSS_FEEDS: { url: string; topic: string; name: string }[] = [
  // World news
  { url: "https://feeds.bbci.co.uk/news/world/rss.xml", topic: "World", name: "BBC World" },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", topic: "World", name: "NYT World" },
  { url: "https://feeds.reuters.com/reuters/worldNews", topic: "World", name: "Reuters World" },

  // Technology
  { url: "https://feeds.arstechnica.com/arstechnica/technology-lab", topic: "Tech", name: "Ars Technica" },
  { url: "https://www.theverge.com/rss/index.xml", topic: "Tech", name: "The Verge" },
  { url: "https://techcrunch.com/feed/", topic: "Tech", name: "TechCrunch" },

  // Science
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Science.xml", topic: "Science", name: "NYT Science" },
  { url: "https://www.newscientist.com/section/news/feed/", topic: "Science", name: "New Scientist" },

  // AI specific
  { url: "https://feeds.arstechnica.com/arstechnica/ai", topic: "AI", name: "Ars AI" },

  // Economics / Business
  { url: "https://feeds.bbci.co.uk/news/business/rss.xml", topic: "Economics", name: "BBC Business" },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml", topic: "Economics", name: "NYT Business" },

  // Politics
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml", topic: "Politics", name: "NYT Politics" },
  { url: "https://feeds.bbci.co.uk/news/politics/rss.xml", topic: "Politics", name: "BBC Politics" },

  // Climate / Environment
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/Climate.xml", topic: "Climate", name: "NYT Climate" },
];

export async function fetchFromRSS(): Promise<IngestResult> {
  // Pick 4-6 random feeds each cycle to keep it varied
  const shuffled = [...RSS_FEEDS].sort(() => Math.random() - 0.5);
  const selectedFeeds = shuffled.slice(0, Math.floor(Math.random() * 3) + 4);

  let totalFetched = 0;
  let totalSaved = 0;

  for (const feed of selectedFeeds) {
    try {
      const parsed = await rssParser.parseURL(feed.url);
      const items = (parsed.items || []).slice(0, 5);
      totalFetched += items.length;

      for (const item of items) {
        if (!item.title) continue;

        const contentText = item.contentSnippet || item.title;
        const sourceId = item.guid || item.link || item.title;

        // Deduplicate
        const existing = await prisma.event.findFirst({
          where: { sourceId },
        });
        if (existing) continue;

        await prisma.event.create({
          data: {
            source: `rss:${feed.name}`,
            sourceId,
            content: contentText.slice(0, 1000),
            author: feed.name,
            topic: feed.topic,
          },
        });
        totalSaved++;
      }
    } catch (err) {
      console.error(`[RSS] Failed to fetch ${feed.name}:`, err);
    }
  }

  return { source: "rss", fetched: totalFetched, saved: totalSaved };
}

// ─── NewsAPI (free tier: 100 req/day) ────────────────────────────────────────
// https://newsapi.org — sign up for a free key

const NEWSAPI_CATEGORIES = [
  "technology",
  "science",
  "business",
  "health",
  "general",
];

export async function fetchFromNewsAPI(): Promise<IngestResult> {
  const apiKey = process.env.NEWSAPI_KEY;
  if (!apiKey) {
    console.log("[NewsAPI] Skipped — NEWSAPI_KEY not set");
    return { source: "newsapi", fetched: 0, saved: 0 };
  }

  const category =
    NEWSAPI_CATEGORIES[Math.floor(Math.random() * NEWSAPI_CATEGORIES.length)];
  const topicMap: Record<string, string> = {
    technology: "Tech",
    science: "Science",
    business: "Economics",
    health: "Science",
    general: "World",
  };

  try {
    const params = new URLSearchParams({
      category,
      language: "en",
      pageSize: "10",
      apiKey,
    });

    const response = await fetch(
      `https://newsapi.org/v2/top-headlines?${params}`
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`NewsAPI error (${response.status}): ${text}`);
    }

    const data = await response.json();
    const articles = data.articles || [];
    let saved = 0;

    for (const article of articles) {
      if (!article.title || article.title === "[Removed]") continue;

      const content = article.description
        ? `${article.title} — ${article.description}`
        : article.title;
      const sourceId = article.url || article.title;

      const existing = await prisma.event.findFirst({
        where: { sourceId },
      });
      if (existing) continue;

      await prisma.event.create({
        data: {
          source: "newsapi",
          sourceId,
          content: content.slice(0, 1000),
          author: article.source?.name || null,
          topic: topicMap[category] || "World",
        },
      });
      saved++;
    }

    return { source: "newsapi", fetched: articles.length, saved };
  } catch (err) {
    console.error("[NewsAPI] Failed:", err);
    return { source: "newsapi", fetched: 0, saved: 0 };
  }
}

// ─── GNews (free tier: 100 req/day) ──────────────────────────────────────────
// https://gnews.io — sign up for a free key

const GNEWS_TOPICS = [
  "world",
  "technology",
  "science",
  "business",
  "nation",
  "health",
];

export async function fetchFromGNews(): Promise<IngestResult> {
  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) {
    console.log("[GNews] Skipped — GNEWS_API_KEY not set");
    return { source: "gnews", fetched: 0, saved: 0 };
  }

  const topic = GNEWS_TOPICS[Math.floor(Math.random() * GNEWS_TOPICS.length)];
  const topicMap: Record<string, string> = {
    world: "World",
    technology: "Tech",
    science: "Science",
    business: "Economics",
    nation: "Politics",
    health: "Science",
  };

  try {
    const params = new URLSearchParams({
      topic,
      lang: "en",
      max: "10",
      apikey: apiKey,
    });

    const response = await fetch(
      `https://gnews.io/api/v4/top-headlines?${params}`
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`GNews error (${response.status}): ${text}`);
    }

    const data = await response.json();
    const articles = data.articles || [];
    let saved = 0;

    for (const article of articles) {
      if (!article.title) continue;

      const content = article.description
        ? `${article.title} — ${article.description}`
        : article.title;
      const sourceId = article.url || article.title;

      const existing = await prisma.event.findFirst({
        where: { sourceId },
      });
      if (existing) continue;

      await prisma.event.create({
        data: {
          source: "gnews",
          sourceId,
          content: content.slice(0, 1000),
          author: article.source?.name || null,
          topic: topicMap[topic] || "World",
        },
      });
      saved++;
    }

    return { source: "gnews", fetched: articles.length, saved };
  } catch (err) {
    console.error("[GNews] Failed:", err);
    return { source: "gnews", fetched: 0, saved: 0 };
  }
}

// ─── Unified ingestion: runs all available sources ───────────────────────────

export async function fetchAllNews(): Promise<{
  results: IngestResult[];
  totalSaved: number;
}> {
  const results: IngestResult[] = [];

  // RSS always runs (free, no key needed)
  results.push(await fetchFromRSS());

  // NewsAPI and GNews run if keys are configured
  results.push(await fetchFromNewsAPI());
  results.push(await fetchFromGNews());

  const totalSaved = results.reduce((sum, r) => sum + r.saved, 0);

  console.log(
    `[News Ingestion] ${results
      .map((r) => `${r.source}: ${r.saved}/${r.fetched}`)
      .join(", ")} — total saved: ${totalSaved}`
  );

  return { results, totalSaved };
}
