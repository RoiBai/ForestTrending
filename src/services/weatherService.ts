import type { DailyForestSignal } from "../types";
import { getDailyNewsReport } from "../simulation/forestTrendGenerator";

function cityFromTimezone() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local/Forest";
  const city = timeZone.split("/").pop()?.replace(/_/g, " ") || "Local";
  const country = timeZone.split("/")[0] || "Local";
  return { city, country };
}

export function createDailyForestSignal(dayNumber: number): DailyForestSignal {
  const { city, country } = cityFromTimezone();
  const report = getDailyNewsReport(dayNumber);
  const weatherPool = [
    { condition: "小雨", icon: "☔", temp: 12, effect: "雨天让青蛙更愿意参与，围观速度稍慢。" },
    { condition: "晴", icon: "☀", temp: 22, effect: "晴天让团结度稍微更容易上升。" },
    { condition: "多云", icon: "☁", temp: 18, effect: "多云天气让动物更愿意在公告栏前停留。" },
    { condition: "有风", icon: "🍃", temp: 16, effect: "风大会让消息传播更快，传闻也更容易飘远。" },
    { condition: "偏冷", icon: "❄", temp: 7, effect: "冷天会让资源相关焦虑稍微上升。" }
  ];
  const weather = weatherPool[dayNumber % weatherPool.length];
  const atmosphereByWeather: Record<string, string> = {
    小雨: "雨后的公告栏前有点潮湿，动物们挤在屋檐下等消息。",
    晴: "阳光落在公告栏边，动物们比较愿意先听完再吵。",
    多云: "云影慢慢飘过广场，今天的森林适合观察细节。",
    有风: "风从树梢穿过，短句子比长解释传得更快。",
    偏冷: "冷空气让大家更关心仓库、队伍和谁先得到帮助。"
  };
  return {
    mode: report.mode,
    city,
    country,
    temperatureC: weather.temp,
    condition: weather.condition,
    weatherIcon: weather.icon,
    weatherEffect: weather.effect,
    safeNewsContext: report.safeNewsContext,
    forestAtmosphere: atmosphereByWeather[weather.condition],
    fetchedCount: report.fetchedCount,
    filteredCount: report.filteredCount,
    generatedCount: report.generatedCount
  };
}
