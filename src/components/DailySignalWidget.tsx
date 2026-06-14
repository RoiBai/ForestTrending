import type { DailyForestSignal } from "../types";

type Props = {
  signal: DailyForestSignal;
};

export function DailySignalWidget({ signal }: Props) {
  return (
    <section className="daily-signal-widget">
      <div>
        <p className="eyebrow">Today’s Forest Signal</p>
        <h2>今日森林信号</h2>
        <div className="weather-line">
          <span>{signal.weatherIcon}</span>
          <strong>{signal.city}</strong>
          <em>{signal.temperatureC}°C · {signal.condition}</em>
        </div>
        <p>{signal.weatherEffect}</p>
      </div>
      <div>
        <h3>今日信息氛围</h3>
        <div className="signal-tags">
          {signal.safeNewsContext.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <p className="forest-atmosphere">{signal.forestAtmosphere}</p>
      </div>
      <div className="pipeline-ticket">
        <strong>{signal.mode === "demo" ? "真实热搜输入" : "今日新闻输入"}</strong>
        <span>读取 {signal.fetchedCount} 条今日消息</span>
        <span>过滤 {signal.filteredCount} 条不适合进入森林的话题</span>
        <span>生成 {signal.generatedCount} 条森林热搜</span>
      </div>
    </section>
  );
}
