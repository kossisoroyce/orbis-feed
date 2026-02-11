import { prisma } from "./db";

interface Tweet {
  id: string;
  text: string;
  author_id?: string;
  public_metrics?: {
    retweet_count: number;
    reply_count: number;
    like_count: number;
    quote_count: number;
  };
  created_at?: string;
}

interface TwitterUser {
  id: string;
  name: string;
  username: string;
}

interface TwitterSearchResponse {
  data?: Tweet[];
  includes?: {
    users?: TwitterUser[];
  };
  meta?: {
    result_count: number;
    newest_id: string;
    oldest_id: string;
  };
}

const SEARCH_TOPICS = [
  "AI artificial intelligence",
  "tech startup funding",
  "geopolitics breaking",
  "crypto bitcoin ethereum",
  "climate change science",
  "social media regulation",
  "open source software",
  "economics inflation",
];

function getRandomTopics(count: number): string[] {
  const shuffled = [...SEARCH_TOPICS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function categorizeTopic(query: string): string {
  const topicMap: Record<string, string> = {
    "AI artificial intelligence": "AI",
    "tech startup funding": "Tech",
    "geopolitics breaking": "Geopolitics",
    "crypto bitcoin ethereum": "Crypto",
    "climate change science": "Climate",
    "social media regulation": "Society",
    "open source software": "Tech",
    "economics inflation": "Economics",
  };
  return topicMap[query] || "General";
}

export async function fetchTrendingTweets(): Promise<{
  fetched: number;
  saved: number;
}> {
  const bearerToken = process.env.TWITTER_BEARER_TOKEN;
  if (!bearerToken) {
    throw new Error(
      "TWITTER_BEARER_TOKEN is not set. Get one at https://developer.x.com/en/portal/dashboard"
    );
  }

  const topics = getRandomTopics(3);
  let totalFetched = 0;
  let totalSaved = 0;

  for (const topic of topics) {
    try {
      const result = await searchTweets(bearerToken, topic);
      totalFetched += result.fetched;
      totalSaved += result.saved;
    } catch (err) {
      console.error(`Failed to fetch tweets for topic "${topic}":`, err);
    }
  }

  return { fetched: totalFetched, saved: totalSaved };
}

async function searchTweets(
  bearerToken: string,
  query: string
): Promise<{ fetched: number; saved: number }> {
  const params = new URLSearchParams({
    query: `${query} -is:retweet -is:reply lang:en`,
    max_results: "10",
    sort_order: "relevancy",
    "tweet.fields": "public_metrics,created_at,author_id",
    expansions: "author_id",
    "user.fields": "name,username",
  });

  const response = await fetch(
    `https://api.x.com/2/tweets/search/recent?${params}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Twitter API error (${response.status}): ${errorText}`
    );
  }

  const data: TwitterSearchResponse = await response.json();

  if (!data.data || data.data.length === 0) {
    return { fetched: 0, saved: 0 };
  }

  const userMap = new Map<string, TwitterUser>();
  if (data.includes?.users) {
    for (const user of data.includes.users) {
      userMap.set(user.id, user);
    }
  }

  // Filter for high-engagement tweets
  const engagingTweets = data.data
    .filter((tweet) => {
      const metrics = tweet.public_metrics;
      if (!metrics) return true;
      return metrics.like_count >= 50 || metrics.retweet_count >= 10;
    })
    .slice(0, 5);

  let saved = 0;
  const topic = categorizeTopic(query);

  for (const tweet of engagingTweets) {
    // Check if we already have this tweet
    const existing = await prisma.event.findFirst({
      where: { sourceId: tweet.id },
    });
    if (existing) continue;

    const author = tweet.author_id
      ? userMap.get(tweet.author_id)
      : undefined;
    const authorHandle = author ? `@${author.username}` : null;

    await prisma.event.create({
      data: {
        source: "twitter",
        sourceId: tweet.id,
        content: tweet.text,
        author: authorHandle,
        topic,
      },
    });
    saved++;
  }

  return { fetched: engagingTweets.length, saved };
}
