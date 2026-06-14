import { spriteMap } from "../data/animals";
import { helperSkills } from "../simulation/progressionEngine";
import type { AnimalProfile, DailyHeadline, ForestMetrics, GameState, SimulationResult } from "../types";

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

const stanceLabels: Record<string, string> = {
  amplify: "🔥 放大",
  doubt: "? 怀疑",
  protect: "🛡 保护",
  panic: "! 紧张",
  believe: "👀 围观",
  ignore: "👀 围观",
  calm: "🕊 安抚",
  exploit: "🦊 利用",
  fact_check: "✓ 查证",
  misunderstand: "? 误读",
  observe: "👀 观察"
};

const metricLabels: Record<keyof ForestMetrics, string> = {
  trust: "信任",
  panic: "恐慌",
  solidarity: "团结",
  gossip: "八卦",
  polarization: "撕裂",
  platformCredibility: "公信力",
  attentionHeat: "热度",
  moderationPressure: "压力"
};

type Props = {
  state: GameState;
  activeHeadline?: DailyHeadline;
  result?: SimulationResult;
  selectedAnimalId?: string;
  helperTriggeredIds: string[];
  aiNote?: string;
  aiStatus?: "idle" | "loading" | "llm";
  aiModel?: string;
};

function moodLabel(animal: AnimalProfile) {
  if (animal.anxiety >= 72) return "紧张";
  if (animal.mood >= 68) return "稳定";
  if (animal.mood <= 42) return "低落";
  return "观望";
}

function behaviorLabel(animal: AnimalProfile) {
  const labels: Record<string, string> = {
    wandering: "散步观察",
    pausing: "停下思考",
    observing: "旁听公告",
    walking_to_board: "走向公告栏",
    discussing: "参与讨论",
    whispering: "小声议论",
    fact_checking: "查证消息",
    protecting: "保护同伴",
    leaving: "离开人群",
    avoiding_crowd: "避开人群"
  };
  return labels[animal.currentBehavior ?? ""] ?? "观察公告栏";
}

function relationHints(animal: AnimalProfile, animals: Record<string, AnimalProfile>) {
  return Object.entries(animal.relationships)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 3)
    .map(([id, value]) => `${animals[id]?.displayName ?? id} ${value > 0 ? "+" : ""}${value}`);
}

function buildAgentLogs(state: GameState, result?: SimulationResult) {
  if (!result) return ["选择一条热搜后，小动物会按性格靠近公告栏。"];
  const reactionLogs = result.reactions.slice(0, 6).map((reaction) => {
    const animal = state.animals[reaction.animalId];
    const stance = stanceLabels[reaction.stance] ?? reaction.stance;
    return `${animal?.displayName ?? "有动物"}：${stance}，${reaction.bubbleText}`;
  });
  const relationshipLogs = result.relationshipEvents.slice(0, 3).map((event) => event.text);
  const helperLogs = (result.helperNotes ?? []).map((note) => note);
  return [...helperLogs, ...reactionLogs, ...relationshipLogs].slice(0, 10);
}

function buildCauseLogs(result?: SimulationResult, aiNote?: string) {
  if (!result) return ["还没有行动。选择热搜后使用底部按钮，右侧会解释后果链。"];
  const metricLogs = Object.entries(result.metricsDelta)
    .filter(([, value]) => value !== 0)
    .map(([key, value]) => `${metricLabels[key as keyof ForestMetrics]} ${value && value > 0 ? "+" : ""}${value}`);
  return [
    result.verifiedContext ? `核查上下文：${result.verifiedContext}` : "",
    result.rumor ? `传闻变形：${result.rumor}` : "",
    result.groupBehavior,
    metricLogs.length ? `指标变化：${metricLogs.join(" / ")}` : "",
    aiNote && !result.discussion ? `森林旁白：${aiNote}` : ""
  ].filter(Boolean);
}

function aiStatusText(status?: Props["aiStatus"], model?: string) {
  if (status === "loading") return "小动物正在围着公告栏讨论...";
  if (status === "llm") return "公告栏旁边已经有了新说法";
  return "选择公告后，小动物会靠近公告栏";
}

function helperStatus(id: string, helperTriggeredIds: string[], result?: SimulationResult) {
  const note = result?.helperNotes?.find((item) => item.includes("猫头鹰") || item.includes("熊猫") || item.includes("兔妈妈") || item.includes("乌鸦") || item.includes("狐狸"));
  if (helperTriggeredIds.includes(id)) return { status: "刚刚触发", note: note ?? "正在介入讨论。", effect: "指标已随能力变化。" };
  const animalComment = result?.reactions.find((reaction) => reaction.animalId === id)?.bubbleText;
  if (animalComment) return { status: "正在介入", note: animalComment, effect: "影响当前讨论方向。" };
  return { status: "旁听中", note: "暂无", effect: "等待合适时机。" };
}

export function AgentInspector({ state, activeHeadline, result, selectedAnimalId, helperTriggeredIds, aiNote, aiStatus, aiModel }: Props) {
  const selectedAnimal = selectedAnimalId ? state.animals[selectedAnimalId] : undefined;
  const selectedReaction = selectedAnimal ? result?.reactions.find((reaction) => reaction.animalId === selectedAnimal.id) : undefined;
  const relatedAnimals = activeHeadline?.affectedAnimalIds.map((id) => state.animals[id]).filter(Boolean) ?? [];
  const logs = buildAgentLogs(state, result);
  const causeLogs = buildCauseLogs(result, aiNote);

  return (
    <aside className="agent-inspector">
      <section className="inspector-section topic-section">
        <h2>当前公告</h2>
        <div className={`ai-status ${aiStatus ?? "idle"}`}>{aiStatusText(aiStatus, aiModel)}</div>
        {activeHeadline ? (
          <>
            <div className="topic-rank">#{activeHeadline.rank} · 热度 {activeHeadline.heatScore}</div>
            <h3>{activeHeadline.forestHeadline}</h3>
            <p>分类：{categoryLabels[activeHeadline.category]}</p>
            <div className="public-version">
              <strong>森林里的当前理解</strong>
              <span>{result?.publicInterpretation ?? "刚刚发布，动物们还在形成第一轮理解。"}</span>
            </div>
            {result?.rumor && (
              <div className="rumor-version">
                <strong>传闻版本</strong>
                <span>{result.rumor}</span>
              </div>
            )}
            <div className="mini-tags">
              {activeHeadline.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <div className="related-row">
              {relatedAnimals.slice(0, 6).map((animal) => (
                <span key={animal.id}>{animal.displayName}</span>
              ))}
            </div>
          </>
        ) : (
          <p>先从左侧选择一条热搜。</p>
        )}
      </section>

      <section className="inspector-section helper-section">
        <h2>值班小队</h2>
        <div className="inspector-helper-grid">
          {state.selectedHelperIds.map((id) => {
            const animal = state.animals[id];
            const skill = helperSkills[id];
            const status = helperStatus(id, helperTriggeredIds, result);
            if (!animal) return null;
            return (
              <div key={id} className={["inspector-helper", helperTriggeredIds.includes(id) ? "triggered" : ""].join(" ")}>
                <img src={spriteMap[animal.spriteKey]} alt={animal.displayName} />
                <strong>{animal.displayName}</strong>
                <span>{skill?.skillName ?? "森林直觉"}</span>
                <em>状态：{status.status}</em>
                <small>最近介入：{status.note}</small>
              </div>
            );
          })}
        </div>
      </section>

      <section className="inspector-section discussion-section">
        <h2>动物讨论</h2>
        {result?.discussionClusters?.length ? (
          <div className="cluster-list">
            {result.discussionClusters.map((cluster) => (
              <div key={cluster.clusterId} className={`cluster-row ${cluster.kind}`}>
                <strong>{cluster.label}</strong>
                <span>{cluster.comments.map((comment) => comment.displayName).join(" + ")}</span>
                <small>{cluster.educationalInsight}</small>
              </div>
            ))}
          </div>
        ) : (
          <p>公告贴上后，动物会聚成小组讨论。</p>
        )}
      </section>

      <section className="inspector-section animal-profile-section">
        <h2>选中动物</h2>
        {selectedAnimal ? (
          <div className="inspector-animal-profile">
            <div className="animal-profile-main">
              <img src={spriteMap[selectedAnimal.spriteKey]} alt={selectedAnimal.displayName} />
              <div>
              <h3>{selectedAnimal.displayName}</h3>
              <p>性格：{selectedAnimal.personalityTags.join(" / ")}</p>
              <p>当前心情：{moodLabel(selectedAnimal)}</p>
              <p>当前行为：{behaviorLabel(selectedAnimal)}</p>
              <p>当前立场：{selectedReaction ? stanceLabels[selectedReaction.stance] : "旁听"}</p>
              </div>
            </div>
            <div className="animal-stat-grid">
              <span>信任 {selectedAnimal.trustInPlatform}</span>
              <span>焦虑 {selectedAnimal.anxiety}</span>
              <span>影响 {selectedAnimal.influence}</span>
              <span>心情 {selectedAnimal.mood}</span>
            </div>
            <div className="animal-wide-cards">
              <div className="belief-card">
                <strong>相信的版本</strong>
                <span>{selectedAnimal.currentBelief ?? result?.publicInterpretation ?? "还没形成稳定看法。"}</span>
              </div>
              <div className="belief-card">
                <strong>最近发言</strong>
                <span>{selectedAnimal.recentComment ?? selectedReaction?.bubbleText ?? "正在听。 "}</span>
              </div>
            </div>
            {helperSkills[selectedAnimal.id] && state.selectedHelperIds.includes(selectedAnimal.id) && (
              <div className="ability-note">值班能力：{helperSkills[selectedAnimal.id].skillName}</div>
            )}
            <div className="memory-list">
              <strong>近期记忆</strong>
              {selectedAnimal.memories.slice(0, 3).map((memory) => (
                <span key={memory}>{memory}</span>
              ))}
            </div>
            <div className="memory-list">
              <strong>关系提示</strong>
              {relationHints(selectedAnimal, state.animals).map((hint) => (
                <span key={hint}>{hint}</span>
              ))}
            </div>
          </div>
        ) : (
          <p>点击森林里的小动物，查看它现在怎么理解这条热搜。</p>
        )}
      </section>

      <section className="inspector-section log-section">
        <h2>今日影响</h2>
        <ul>
          {logs.map((log) => (
            <li key={log}>{log}</li>
          ))}
        </ul>
      </section>

      <section className="inspector-section log-section cause-section">
        <h2>变化原因</h2>
        <ul>
          {causeLogs.map((log) => (
            <li key={log}>{log}</li>
          ))}
        </ul>
        {result?.discussion?.educationalInsight && <div className="education-tip">教育提示：{result.discussion.educationalInsight}</div>}
      </section>
    </aside>
  );
}
