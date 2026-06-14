import type { DailyHeadline, SimulationResult } from "../types";

type Props = {
  headline?: DailyHeadline;
  result?: SimulationResult;
  aiNote?: string;
  onOpen?: () => void;
};

export function AnnouncementBoard({ headline, result, aiNote, onOpen }: Props) {
  const forestUnderstanding = result?.publicInterpretation ?? "树下开始有小声议论，大家还在看公告原文。";
  const officialTags = headline?.tags.slice(0, 3) ?? [];
  const rumorVariants = (result?.discussionClusters ?? [])
    .map((cluster) => cluster.rumorMutation?.newRumor)
    .filter((rumor): rumor is string => Boolean(rumor));
  return (
    <button
      type="button"
      className="announcement-board"
      onClick={(event) => {
        event.stopPropagation();
        onOpen?.();
      }}
    >
      <div className="board-roof">森林公告栏</div>
      {headline ? (
        <>
          <div className="board-meta">
            <div className="board-rank">#{headline.rank} 热度 {headline.heatScore}</div>
            <div className="board-status">{result?.boardStatus ?? "刚刚发布"}</div>
          </div>
          <h2>{headline.forestHeadline}</h2>
          <div className="board-tags" aria-label="公告标签">
            {officialTags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
          <div className="board-line current">
            <strong>森林理解</strong>
            <span>{forestUnderstanding}</span>
          </div>
          {(rumorVariants.length || result?.rumor) ? (
            <div className="board-rumor-dot" title={rumorVariants.join(" / ") || result?.rumor}>
              传闻 {Math.max(1, rumorVariants.length)}
            </div>
          ) : null}
          {result?.verifiedContext && <div className="context-card good">{result.verifiedContext}</div>}
          {aiNote && !result?.discussion && <div className="context-card ai-note">{aiNote}</div>}
          <div className="board-open-hint">详情</div>
        </>
      ) : (
        <>
          <h2>今天的风声还没贴上来</h2>
          <p>从左边选择一条热搜，小动物会围过来讨论。</p>
          <div className="board-open-hint">详情</div>
        </>
      )}
    </button>
  );
}
