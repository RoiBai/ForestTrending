import type { CSSProperties } from "react";
import type { DailyHeadline } from "../types";

const categoryLabels: Record<string, string> = {
  resource_distribution: "资源分配",
  platform_governance: "平台治理",
  celebrity_controversy: "名誉争议",
  technology_anxiety: "技术焦虑",
  consumption_trend: "消费潮流",
  group_panic: "群体恐慌",
  infrastructure_issue: "公共设施",
  community_fairness: "社区公平"
};

type Props = {
  headlines: DailyHeadline[];
  selectedId?: string;
  handledIds: string[];
  latestRumors?: Record<string, string>;
  onSelect: (headline: DailyHeadline) => void;
};

function headlineTitleStyle(title: string) {
  const length = Array.from(title).length;
  const fontSize = length <= 18 ? 15 : length <= 28 ? 14 : length <= 42 ? 12.8 : 11.6;
  const lines = length > 30 ? 3 : 2;
  return {
    "--headline-title-size": `${fontSize}px`,
    "--headline-title-lines": String(lines)
  } as CSSProperties;
}

export function HeadlinePanel({ headlines, selectedId, handledIds, latestRumors = {}, onSelect }: Props) {
  return (
    <aside className="headline-panel">
      <div className="panel-title">
        <span>今日森林热搜</span>
        <small>Top 5</small>
      </div>
      <div className="headline-list">
        {headlines.map((headline) => {
          const handled = handledIds.includes(headline.id);
          const latestRumor = latestRumors[headline.id];
          const displayTitle = latestRumor ?? headline.forestHeadline;
          return (
            <button
              key={headline.id}
              className={["headline-card", selectedId === headline.id ? "selected" : "", handled ? "handled" : ""].join(" ")}
              style={headlineTitleStyle(displayTitle)}
              onClick={() => onSelect(headline)}
            >
              <div className="headline-top">
                <span className="rank">#{headline.rank}</span>
                <span className="heat">热度 {headline.heatScore}</span>
                {handled && <span className="done">已处理</span>}
              </div>
              <div className="headline-meta-row">
                <span className="headline-category">{categoryLabels[headline.category]}</span>
                {latestRumor && <span className="headline-mini-tag rumor-tag">已变形</span>}
                {headline.tags.slice(0, 2).map((tag) => (
                  <span className="headline-mini-tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
              <h3>{displayTitle}</h3>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
