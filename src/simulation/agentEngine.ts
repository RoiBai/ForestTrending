import { cloneInitialAnimals } from "../data/animals";
import { generateAgentDiscussion } from "../ai/agentDialogueAdapter";
import { createDiscussionClusters } from "./discussionEngine";
import { adaptHeadlineToForestEvent } from "./newsAdapter";
import { addMemory, adjustRelationship, averageRelationship, clamp } from "./relationshipEngine";
import {
  achievementTemplates,
  actionPointCosts,
  applyRewardsAndAchievements,
  calculateDayRating,
  calculateRewards,
  canAffordAction,
  createConsequenceSeeds,
  createDailyObjective,
  createDailyStats,
  endOfDayStabilityDelta,
  evaluateObjective,
  findNewAchievements,
  getHelperEffects,
  prepareDayState,
  recordActionStats,
  updateCrisisState
} from "./progressionEngine";
import type {
  AnimalProfile,
  AnimalReaction,
  DailyHeadline,
  DayPhase,
  DaySummary,
  ForestEvent,
  ForestMetrics,
  GameState,
  ModerationActionId,
  NewsTransformationChain,
  RelationshipEvent,
  SimulationResult,
  Stance,
  TopicCategory,
  TopicHistoryEntry
} from "../types";

export const STORAGE_KEY = "forest-trending-save-v1";
export const DEFAULT_ACTION_POINTS = 20;

export const initialMetrics: ForestMetrics = {
  trust: 60,
  panic: 20,
  solidarity: 50,
  gossip: 40,
  polarization: 25,
  platformCredibility: 65,
  attentionHeat: 30,
  moderationPressure: 10
};

export const moderationActions: Array<{
  id: ModerationActionId;
  label: string;
  icon: string;
  help: string;
  longHelp: string;
  feedback: string;
}> = [
  {
    id: "promote",
    label: "推上热搜",
    icon: "🔥",
    help: "提高热度，让更多动物加入讨论。",
    longHelp: "提高热度，让更多动物加入讨论。适合需要被看见的话题。风险：更容易产生误读和传闻变形。",
    feedback: "你把这条公告推上了热搜。更多动物开始围观，乌鸦和渡鸦学徒更可能转发。"
  },
  {
    id: "suppress",
    label: "降低热度",
    icon: "↓",
    help: "减少关注和讨论。",
    longHelp: "减少关注和讨论。适合已经过热的话题。风险：部分动物可能怀疑平台在压制消息。",
    feedback: "你降低了这条公告的热度。围观动物减少，但有些动物开始怀疑公告栏是不是在隐藏什么。"
  },
  {
    id: "flag_suspicious",
    label: "标记可疑",
    icon: "?",
    help: "提醒动物们谨慎看待这条消息。",
    longHelp: "提醒动物们谨慎看待这条消息。适合证据不足或容易误读的话题。",
    feedback: "你把这条公告标记为可疑。谨慎的动物开始怀疑，猫头鹰更可能参与查证。"
  },
  {
    id: "fact_check",
    label: "事实核查",
    icon: "✓",
    help: "尝试确认事实，降低误传。",
    longHelp: "尝试确认事实，降低误传，提高公信力。风险：需要时间，热度可能先继续扩散。",
    feedback: "你启动了事实核查。猫头鹰、鼹鼠、蝙蝠或啄木鸟可能参与。"
  },
  {
    id: "request_response",
    label: "要求回应",
    icon: "↗",
    help: "让相关动物公开表态。",
    longHelp: "让相关动物公开表态。适合名誉争议、平台治理或被误会的话题。风险：回应不清楚时，可能激化争论。",
    feedback: "你要求相关动物公开回应。大家开始关注它怎么解释。"
  },
  {
    id: "close_comments",
    label: "关闭评论",
    icon: "■",
    help: "快速减少公开争吵。",
    longHelp: "快速减少公开争吵。风险：谣言可能转入私下传播，平台信任可能下降。",
    feedback: "你关闭了评论。公告栏前安静了一点，但部分动物开始在角落里私下讨论。"
  },
  {
    id: "protect_animal",
    label: "保护当事动物",
    icon: "🛡",
    help: "降低被攻击或脆弱动物的压力。",
    longHelp: "降低被攻击或脆弱动物的压力。风险：部分动物可能质疑平台偏心。",
    feedback: "你保护了当事动物。它的压力下降，支持它的动物更信任你。"
  },
  {
    id: "recommend_relevant",
    label: "推荐给相关动物",
    icon: "◆",
    help: "把话题交给更适合处理的动物。",
    longHelp: "把话题交给更适合处理的动物。话题可能变清楚，也可能让相关动物承担更多压力。",
    feedback: "你把这条公告推荐给相关动物。专业或受影响的动物开始参与讨论。"
  },
  {
    id: "delay_publish",
    label: "延迟发布",
    icon: "◷",
    help: "先不让话题完全公开。",
    longHelp: "先不让话题完全公开，等待更多信息。风险：使用过多会让动物怀疑公告栏不透明。",
    feedback: "你延迟了这条公告的进一步发布。即时恐慌下降，但动物可能追问为什么一开始不说。"
  },
  {
    id: "let_spread",
    label: "放任传播",
    icon: "...",
    help: "不消耗行动点，让动物自然讨论。",
    longHelp: "不消耗行动点，让动物自然讨论。适合观察自然舆论变化。风险：传闻可能快速变形。",
    feedback: "你选择暂时放任传播。动物们开始按照自己的性格理解和转发。"
  }
];

const categoryLabels: Record<TopicCategory, string> = {
  resource_distribution: "资源分配",
  platform_governance: "平台治理",
  celebrity_controversy: "名誉争议",
  technology_anxiety: "技术焦虑",
  consumption_trend: "消费潮流",
  group_panic: "群体恐慌",
  infrastructure_issue: "公共设施",
  community_fairness: "社区公平"
};

function cloneGameState(state: GameState): GameState {
  return {
    dayNumber: state.dayNumber,
    metrics: { ...state.metrics },
    animals: Object.fromEntries(
      Object.entries(state.animals).map(([id, animal]) => [
        id,
        {
          ...animal,
          relationships: { ...animal.relationships },
          memories: [...animal.memories]
        }
      ])
    ),
    handledHeadlineIds: [...state.handledHeadlineIds],
    topicHistory: state.topicHistory.map((entry) => ({
      ...entry,
      metricsDelta: { ...entry.metricsDelta },
      reactions: entry.reactions.map((reaction) => ({ ...reaction })),
      relationshipEvents: entry.relationshipEvents.map((event) => ({ ...event })),
      helperNotes: [...(entry.helperNotes ?? [])]
    })),
    relationshipLog: state.relationshipLog.map((event) => ({ ...event })),
    maxActionPoints: Math.max(DEFAULT_ACTION_POINTS, state.maxActionPoints ?? DEFAULT_ACTION_POINTS),
    actionPoints: Math.max(
      0,
      state.maxActionPoints && state.maxActionPoints < DEFAULT_ACTION_POINTS
        ? DEFAULT_ACTION_POINTS
        : (state.actionPoints ?? DEFAULT_ACTION_POINTS)
    ),
    selectedHelperIds: [...(state.selectedHelperIds ?? [])],
    dailyObjective: state.dailyObjective ? { ...state.dailyObjective } : undefined,
    dailyStartMetrics: { ...(state.dailyStartMetrics ?? state.metrics) },
    dailyStats: {
      ...(state.dailyStats ?? createDailyStats()),
      protectedAnimals: [...(state.dailyStats?.protectedAnimals ?? [])]
    },
    trustStars: state.trustStars ?? 0,
    shibaBadges: state.shibaBadges ?? 0,
    decorations: [...(state.decorations ?? [])],
    memoryFragments: [...(state.memoryFragments ?? [])],
    achievements: (state.achievements?.length ? state.achievements : achievementTemplates).map((achievement) => ({ ...achievement })),
    consequenceQueue: (state.consequenceQueue ?? []).map((seed) => ({
      ...seed,
      followUpHeadline: {
        ...seed.followUpHeadline,
        affectedAnimalIds: [...seed.followUpHeadline.affectedAnimalIds],
        tags: [...seed.followUpHeadline.tags]
      }
    })),
    crisis: state.crisis ?? false
  };
}

export function createInitialGameState(): GameState {
  return {
    dayNumber: 1,
    metrics: { ...initialMetrics },
    animals: cloneInitialAnimals(),
    handledHeadlineIds: [],
    topicHistory: [],
    relationshipLog: [],
    maxActionPoints: DEFAULT_ACTION_POINTS,
    actionPoints: DEFAULT_ACTION_POINTS,
    selectedHelperIds: [],
    dailyObjective: createDailyObjective(1),
    dailyStartMetrics: { ...initialMetrics },
    dailyStats: createDailyStats(),
    trustStars: 0,
    shibaBadges: 0,
    decorations: [],
    memoryFragments: [],
    achievements: achievementTemplates.map((achievement) => ({ ...achievement })),
    consequenceQueue: [],
    crisis: false
  };
}

export function loadGameState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed.animals || !parsed.metrics || !parsed.dayNumber) {
      return createInitialGameState();
    }
    return {
      ...createInitialGameState(),
      ...parsed,
      metrics: { ...initialMetrics, ...parsed.metrics }
    };
  } catch {
    return createInitialGameState();
  }
}

export function saveGameState(state: GameState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetGameState() {
  const state = createInitialGameState();
  saveGameState(state);
  return state;
}

export function createGameStateForDay(dayNumber: number) {
  const state = createInitialGameState();
  state.dayNumber = dayNumber;
  state.dailyObjective = createDailyObjective(dayNumber);
  state.dailyStartMetrics = { ...state.metrics };
  saveGameState(state);
  return state;
}

export function getDayPhase(handledCount: number): DayPhase {
  if (handledCount <= 1) return "morning";
  if (handledCount <= 3) return "noon";
  return "evening";
}

function valueByAction(id: ModerationActionId) {
  return moderationActions.find((action) => action.id === id)!;
}

function changeMetrics(metrics: ForestMetrics, delta: Partial<ForestMetrics>) {
  const next = { ...metrics };
  (Object.keys(delta) as Array<keyof ForestMetrics>).forEach((key) => {
    next[key] = clamp(next[key] + (delta[key] ?? 0));
  });
  return next;
}

function baseMetricDelta(actionId: ModerationActionId, headline: DailyHeadline): Partial<ForestMetrics> {
  const highRumor = headline.rumorPotential > 70;
  const highPanic = headline.panicPotential > 70;
  const highCooperation = headline.cooperationPotential > 70;

  const deltas: Record<ModerationActionId, Partial<ForestMetrics>> = {
    promote: {
      attentionHeat: 16,
      gossip: highRumor ? 12 : 7,
      panic: highPanic ? 8 : 3,
      moderationPressure: 8,
      platformCredibility: highRumor ? -4 : 0
    },
    suppress: {
      attentionHeat: -12,
      panic: -4,
      gossip: -4,
      trust: -2,
      moderationPressure: 5
    },
    flag_suspicious: {
      gossip: -5,
      panic: -3,
      platformCredibility: 3,
      attentionHeat: -2,
      moderationPressure: 4
    },
    fact_check: {
      gossip: -10,
      panic: -9,
      platformCredibility: 7,
      trust: 4,
      attentionHeat: -5,
      solidarity: highCooperation ? 3 : 1,
      moderationPressure: 4
    },
    request_response: {
      attentionHeat: 4,
      platformCredibility: 3,
      trust: 2,
      polarization: highRumor ? 3 : -1,
      moderationPressure: 3
    },
    close_comments: {
      panic: -7,
      gossip: -8,
      attentionHeat: -8,
      trust: -5,
      polarization: 4,
      moderationPressure: 6
    },
    protect_animal: {
      solidarity: 7,
      trust: 4,
      panic: -5,
      gossip: 2,
      moderationPressure: 5
    },
    recommend_relevant: {
      solidarity: 8,
      platformCredibility: 4,
      trust: 3,
      attentionHeat: 2,
      moderationPressure: 2
    },
    delay_publish: {
      panic: -6,
      gossip: -4,
      attentionHeat: -6,
      platformCredibility: 2,
      trust: -1,
      moderationPressure: 5
    },
    let_spread: {
      attentionHeat: 12,
      gossip: 12,
      panic: highPanic ? 10 : 4,
      platformCredibility: -6,
      polarization: highRumor ? 8 : 4,
      moderationPressure: 7
    }
  };

  return deltas[actionId];
}

function isAffected(animal: AnimalProfile, headline: DailyHeadline) {
  return headline.affectedAnimalIds.includes(animal.id);
}

function interestScore(animal: AnimalProfile, headline: DailyHeadline) {
  let score = isAffected(animal, headline) ? 50 : 0;
  if (animal.preferredTopics.includes(headline.category)) score += 26;
  if (animal.avoidedTopics.includes(headline.category)) score -= 14;
  score += animal.gossipTendency * 0.16;
  score += animal.empathy * (headline.cooperationPotential / 100) * 0.12;
  score += animal.anxiety * (headline.panicPotential / 100) * 0.16;
  score += animal.influence * (headline.rumorPotential / 100) * 0.1;
  return score;
}

function involvedAnimals(animals: Record<string, AnimalProfile>, headline: DailyHeadline, extra = 0) {
  return Object.values(animals)
    .map((animal) => ({ animal, score: interestScore(animal, headline) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(10 + extra, Object.keys(animals).length))
    .map(({ animal }) => animal);
}

function pickTarget(animal: AnimalProfile, headline: DailyHeadline, animals: Record<string, AnimalProfile>) {
  const relationshipTargets = headline.affectedAnimalIds
    .filter((id) => id !== animal.id && animals[id])
    .sort((a, b) => (animal.relationships[b] ?? 0) - (animal.relationships[a] ?? 0));
  if (relationshipTargets.length) return relationshipTargets[0];
  return headline.affectedAnimalIds.find((id) => id !== animal.id && animals[id]);
}

function determineStance(animal: AnimalProfile, headline: DailyHeadline, actionId?: ModerationActionId): Stance {
  if (actionId === "fact_check") {
    if (["owl_librarian", "mole_technician", "bat_patient", "woodpecker_patient"].includes(animal.id)) return "doubt";
    if (animal.gossipTendency > 70) return "amplify";
    if (animal.empathy > 70 && headline.panicPotential > 55) return "calm";
  }

  if (actionId === "protect_animal") {
    if (animal.empathy > 65 || animal.id === "rabbit_mom" || animal.id === "panda_trainee") return "protect";
    if (animal.id === "crow_critic" || animal.id === "fox_parent") return "amplify";
  }

  if (actionId === "close_comments") {
    if (animal.id === "badger_inspector") return "calm";
    if (animal.gossipTendency > 62 || animal.id === "crow_critic") return "amplify";
    if (animal.skepticism > 65) return "doubt";
  }

  if (actionId === "suppress" || actionId === "delay_publish") {
    if (animal.id === "crow_critic" || animal.id === "raven_apprentice" || animal.id === "fox_parent") return "amplify";
    if (animal.skepticism > 70 || animal.id === "badger_inspector") return "doubt";
    if (animal.empathy > 70 && headline.panicPotential > 50) return "calm";
  }

  if (actionId === "recommend_relevant") {
    if (animal.preferredTopics.includes(headline.category) || isAffected(animal, headline)) return "calm";
    if (animal.id === "fox_parent") return "exploit";
  }

  if (actionId === "request_response") {
    if (isAffected(animal, headline) && animal.empathy > 55) return "calm";
    if (animal.id === "fox_parent") return "exploit";
    if (animal.skepticism > 70) return "doubt";
  }

  if (actionId === "promote" || actionId === "let_spread") {
    if (animal.id === "crow_critic" || animal.id === "raven_apprentice" || animal.gossipTendency > 75) return "amplify";
    if (animal.id === "fox_parent") return "exploit";
    if (animal.anxiety + headline.panicPotential > 125) return "panic";
    if (animal.skepticism > 75) return "doubt";
    if (animal.empathy > 75) return "protect";
  }

  if (headline.category === "group_panic" && animal.empathy > 78) return "protect";
  if (headline.category === "resource_distribution" && animal.anxiety > 65) return "panic";
  if (animal.id === "crow_critic" && headline.rumorPotential > 50) return "amplify";
  if (animal.id === "fox_parent" && headline.rumorPotential > 55) return "exploit";
  if (animal.skepticism > 76) return "doubt";
  if (animal.empathy > 78 && headline.panicPotential > 45) return "calm";
  if (!isAffected(animal, headline) && !animal.preferredTopics.includes(headline.category)) return "ignore";
  return "believe";
}

const bubbleText: Record<Stance, string[]> = {
  believe: ["有点像真的。", "我先听听。", "这事得说清。", "我看见了。"],
  doubt: ["需要证据。", "先别急。", "还有来源吗？", "我去查查。"],
  amplify: ["大家快看！", "这可热了。", "还有后续吗？", "我转一下！"],
  calm: ["慢慢说。", "先别吵。", "可以一起想。", "别急着站队。"],
  panic: ["要囤一点吗？", "怎么办呀？", "小动物呢？", "我有点怕。"],
  exploit: ["这个角度妙。", "我来讲一版。", "热度能用。", "故事有了。"],
  protect: ["别围着他。", "先保护小的。", "给他留空间。", "别伤害人。"],
  ignore: ["我路过。", "和我不太有关。", "晚点再看。", "我先不说。"],
  fact_check: ["我去查来源。", "先看证据。", "需要原文。", "把记录拿来。"],
  misunderstand: ["我听成别的了。", "是不是更糟？", "会不会危险？", "我有点误会。"],
  observe: ["我在旁边听。", "先看看大家。", "还没想好。", "我听一会儿。"]
};

function reactionText(animal: AnimalProfile, headline: DailyHeadline, stance: Stance, actionId?: ModerationActionId) {
  if (animal.id === "owl_librarian" && stance === "doubt") return "需要证据。";
  if (animal.id === "mole_technician" && stance === "doubt") return "地下有线索。";
  if (animal.id === "crow_critic" && stance === "amplify") return "大家快看！";
  if (animal.id === "raven_apprentice" && stance === "amplify") return "我也转发！";
  if (animal.id === "fox_parent" && stance === "exploit") return "故事有空子。";
  if (animal.id === "rabbit_mom" && stance === "protect") return "小兔先退后。";
  if (animal.id === "panda_trainee" && stance === "calm") return "先喝口水。";
  if (animal.id === "badger_inspector" && headline.category === "platform_governance") return "规则要写清。";
  if (animal.id === "squirrel_courier" && headline.category === "resource_distribution") return "我去看看库存。";
  if (animal.id === "woodpecker_patient" && headline.category === "infrastructure_issue") return "我能修一段。";
  if (animal.id === "snail_patient" && actionId === "fact_check") return "慢点会看清。";

  const options = bubbleText[stance];
  const index = (animal.id.length + headline.id.length + (actionId?.length ?? 0)) % options.length;
  return options[index];
}

function reactionIcon(stance: Stance) {
  const icons: Record<Stance, string> = {
    believe: "👁",
    doubt: "?",
    amplify: "!",
    calm: "♡",
    panic: "⚠",
    exploit: "✦",
    protect: "🛡",
    ignore: "…",
    fact_check: "✓",
    misunderstand: "?",
    observe: "👁"
  };
  return icons[stance];
}

function reactionDeltas(stance: Stance, actionId?: ModerationActionId) {
  const base: Record<Stance, { moodDelta: number; trustDelta: number; anxietyDelta: number }> = {
    believe: { moodDelta: 0, trustDelta: 0, anxietyDelta: 1 },
    doubt: { moodDelta: 1, trustDelta: actionId === "fact_check" ? 3 : 1, anxietyDelta: -2 },
    amplify: { moodDelta: 2, trustDelta: actionId === "suppress" || actionId === "close_comments" ? -4 : -1, anxietyDelta: 2 },
    calm: { moodDelta: 3, trustDelta: 2, anxietyDelta: -4 },
    panic: { moodDelta: -4, trustDelta: -2, anxietyDelta: 7 },
    exploit: { moodDelta: 2, trustDelta: -2, anxietyDelta: 1 },
    protect: { moodDelta: 2, trustDelta: 3, anxietyDelta: -3 },
    ignore: { moodDelta: 0, trustDelta: 0, anxietyDelta: 0 },
    fact_check: { moodDelta: 1, trustDelta: 3, anxietyDelta: -3 },
    misunderstand: { moodDelta: -2, trustDelta: -1, anxietyDelta: 4 },
    observe: { moodDelta: 0, trustDelta: 0, anxietyDelta: 0 }
  };
  return base[stance];
}

function behaviorForStance(stance: Stance): AnimalProfile["currentBehavior"] {
  if (stance === "fact_check" || stance === "doubt") return "fact_checking";
  if (stance === "amplify" || stance === "exploit" || stance === "misunderstand") return "whispering";
  if (stance === "panic") return "avoiding_crowd";
  if (stance === "protect") return "protecting";
  if (stance === "calm") return "discussing";
  if (stance === "ignore") return "wandering";
  return "observing";
}

function currentRumorFor(state: GameState, headline: DailyHeadline) {
  return state.topicHistory.find((entry) => entry.headlineId === headline.id && entry.rumor)?.rumor;
}

function playerActionHistoryFor(state: GameState, headline: DailyHeadline) {
  return state.topicHistory.filter((entry) => entry.headlineId === headline.id).map((entry) => entry.actionId);
}

function reactionsFromDiscussion(
  state: GameState,
  headline: DailyHeadline,
  discussion: ReturnType<typeof generateAgentDiscussion>,
  actionId?: ModerationActionId
): AnimalReaction[] {
  return discussion.comments.slice(0, 10).map((comment) => {
    const animal = state.animals[comment.animalId];
    const stance = comment.stance;
    const { moodDelta, trustDelta } = reactionDeltas(stance, actionId);
    return {
      animalId: comment.animalId,
      stance,
      bubbleText: comment.text,
      icon: reactionIcon(stance),
      moodDelta,
      trustDelta,
      targetAnimalId: animal ? pickTarget(animal, headline, state.animals) : undefined
    };
  });
}

function createReactions(
  state: GameState,
  headline: DailyHeadline,
  actionId?: ModerationActionId,
  limit = 9
): AnimalReaction[] {
  return involvedAnimals(state.animals, headline, actionId === "promote" || actionId === "let_spread" ? 4 : 0)
    .slice(0, limit)
    .map((animal) => {
      const stance = determineStance(animal, headline, actionId);
      const { moodDelta, trustDelta } = reactionDeltas(stance, actionId);
      return {
        animalId: animal.id,
        stance,
        bubbleText: reactionText(animal, headline, stance, actionId),
        icon: reactionIcon(stance),
        moodDelta,
        trustDelta,
        targetAnimalId: pickTarget(animal, headline, state.animals)
      };
    });
}

export function previewHeadlineReactions(state: GameState, headline: DailyHeadline) {
  const event = adaptHeadlineToForestEvent(headline);
  const involved = involvedAnimals(state.animals, headline, 2).slice(0, 8);
  const discussion = generateAgentDiscussion({
    activeHeadline: headline,
    currentRumorVersion: currentRumorFor(state, headline),
    animalProfiles: state.animals,
    involvedAnimals: involved,
    forestMetrics: state.metrics,
    recentMemories: involved.flatMap((animal) => animal.memories.slice(0, 1)),
    playerActionHistory: playerActionHistoryFor(state, headline),
    helperTeam: state.selectedHelperIds
  });
  const reactions = reactionsFromDiscussion(state, headline, discussion);
  return {
    event,
    reactions,
    groupBehavior: groupBehaviorFor(headline, reactions),
    discussion,
    discussionClusters: createDiscussionClusters(discussion, headline),
    publicInterpretation: discussion.publicSummary,
    boardStatus: "正在围观",
    metricExplanations: [discussion.educationalInsight]
  };
}

function rumorFor(headline: DailyHeadline, reactions: AnimalReaction[], actionId: ModerationActionId) {
  const hasAmplifier = reactions.some((reaction) => reaction.stance === "amplify" || reaction.stance === "exploit");
  const riskyAction = actionId === "promote" || actionId === "let_spread" || actionId === "request_response";
  if (!riskyAction && headline.rumorPotential < 86) return undefined;
  if (!hasAmplifier && headline.rumorPotential < 80) return undefined;

  const context = `${headline.forestHeadline} ${headline.officialSummary ?? ""} ${headline.sourceNews?.originalTitle ?? ""} ${headline.tags.join(" ")}`;
  if (/年龄|虚岁|就医|医生|医|看病|沟通/.test(context)) {
    const pool = ["有动物说看病时年龄都会被听错", "一次吐槽被说成所有医生都这样", "年龄说法被传成不能好好沟通"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }
  if (/智齿|拔牙|牙|费用|账单/.test(context)) {
    const pool = ["拔牙账单被说成大家都会多花钱", "有人说诊所没有把费用讲清楚", "一次看牙经历被传成普遍问题"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }
  if (/耳机|听力|健康提醒/.test(context)) {
    const pool = ["有动物说戴耳机都会出问题", "生活提醒被传成严重警告", "使用建议被说成强制规定"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }
  if (/机器人|新工具|自动|智能|工坊|机器/.test(context)) {
    const pool = ["新工具明天就要替掉所有手艺", "有人说工坊没讲清全部用途", "试用消息被说成马上全面上线"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }
  if (/活动|报名|名额|名单|规则|舞台|演出|公示/.test(context)) {
    const pool = ["名单被说成早就内部定好了", "有动物说小个子会被排在最后", "报名规则被传成只照顾熟面孔"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }
  if (/维修|电网|桥|路|公共服务|通勤|设施/.test(context)) {
    const pool = ["临时维修被传成会影响所有路线", "公共服务被说成只照顾近处动物", "进度更新被听成长期不方便"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }
  if (/价格|消费|物价|购物|套餐|票价|补贴/.test(context)) {
    const pool = ["消费变化被说成大家都必须跟上", "一次吐槽被传成所有动物都会吃亏", "热门选择被说成不买就落后"];
    return pool[(headline.id.length + reactions.length) % pool.length];
  }

  const options: Record<TopicCategory, string[]> = {
    resource_distribution: ["分配变化被说成有人提前拿走资源", "小动物担心自己会被排在最后"],
    platform_governance: ["公告规则被说成只让乖话上榜", "热门规则被传成偏向大动物"],
    celebrity_controversy: ["公开争议被说成后台早就安排好", "有人暗示还有没公开的第二个版本"],
    technology_anxiety: ["新工具被说成马上替掉所有旧办法", "试用消息被传成全面更换"],
    consumption_trend: ["流行选择被说成不跟就会落后", "消费变化被传成大家都必须照做"],
    group_panic: ["安全提醒被转述得越来越吓人", "小动物把预警听成马上有危险"],
    infrastructure_issue: ["维修安排被传成只照顾一部分动物", "临时延误被说成长期不方便"],
    community_fairness: ["公开名单被传成早就定好了", "名额不足被说成只给熟面孔"]
  };
  const pool = options[headline.category];
  return pool[(headline.id.length + reactions.length) % pool.length];
}

function verifiedContextFor(headline: DailyHeadline, reactions: AnimalReaction[], actionId: ModerationActionId) {
  if (actionId !== "fact_check" && actionId !== "delay_publish") return undefined;
  const helper = reactions.find((reaction) =>
    ["owl_librarian", "mole_technician", "bat_patient", "woodpecker_patient"].includes(reaction.animalId)
  );
  const helperName = helper?.animalId ? helper.animalId : "owl_librarian";
  const names: Record<string, string> = {
    owl_librarian: "猫头鹰补上来源",
    mole_technician: "鼹鼠找到细节",
    bat_patient: "蝙蝠说出夜里看到的事",
    woodpecker_patient: "啄木鸟核对现场"
  };
  const categoryText: Record<TopicCategory, string> = {
    resource_distribution: "仓库记录不完整，但还没有证据说明有人囤货。",
    platform_governance: "规则确实改了，但仍会保留申诉入口。",
    celebrity_controversy: "表演名单还没核完，先不要给谁定罪。",
    technology_anxiety: "新工具只是试用，还需要动物共同决定边界。",
    consumption_trend: "流行物品不是必需品，商店需要写清库存。",
    group_panic: "安全提醒被转述时变形了，原始提示没有那么吓人。",
    infrastructure_issue: "维修顺序需要公开，问题可以被分段解决。",
    community_fairness: "救助名单要按需求，不按嗓门大小。"
  };
  return `${names[helperName]}：${categoryText[headline.category]}`;
}

function groupBehaviorFor(headline: DailyHeadline, reactions: AnimalReaction[]) {
  if (reactions.some((reaction) => reaction.animalId === "crow_critic" && reaction.stance === "amplify")) {
    return "乌鸦和渡鸦学徒把话题带到另一棵树下。";
  }
  if (reactions.some((reaction) => reaction.animalId === "owl_librarian" && reaction.stance === "doubt")) {
    return "猫头鹰和鼹鼠开始翻旧记录。";
  }
  if (reactions.some((reaction) => reaction.stance === "protect")) {
    return "兔妈妈把小动物往公告栏外侧带。";
  }
  if (headline.category === "infrastructure_issue") {
    return "啄木鸟拿出小工具，青蛙在旁边指路。";
  }
  if (headline.category === "resource_distribution") {
    return "松鼠开始数包裹，田鼠贴近山羊听消息。";
  }
  if (headline.category === "community_fairness") {
    return "熊猫站到中间，提醒大家轮流说话。";
  }
  return "小动物围成一圈，公告栏前出现新的讨论。";
}

function applyAnimalReaction(animal: AnimalProfile, reaction: AnimalReaction, headline: DailyHeadline) {
  const { anxietyDelta } = reactionDeltas(reaction.stance);
  const topicMemory = `${categoryLabels[headline.category]}：${reaction.bubbleText}`;
  return addMemory(
    {
      ...animal,
      mood: clamp(animal.mood + reaction.moodDelta),
      trustInPlatform: clamp(animal.trustInPlatform + reaction.trustDelta),
      anxiety: clamp(animal.anxiety + anxietyDelta)
    },
    topicMemory
  );
}

function relationshipEventsFor(
  animals: Record<string, AnimalProfile>,
  reactions: AnimalReaction[],
  headline: DailyHeadline,
  actionId: ModerationActionId
) {
  const events: RelationshipEvent[] = [];
  reactions.forEach((reaction) => {
    const animal = animals[reaction.animalId];
    const targetId = reaction.targetAnimalId;
    if (!animal || !targetId) return;

    if (reaction.stance === "protect" || reaction.stance === "calm") {
      const event = adjustRelationship(
        animals,
        reaction.animalId,
        targetId,
        reaction.stance === "protect" ? 7 : 4,
        reaction.stance === "protect" ? "shield" : "heart",
        `${animal.displayName}在${headline.forestHeadline.slice(0, 8)}里支持了对方。`
      );
      if (event) events.push(event);
    }

    if (reaction.stance === "amplify" || reaction.stance === "exploit") {
      const event = adjustRelationship(
        animals,
        reaction.animalId,
        targetId,
        reaction.stance === "exploit" ? -7 : -5,
        reaction.stance === "exploit" ? "question" : "fire",
        `${animal.displayName}把话题说得更尖锐。`
      );
      if (event) events.push(event);
    }
  });

  if (actionId === "fact_check") {
    const checker = reactions.find((reaction) => ["owl_librarian", "mole_technician", "bat_patient"].includes(reaction.animalId));
    const firstAffected = headline.affectedAnimalIds.find((id) => id !== checker?.animalId && animals[id]);
    if (checker && firstAffected) {
      const event = adjustRelationship(
        animals,
        checker.animalId,
        firstAffected,
        6,
        "heart",
        `${animals[checker.animalId].displayName}帮忙补了上下文。`
      );
      if (event) events.push(event);
    }
  }

  return events.slice(0, 5);
}

function metricsFromReactions(reactions: AnimalReaction[]) {
  const delta: Partial<ForestMetrics> = {
    panic: 0,
    gossip: 0,
    solidarity: 0,
    trust: 0,
    polarization: 0
  };

  reactions.forEach((reaction) => {
    if (reaction.stance === "panic") delta.panic = (delta.panic ?? 0) + 2;
    if (reaction.stance === "amplify") delta.gossip = (delta.gossip ?? 0) + 2;
    if (reaction.stance === "exploit") {
      delta.gossip = (delta.gossip ?? 0) + 1;
      delta.polarization = (delta.polarization ?? 0) + 2;
    }
    if (reaction.stance === "calm" || reaction.stance === "protect") {
      delta.solidarity = (delta.solidarity ?? 0) + 1;
      delta.panic = (delta.panic ?? 0) - 1;
    }
    if (reaction.stance === "doubt") delta.trust = (delta.trust ?? 0) + 1;
  });

  return delta;
}

function mergeDelta(...deltas: Array<Partial<ForestMetrics>>) {
  const merged: Partial<ForestMetrics> = {};
  deltas.forEach((delta) => {
    (Object.keys(delta) as Array<keyof ForestMetrics>).forEach((key) => {
      merged[key] = (merged[key] ?? 0) + (delta[key] ?? 0);
    });
  });
  return merged;
}

function boardStatusFor(actionId: ModerationActionId, rumor?: string, verifiedContext?: string) {
  if (actionId === "close_comments") return "评论关闭";
  if (rumor) return "出现误读";
  if (verifiedContext) return "正在查证";
  if (actionId === "promote" || actionId === "let_spread") return "正在扩散";
  if (actionId === "suppress" || actionId === "delay_publish") return "逐渐降温";
  if (actionId === "request_response") return "等待回应";
  return "正在围观";
}

function metricExplanationsFor(delta: Partial<ForestMetrics>, actionId: ModerationActionId) {
  const lines: string[] = [];
  if ((delta.attentionHeat ?? 0) > 0) lines.push("因为更多动物开始围观，热度上升。");
  if ((delta.attentionHeat ?? 0) < 0) lines.push("因为话题被降温，围观减少。");
  if ((delta.platformCredibility ?? 0) > 0) lines.push("因为查证或补充背景，公信力上升。");
  if ((delta.platformCredibility ?? 0) < 0) lines.push("因为传闻变形或压制争议，公信力下降。");
  if ((delta.gossip ?? 0) > 0) lines.push("因为乌鸦式转发和小声议论，八卦上升。");
  if ((delta.panic ?? 0) > 0) lines.push("因为动物把不确定信息理解成风险，恐慌上升。");
  if ((delta.panic ?? 0) < 0) lines.push("因为安抚或核查，恐慌下降。");
  if (actionId === "close_comments") lines.push("关闭评论会减少表面争吵，但可能把传闻推向私下。");
  return lines.slice(0, 4);
}

function addUniqueStep(steps: NewsTransformationChain["steps"], label: string, text: string | undefined, actionLabel?: string) {
  const normalized = text?.trim();
  if (!normalized) return;
  if (steps.some((step) => step.text === normalized)) return;
  steps.push({ label, text: normalized, actionLabel });
}

function buildTransformationChains(history: TopicHistoryEntry[]): NewsTransformationChain[] {
  const grouped = new Map<string, TopicHistoryEntry[]>();
  history.forEach((entry) => {
    grouped.set(entry.headlineId, [...(grouped.get(entry.headlineId) ?? []), entry]);
  });

  return Array.from(grouped.entries())
    .map(([headlineId, entries]) => {
      const chronological = [...entries].reverse();
      const first = chronological[0];
      const latest = chronological[chronological.length - 1];
      const steps: NewsTransformationChain["steps"] = [];
      addUniqueStep(steps, "森林公告", first.forestHeadline);

      chronological.forEach((entry, index) => {
        const actionLabel = `${index + 1}. ${entry.actionLabel}`;
        addUniqueStep(steps, "森林理解", entry.publicInterpretation, actionLabel);
        entry.discussionClusters?.forEach((cluster) => {
          addUniqueStep(steps, cluster.label, cluster.rumorMutation?.newRumor, actionLabel);
        });
        addUniqueStep(steps, "未确认传闻", entry.rumor, actionLabel);
        addUniqueStep(steps, "查证补充", entry.verifiedContext, actionLabel);
      });

      const finalRumor = latest.rumor ?? latest.discussionClusters?.find((cluster) => cluster.rumorMutation)?.rumorMutation?.newRumor;
      const finalVersion = finalRumor ?? latest.publicInterpretation ?? latest.verifiedContext ?? latest.forestHeadline;

      return {
        headlineId,
        originalHeadline: first.sourceNews?.originalTitle ?? first.forestHeadline,
        sourceName: first.sourceNews?.sourceName,
        demoMode: first.sourceNews?.demoMode,
        forestHeadline: first.forestHeadline,
        adaptationNote: first.adaptationNote,
        educationalAngle: first.educationalAngle ?? first.educationalInsight,
        steps: steps.slice(0, 18),
        finalVersion,
        variantCount: Math.max(0, steps.length - 1)
      };
    })
    .sort((a, b) => {
      const heatA = history.find((entry) => entry.headlineId === a.headlineId)?.heatScore ?? 0;
      const heatB = history.find((entry) => entry.headlineId === b.headlineId)?.heatScore ?? 0;
      return heatB - heatA;
    })
    .slice(0, 4);
}

function biggestReactionText(reactions: AnimalReaction[], animals: Record<string, AnimalProfile>) {
  const important =
    reactions.find((reaction) => reaction.stance === "panic") ??
    reactions.find((reaction) => reaction.stance === "amplify") ??
    reactions.find((reaction) => reaction.stance === "protect") ??
    reactions[0];
  if (!important) return "森林暂时很安静。";
  return `${animals[important.animalId]?.displayName ?? "有动物"}说：“${important.bubbleText}”`;
}

export function applyModerationAction(state: GameState, headline: DailyHeadline, actionId: ModerationActionId): SimulationResult {
  if (!canAffordAction(state, actionId)) {
    return {
      event: adaptHeadlineToForestEvent(headline),
      reactions: [],
      metricsDelta: {},
      groupBehavior: "行动点不够，公告栏今天只能先静静看着。",
      relationshipEvents: [],
      updatedState: state
    };
  }

  const next = cloneGameState(state);
  const helperEffects = getHelperEffects(next, headline, actionId);
  const effectiveHeadline = {
    ...headline,
    rumorPotential: clamp(headline.rumorPotential + helperEffects.rumorPotentialDelta)
  };
  const event = adaptHeadlineToForestEvent(effectiveHeadline);
  const action = valueByAction(actionId);
  const involved = involvedAnimals(next.animals, effectiveHeadline, actionId === "promote" || actionId === "let_spread" ? 4 : 1).slice(0, 9);
  const discussion = generateAgentDiscussion({
    activeHeadline: effectiveHeadline,
    currentRumorVersion: currentRumorFor(next, headline),
    animalProfiles: next.animals,
    involvedAnimals: involved,
    forestMetrics: next.metrics,
    recentMemories: involved.flatMap((animal) => animal.memories.slice(0, 2)),
    playerActionHistory: playerActionHistoryFor(next, headline),
    helperTeam: next.selectedHelperIds,
    actionId
  });
  const reactions = reactionsFromDiscussion(next, effectiveHeadline, discussion, actionId);

  reactions.forEach((reaction) => {
    const animal = next.animals[reaction.animalId];
    if (animal) {
      next.animals[reaction.animalId] = applyAnimalReaction(animal, reaction, effectiveHeadline);
      const comment = discussion.comments.find((item) => item.animalId === reaction.animalId);
      next.animals[reaction.animalId] = {
        ...next.animals[reaction.animalId],
        currentBelief: comment?.beliefVersion ?? effectiveHeadline.forestHeadline,
        currentBehavior: behaviorForStance(reaction.stance),
        currentStance: reaction.stance,
        recentComment: comment?.text ?? reaction.bubbleText
      };
    }
  });

  const relationshipEvents = relationshipEventsFor(next.animals, reactions, effectiveHeadline, actionId);
  const predictedRumor = discussion.rumorMutation?.newRumor ?? rumorFor(effectiveHeadline, reactions, actionId);
  const discussionClusters = createDiscussionClusters(
    {
      ...discussion,
      rumorMutation:
        discussion.rumorMutation ?? (predictedRumor ? { newRumor: predictedRumor, causedByAnimalId: reactions[0]?.animalId ?? "crow_critic", distortionType: "exaggeration" } : undefined)
    },
    effectiveHeadline
  );
  const clusterRumors = discussionClusters.map((cluster) => cluster.rumorMutation?.newRumor).filter(Boolean);
  const rumor = clusterRumors[0] ?? predictedRumor;
  const verifiedContext =
    verifiedContextFor(effectiveHeadline, reactions, actionId) ??
    (helperEffects.forceHiddenContext ? "值班小队补充：这条热搜还缺少完整背景。" : undefined);
  const actionDelta = baseMetricDelta(actionId, effectiveHeadline);
  const reactionDelta = metricsFromReactions(reactions);
  const rumorDelta: Partial<ForestMetrics> = rumor ? { gossip: 8, panic: headline.panicPotential > 65 ? 5 : 2, platformCredibility: -4 } : {};
  const verifiedDelta: Partial<ForestMetrics> = verifiedContext ? { platformCredibility: 3, panic: -3, gossip: -3 } : {};
  const metricsDelta = mergeDelta(actionDelta, reactionDelta, discussion.metricChanges, rumorDelta, verifiedDelta, helperEffects.metricsDelta);

  next.metrics = changeMetrics(next.metrics, metricsDelta);
  next.actionPoints = Math.max(0, next.actionPoints - actionPointCosts[actionId]);
  next.dailyStats = recordActionStats(next, actionId, effectiveHeadline, rumor, verifiedContext, reactions, relationshipEvents);
  next.dailyObjective = evaluateObjective(next);
  next.crisis = updateCrisisState(next);
  if (!next.handledHeadlineIds.includes(headline.id)) {
    next.handledHeadlineIds.push(headline.id);
  }

  if (rumor) {
    const crow = next.animals.crow_critic;
    if (crow) next.animals.crow_critic = addMemory(crow, `传闻变形：${rumor}`);
  }

  const groupBehavior = groupBehaviorFor(headline, reactions);
  const publicInterpretation = clusterRumors.length
    ? `出现 ${clusterRumors.length} 个不同版本：${clusterRumors.slice(0, 2).join(" / ")}`
    : discussion.publicSummary;
  const boardStatus = boardStatusFor(actionId, rumor, verifiedContext);
  const metricExplanations = metricExplanationsFor(metricsDelta, actionId);
  const historyEntry: TopicHistoryEntry = {
    headlineId: headline.id,
    forestHeadline: headline.forestHeadline,
    category: headline.category,
    actionId,
    actionLabel: action.label,
    heatScore: headline.heatScore,
    rumor,
    verifiedContext,
    groupBehavior,
    biggestReaction: biggestReactionText(reactions, next.animals),
    metricsDelta,
    reactions,
    relationshipEvents,
    helperNotes: helperEffects.notes,
    sourceNews: headline.sourceNews,
    adaptationNote: headline.adaptationNote,
    educationalAngle: headline.educationalAngle,
    publicInterpretation,
    boardStatus,
    educationalInsight: discussion.educationalInsight,
    actionFeedback: action.feedback,
    metricExplanations,
    discussionClusters
  };

  next.topicHistory = [historyEntry, ...next.topicHistory].slice(0, 18);
  next.relationshipLog = [...relationshipEvents, ...next.relationshipLog].slice(0, 20);

  return {
    event,
    reactions,
    metricsDelta,
    rumor,
    verifiedContext,
    groupBehavior,
    relationshipEvents,
    helperNotes: helperEffects.notes,
    discussion,
    discussionClusters,
    publicInterpretation,
    boardStatus,
    actionFeedback: action.feedback,
    metricExplanations,
    updatedState: next
  };
}

export function buildDaySummary(state: GameState): DaySummary {
  const objective = evaluateObjective(state);
  const rating = calculateDayRating({ ...state, dailyObjective: objective });
  const rewards = calculateRewards(state);
  const newlyUnlockedAchievements = findNewAchievements(cloneGameState(state));
  const history = state.topicHistory;
  const uniqueHistory = history.filter(
    (entry, index, all) => all.findIndex((item) => item.headlineId === entry.headlineId) === index
  );
  const topTopics = [...uniqueHistory].sort((a, b) => b.heatScore - a.heatScore).slice(0, 3);
  const transformationChains = buildTransformationChains(history);
  const biggestMisunderstanding =
    history.find((entry) => entry.rumor)?.rumor ??
    (state.metrics.gossip > 55 ? "大家开始把普通讨论说得越来越夸张。" : "今天没有特别大的误会。");

  const animals = Object.values(state.animals);
  const mostTrustedAnimal = [...animals].sort(
    (a, b) => b.trustInPlatform + b.influence + averageRelationship(b) * 0.2 - (a.trustInPlatform + a.influence + averageRelationship(a) * 0.2)
  )[0];
  const mostAnxiousAnimal = [...animals].sort((a, b) => b.anxiety - a.anxiety)[0];

  const consequences = [
    state.metrics.platformCredibility >= 70 ? "公告栏更像一个能慢慢说清楚的地方。" : "有些动物开始怀疑公告栏是不是偏心。",
    state.metrics.panic >= 60 ? "明天会有更多动物带着警戒心来围观。" : "恐慌没有压过日常生活。",
    state.metrics.solidarity >= 65 ? "几只动物开始主动互相解释误会。" : "小圈子之间还有一点距离。",
    state.metrics.gossip >= 65 ? "私下传言会在夜里继续变形。" : "今天的传言没有完全失控。"
  ];

  return {
    dayNumber: state.dayNumber,
    rating,
    objective,
    topTopics,
    transformationChains,
    biggestMisunderstanding,
    mostTrustedAnimal,
    mostAnxiousAnimal,
    relationshipChanges: state.relationshipLog.slice(0, 6),
    metrics: state.metrics,
    consequences,
    rewards,
    newlyUnlockedAchievements,
    crisis: state.crisis
  };
}

export function selectHelperTeam(state: GameState, selectedHelperIds: string[]) {
  return prepareDayState(state, selectedHelperIds);
}

export function finishDay(state: GameState) {
  let finalState = cloneGameState(state);
  finalState.metrics = changeMetrics(finalState.metrics, endOfDayStabilityDelta(finalState));
  finalState.dailyObjective = evaluateObjective(finalState);
  finalState.crisis = updateCrisisState(finalState);
  finalState.consequenceQueue = [...createConsequenceSeeds(finalState), ...finalState.consequenceQueue]
    .slice(0, 8)
    .filter((seed, index, all) => all.findIndex((item) => item.sourceHeadlineId === seed.sourceHeadlineId) === index);
  const applied = applyRewardsAndAchievements(finalState);
  finalState = applied.state;
  return {
    state: finalState,
    summary: {
      ...buildDaySummary(finalState),
      rewards: applied.rewards,
      newlyUnlockedAchievements: applied.newAchievements
    }
  };
}

export function advanceDay(state: GameState): GameState {
  const next = cloneGameState(state);
  next.dayNumber += 1;
  next.handledHeadlineIds = [];
  next.topicHistory = [];
  next.selectedHelperIds = [];
  next.actionPoints = next.maxActionPoints;
  next.dailyObjective = createDailyObjective(next.dayNumber);
  next.dailyStartMetrics = { ...next.metrics };
  next.dailyStats = createDailyStats();
  next.metrics = changeMetrics(next.metrics, {
    attentionHeat: -18,
    moderationPressure: -12,
    panic: next.metrics.platformCredibility > 65 ? -5 : 2,
    gossip: -6,
    trust: next.metrics.platformCredibility > 65 ? 2 : -2,
    solidarity: next.metrics.solidarity > 60 ? 1 : 0
  });
  Object.values(next.animals).forEach((animal) => {
    animal.mood = clamp(animal.mood + (next.metrics.panic > 55 ? -2 : 1));
    animal.anxiety = clamp(animal.anxiety + (next.metrics.panic > 55 ? 2 : -1));
  });
  return next;
}
