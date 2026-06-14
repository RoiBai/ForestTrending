import { initialAnimals, spriteMap } from "../data/animals";
import { localizeNewsTitle } from "../simulation/newsToForestAdapter";
import type { DaySummary as DaySummaryType } from "../types";
import { useState } from "react";

type Props = {
  summary: DaySummaryType;
  aiNote?: string;
  onNextDay: () => void;
  onReset: () => void;
};

export function DaySummary({ summary, aiNote, onNextDay, onReset }: Props) {
  const [showSources, setShowSources] = useState(false);
  const nameById = Object.fromEntries(initialAnimals.map((animal) => [animal.id, animal.displayName]));
  const topTopic = summary.topTopics[0];
  const mostTalkedAnimals = summary.topTopics
    .flatMap((topic) => topic.reactions.map((reaction) => nameById[reaction.animalId] ?? reaction.animalId))
    .filter((name, index, all) => all.indexOf(name) === index)
    .slice(0, 4);
  const narrativeText =
    aiNote ||
    [
      topTopic
        ? `今天公告栏前最热的是「${topTopic.forestHeadline}」。它一开始只是贴在木板上的一条消息，后来被不同动物读出了不同重点。`
        : "今天公告栏前没有真正展开的大讨论，森林像是把风声收进了树叶里。",
      summary.biggestMisunderstanding
        ? `最大的误会是：${summary.biggestMisunderstanding}。有些动物把担心说得更大，也有动物试着把事实和猜测分开。`
        : "今天没有形成特别大的误会，但很多小声议论仍然留在树下。",
      mostTalkedAnimals.length
        ? `${mostTalkedAnimals.join("、")}在讨论里留下了明显影响。它们的性格让同一条消息变成了不同方向：有人紧张，有人求证，也有人安抚。`
        : "值班小队和路过的小动物都还在观察，下一次公告可能会让关系变化更明显。",
      `一天结束时，森林的信任、公信力和恐慌都留下了痕迹。今天的决定不会马上消失，它会变成明天动物们记得的背景。`
    ].join(" ");
  const agentImpacts = summary.topTopics
    .flatMap((topic) => [
      ...topic.helperNotes,
      ...topic.reactions.slice(0, 2).map((reaction) => `${nameById[reaction.animalId] ?? reaction.animalId}：${reaction.bubbleText}`)
    ])
    .slice(0, 6);

  return (
    <main className="summary-screen">
      <section className={`summary-header rating-${summary.rating.toLowerCase()}`}>
        <div>
          <p className="eyebrow">第 {summary.dayNumber} 天日报</p>
          <h1>森林今日日报</h1>
          <span>今日公告栏讨论已整理</span>
        </div>
        <div className="grade-block">
          <small>Grade</small>
          <strong>{summary.rating}</strong>
          <span>{summary.crisis ? "森林信任危机" : summary.objective?.completed ? "结果：完成" : "结果：未完成"}</span>
        </div>
      </section>
      <section className="summary-report-grid">
        <div className="summary-panel narrative-panel">
          <h2>森林今日后记</h2>
          <p>{narrativeText}</p>
        </div>
        <div className="summary-panel">
          <h3>最热三件事</h3>
          {summary.topTopics.length ? (
            summary.topTopics.map((topic, index) => (
              <div className="summary-topic" key={`${topic.headlineId}-${index}`}>
                <strong>{topic.forestHeadline}</strong>
                <span>{topic.actionLabel} · 热度 {topic.heatScore}</span>
                {topic.rumor && <p>传闻：{topic.rumor}</p>}
              </div>
            ))
          ) : (
            <p>今天还没有处理热搜。</p>
          )}
        </div>
        <aside className="summary-panel key-animals-panel">
          <h3>关键动物</h3>
          <div className="trusted-card">
            <img src={spriteMap[summary.mostTrustedAnimal.spriteKey]} alt={summary.mostTrustedAnimal.displayName} />
            <strong>今日最被信任</strong>
            <span>{summary.mostTrustedAnimal.displayName}</span>
          </div>
          <div className="trusted-card anxious">
            <img src={spriteMap[summary.mostAnxiousAnimal.spriteKey]} alt={summary.mostAnxiousAnimal.displayName} />
            <strong>今日最紧张</strong>
            <span>{summary.mostAnxiousAnimal.displayName}</span>
          </div>
          <div className="misunderstanding-card">
            <strong>最大误会</strong>
            <p>{summary.biggestMisunderstanding}</p>
          </div>
        </aside>
      </section>
      <section className="summary-bottom-grid">
        <div className="summary-panel">
          <h3>动物讨论板</h3>
          <ul className="impact-list">
            {(agentImpacts.length ? agentImpacts : summary.consequences).map((impact, index) => (
              <li key={`${impact}-${index}`}>{impact}</li>
            ))}
          </ul>
        </div>
        <div className="summary-panel">
          <h3>奖励</h3>
          <div className="reward-row">
            {summary.rewards.length ? (
              summary.rewards.map((reward, index) => (
                <span key={`${reward.type}-${reward.label}-${index}`}>{reward.label}</span>
              ))
            ) : (
              <span>今天没有奖励，但森林记住了你的选择。</span>
            )}
          </div>
          {summary.newlyUnlockedAchievements.length > 0 && (
            <>
              <h3>新成就</h3>
              <div className="achievement-row">
                {summary.newlyUnlockedAchievements.map((achievement, index) => (
                  <span key={`${achievement.id}-${index}`}>{achievement.title}</span>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
      <section className="summary-panel transformation-panel">
        <div className="transformation-title">
          <h3>新闻变形记录</h3>
          <span>原始消息 → 森林公告 → 动物变体 → 最终版本</span>
        </div>
        {summary.transformationChains.length ? (
          <div className="transformation-list">
            {summary.transformationChains.map((chain) => (
              <article key={chain.headlineId} className="transformation-card">
                <div className="transformation-source">
                  <strong>{chain.demoMode ? "模拟原始新闻" : "原始新闻"}</strong>
                  <p>{localizeNewsTitle(chain.originalHeadline)}</p>
                  {chain.sourceName && <small>{chain.sourceName}</small>}
                </div>
                <div className="transformation-arrow">→</div>
                <div className="transformation-forest">
                  <strong>森林公告</strong>
                  <p>{chain.forestHeadline}</p>
                  {chain.adaptationNote && <small>{chain.adaptationNote}</small>}
                </div>
                <div className="variant-steps">
                  {chain.steps.slice(1).map((step, index) => (
                    <div key={`${chain.headlineId}-${step.label}-${index}`} className="variant-step">
                      <span>{step.label}</span>
                      {step.actionLabel && <em>{step.actionLabel}</em>}
                      <p>{step.text}</p>
                    </div>
                  ))}
                </div>
                <div className="final-version">
                  <strong>最终流传版本</strong>
                  <p>{chain.finalVersion}</p>
                  <small>共记录 {chain.variantCount} 次变体</small>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p>今天还没有足够的讨论记录。处理几条热搜后，这里会显示信息怎样一步步变形。</p>
        )}
      </section>
      <section className="summary-panel source-reveal-panel">
        <div className="source-reveal-title">
          <h3>今日森林故事来自哪些真实消息？</h3>
          <button type="button" onClick={() => setShowSources((value) => !value)}>
            {showSources ? "只看森林总结" : "查看真实来源"}
          </button>
        </div>
        {showSources ? (
          <div className="source-reveal-list">
            {summary.topTopics.length ? (
              summary.topTopics.map((topic, index) => (
                <article key={`${topic.headlineId}-source-${index}`} className="source-reveal-card">
                  <strong>森林热搜：{topic.forestHeadline}</strong>
                  <p>
                    {topic.sourceNews?.demoMode ? "演示模式：这条森林热搜来自模拟新闻模板。" : "真实消息来源："}
                    {topic.sourceNews?.originalTitle ? localizeNewsTitle(topic.sourceNews.originalTitle) : "本地模拟新闻输入"}
                  </p>
                  <span>
                    来源：{topic.sourceNews?.sourceName ?? "模拟新闻台"}
                    {topic.sourceNews?.publishedAt ? ` · ${new Date(topic.sourceNews.publishedAt).toLocaleString()}` : ""}
                  </span>
                  <p>改写方式：{topic.adaptationNote ?? "保留社会结构，去掉真实名称，改写成森林公告栏事件。"}</p>
                  <p>今日教育点：{topic.educationalAngle ?? topic.educationalInsight ?? "同一条消息会被不同动物理解成不同故事。"}</p>
                </article>
              ))
            ) : (
              <p>今天还没有处理热搜，所以没有来源可揭示。</p>
            )}
          </div>
        ) : (
          <p>主游戏只展示森林化后的公告。一天结束后，你可以在这里查看它们从哪些真实新闻结构改写而来。</p>
        )}
      </section>
      <div className="summary-actions">
        <button onClick={onNextDay}>回到首页</button>
        <button className="ghost" onClick={onReset}>重新开档</button>
      </div>
    </main>
  );
}
