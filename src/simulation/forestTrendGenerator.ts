import { getNewsPipelineMode, getSimulatedNewsCandidates } from "../services/newsService";
import type { DailyHeadline, HeadlineTemplate, TopicCategory } from "../types";
import { adaptNewsToForestTrend } from "./newsToForestAdapter";
import { filterSafeNews } from "./newsSafetyFilter";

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

function normalizeTrendKey(input: string) {
  return input
    .replace(/[，。！？、：:；;\s"'“”‘’《》]/g, "")
    .replace(/…/g, "")
    .toLowerCase();
}

function chooseDiverse(trends: HeadlineTemplate[], count: number) {
  const categoryCounts = new Map<TopicCategory, number>();
  const usedTitles = new Set<string>();
  const picked: HeadlineTemplate[] = [];
  const sorted = [...trends].sort((a, b) => b.rumorPotential + b.panicPotential + b.cooperationPotential - (a.rumorPotential + a.panicPotential + a.cooperationPotential));

  sorted.forEach((trend) => {
    if (picked.length >= count) return;
    const titleKey = normalizeTrendKey(trend.forestHeadline);
    const sourceKey = normalizeTrendKey(trend.sourceNews?.originalTitle ?? trend.realLikeHeadline);
    if (usedTitles.has(titleKey) || usedTitles.has(sourceKey)) return;
    const used = categoryCounts.get(trend.category) ?? 0;
    if (used >= 2 && picked.length < count - 1) return;
    picked.push(trend);
    usedTitles.add(titleKey);
    usedTitles.add(sourceKey);
    categoryCounts.set(trend.category, used + 1);
  });

  sorted.forEach((trend) => {
    if (picked.length >= count || picked.some((item) => item.id === trend.id)) return;
    const titleKey = normalizeTrendKey(trend.forestHeadline);
    const sourceKey = normalizeTrendKey(trend.sourceNews?.originalTitle ?? trend.realLikeHeadline);
    if (usedTitles.has(titleKey) || usedTitles.has(sourceKey)) return;
    picked.push(trend);
    usedTitles.add(titleKey);
    usedTitles.add(sourceKey);
  });

  return picked.slice(0, count);
}

export function buildDailyForestTrends(dayNumber: number, count = 5): DailyHeadline[] {
  const raw = getSimulatedNewsCandidates(dayNumber, "local");
  const safe = filterSafeNews(raw);
  const random = seededRandom(dayNumber * 39191 + 9);
  const adapted = safe.map((item, index) => adaptNewsToForestTrend(item, index, dayNumber));
  const selected = chooseDiverse(adapted, count);

  return selected
    .map((template, index) => {
      const seed = hashString(`${dayNumber}-${template.id}`);
      const heatScore = Math.round(
        42 + template.rumorPotential * 0.24 + template.panicPotential * 0.14 + template.cooperationPotential * 0.06 + random() * 14
      );
      return {
        ...template,
        rank: index + 1,
        heatScore: Math.min(99, heatScore),
        seed
      };
    })
    .sort((a, b) => b.heatScore - a.heatScore)
    .map((headline, index) => ({ ...headline, rank: index + 1 }));
}

export function getDailyNewsReport(dayNumber: number) {
  const raw = getSimulatedNewsCandidates(dayNumber, "local");
  const safe = filterSafeNews(raw);
  const trends = buildDailyForestTrends(dayNumber, 5);
  const categoryLabels: Record<TopicCategory, string> = {
    resource_distribution: "资源分配",
    platform_governance: "平台规则讨论",
    celebrity_controversy: "名誉争议",
    technology_anxiety: "科技焦虑",
    consumption_trend: "消费趋势",
    group_panic: "公共安全提醒",
    infrastructure_issue: "公共服务讨论",
    community_fairness: "社区公平"
  };
  const contexts = Array.from(new Set(trends.map((trend) => categoryLabels[trend.category]))).slice(0, 3).map((label) => `${label} ↑`);
  return {
    mode: getNewsPipelineMode(),
    fetchedCount: raw.length,
    filteredCount: raw.length - safe.length,
    generatedCount: trends.length,
    safeNewsContext: contexts.length ? contexts : ["社区公平 ↑", "公共服务讨论 ↑"]
  };
}
