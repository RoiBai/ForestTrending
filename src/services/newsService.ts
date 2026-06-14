import { getCuratedHotTopicsForDay } from "../data/dailyHotTopics";

export type RawNewsItem = {
  id: string;
  title: string;
  sourceName?: string;
  publishedAt?: string;
  url?: string;
  region?: string;
  categoryHint?: string;
};

const simulatedTitles = [
  "Public library tests new recommendation shelf for popular books",
  "Local transit repair delay frustrates morning commuters",
  "New automation tool raises concerns among creative workers",
  "Collectible charm sells out overnight after social media trend",
  "Community food basket program updates eligibility rules",
  "Weather alert causes confusion about school pickup times",
  "Online platform changes how calm replies are ranked",
  "Popular singer criticized after a public festival schedule change",
  "Shared workspace introduces quiet hours after complaints",
  "Neighborhood bridge maintenance takes longer than expected",
  "New smart door system worries older residents",
  "Seasonal berry prices rise as demand increases",
  "School sticker trend creates pressure among students",
  "City park lamp sharing plan creates fairness debate",
  "Repair robot trial changes public maintenance work",
  "Small business road closure affects weekend shoppers",
  "Public service form redesign confuses first-time users",
  "Food delivery app tests automated route suggestions",
  "A wellness stone trend spreads after influencer posts",
  "Community mentor program receives more applications than spaces",
  "Privacy concerns grow after private chat screenshot circulates",
  "Weather damage slows repairs to a riverside walkway",
  "Local maker market debates booth placement fairness",
  "Platform tests delay before publishing heated discussion topics",
  "New education app sparks worries about homework pressure",
  "Festival ticket queue rules updated after complaints",
  "Smart map feature marks old neighborhood paths",
  "Community garden water schedule changes during dry week",
  "A celebrity chef recipe class fills up quickly",
  "Public notice wording causes misunderstanding about inspections"
];

export function getNewsPipelineMode() {
  return import.meta.env.VITE_NEWS_API_KEY ? ("real" as const) : ("demo" as const);
}

export function getSimulatedNewsCandidates(dayNumber: number, region = "local"): RawNewsItem[] {
  const curated = getCuratedHotTopicsForDay(dayNumber, region);
  if (curated) return curated;

  return simulatedTitles.map((title, index) => ({
    id: `demo-news-${dayNumber}-${index + 1}`,
    title,
    sourceName: ["Example Local Desk", "Daily Civic Wire", "Community Tech Brief", "Culture & City Notes"][index % 4],
    publishedAt: new Date(Date.now() - index * 37 * 60 * 1000).toISOString(),
    url: undefined,
    region,
    categoryHint: index % 5 === 0 ? "local" : index % 3 === 0 ? "technology" : "society"
  }));
}

export async function fetchNewsCandidates(region = "us"): Promise<RawNewsItem[]> {
  const key = import.meta.env.VITE_NEWS_API_KEY;
  if (!key) return getSimulatedNewsCandidates(1, region);

  const endpoint = new URL("https://newsapi.org/v2/top-headlines");
  endpoint.searchParams.set("country", region.toLowerCase().slice(0, 2));
  endpoint.searchParams.set("pageSize", "30");
  endpoint.searchParams.set("apiKey", key);

  try {
    const response = await fetch(endpoint.toString());
    if (!response.ok) return getSimulatedNewsCandidates(1, region);
    const data = (await response.json()) as {
      articles?: Array<{ title?: string; source?: { name?: string }; publishedAt?: string; url?: string }>;
    };
    const articles = data.articles ?? [];
    return articles
      .filter((article) => article.title)
      .slice(0, 30)
      .map((article, index) => ({
        id: `real-news-${index}-${article.publishedAt ?? ""}`,
        title: article.title ?? "",
        sourceName: article.source?.name,
        publishedAt: article.publishedAt,
        url: article.url,
        region
      }));
  } catch {
    return getSimulatedNewsCandidates(1, region);
  }
}
