import type { ForestMetrics } from "../types";

const labels: Array<[keyof ForestMetrics, string]> = [
  ["trust", "信任"],
  ["panic", "恐慌"],
  ["solidarity", "团结"],
  ["gossip", "八卦"],
  ["polarization", "撕裂"],
  ["platformCredibility", "公信力"],
  ["attentionHeat", "热度"],
  ["moderationPressure", "压力"]
];

export function MetricsBar({
  metrics,
  changedKeys = [],
  deltas = {}
}: {
  metrics: ForestMetrics;
  changedKeys?: Array<keyof ForestMetrics>;
  deltas?: Partial<ForestMetrics>;
}) {
  return (
    <section className="metrics-bar">
      {labels.map(([key, label]) => {
        const delta = deltas[key] ?? 0;
        return (
          <div className={`metric-pill metric-${key} ${changedKeys.includes(key) ? "changed" : ""}`} key={key}>
            <span>{label}</span>
            {delta !== 0 && <em className={delta > 0 ? "delta-up" : "delta-down"}>{delta > 0 ? `+${delta}` : delta}</em>}
            <div className="metric-track">
              <i style={{ width: `${metrics[key]}%` }} />
            </div>
            <b>{metrics[key]}</b>
          </div>
        );
      })}
    </section>
  );
}
