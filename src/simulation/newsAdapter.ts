import type { DailyHeadline, ForestEvent, GameState, HeadlineTemplate } from "../types";
import { buildDailyForestTrends } from "./forestTrendGenerator";

function seededRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function hashString(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) + 1;
}

export function getDailyHeadlines(dayNumber: number, count = 5): DailyHeadline[] {
  return buildDailyForestTrends(dayNumber, count);
}

export function getHeadlinesForState(state: GameState, count = 5): DailyHeadline[] {
  const followUps = state.consequenceQueue
    .filter((seed) => seed.createdDay < state.dayNumber)
    .sort((a, b) => b.severity - a.severity)
    .slice(0, 3)
    .map((seed, index) => ({
      ...seed.followUpHeadline,
      rank: index + 1,
      heatScore: Math.min(99, Math.round(seed.severity)),
      seed: hashString(`${state.dayNumber}-${seed.id}`)
    }));

  const daily = getDailyHeadlines(state.dayNumber, count + followUps.length)
    .filter((headline) => !followUps.some((follow) => follow.id === headline.id))
    .slice(0, Math.max(0, count - followUps.length));

  return [...followUps, ...daily]
    .sort((a, b) => b.heatScore - a.heatScore)
    .slice(0, count)
    .map((headline, index) => ({ ...headline, rank: index + 1 }));
}

export function adaptHeadlineToForestEvent(headline: HeadlineTemplate | DailyHeadline): ForestEvent {
  return {
    ...headline,
    rank: "rank" in headline ? headline.rank : 1,
    heatScore: "heatScore" in headline ? headline.heatScore : 60,
    seed: "seed" in headline ? headline.seed : hashString(headline.id),
    boardTitle: headline.forestHeadline,
    translatedContext: `已把现实风格输入转译成森林议题：${headline.category}`
  };
}

/*
 * Future real-news adapter TODO:
 * 1. Fetch real headline candidates from a trusted API.
 * 2. Filter out war, terrorism, mass casualty events, real violent crime,
 *    national conflict, election politics, real political leaders, real
 *    countries, real-person scandal, and traumatic events.
 * 3. Abstract the remaining headline into a fictional forest event instead of
 *    displaying the real headline directly.
 * 4. Prefer soft social categories: resources, platform governance, fame,
 *    technology anxiety, consumption, public infrastructure, weather, and
 *    community fairness.
 * 5. Optionally call an LLM here to classify, anonymize, and rewrite the input,
 *    but keep a strict safety gate before it reaches the game UI.
 */
