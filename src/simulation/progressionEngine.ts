import { averageRelationship, clamp } from "./relationshipEngine";
import type {
  Achievement,
  AnimalReaction,
  ConsequenceSeed,
  DailyObjective,
  DailyObjectiveId,
  DailyStats,
  DayReward,
  ForestMetrics,
  GameState,
  HeadlineTemplate,
  HelperSkill,
  ModerationActionId,
  RelationshipEvent,
  TopicHistoryEntry
} from "../types";

const DEFAULT_ACTION_POINTS = 20;

export const actionPointCosts: Record<ModerationActionId, number> = {
  promote: 1,
  suppress: 1,
  flag_suspicious: 1,
  delay_publish: 1,
  request_response: 2,
  fact_check: 2,
  close_comments: 2,
  protect_animal: 2,
  recommend_relevant: 2,
  let_spread: 0
};

export const vulnerableAnimalIds = ["rabbit_child", "field_mouse", "deer_student", "hedgehog_complainant", "bear_cub"];

export function createDailyStats(): DailyStats {
  return {
    rumorMutations: 0,
    protectedAnimals: [],
    successfulFactChecks: 0,
    closeCommentsUsed: 0,
    relationshipRepair: 0,
    relationshipDamage: 0,
    highRumorResolved: 0,
    commentsClosedToday: false,
    actionsUsed: 0
  };
}

export const achievementTemplates: Achievement[] = [
  { id: "calm_day", title: "冷静的一天", description: "一天结束时恐慌低于 30。", unlocked: false },
  { id: "light_of_facts", title: "事实之光", description: "累计完成 3 次成功事实核查。", unlocked: false },
  { id: "small_guardian", title: "小动物守护者", description: "在有害热搜中保护小兔、田鼠或小鹿。", unlocked: false },
  { id: "trend_explosion", title: "热搜爆炸", description: "一天内出现 3 次传闻变形。", unlocked: false },
  { id: "crow_festival", title: "乌鸦狂欢", description: "乌鸦成为最有影响力的动物。", unlocked: false },
  { id: "fox_rises", title: "狐狸上位", description: "狐狸从争议里获得明显影响力。", unlocked: false },
  { id: "forest_mediator", title: "森林调解员", description: "一天内修复 3 段受损关系。", unlocked: false },
  { id: "board_of_trust", title: "公告栏之信", description: "平台公信力达到 90。", unlocked: false }
];

export const helperSkills: Record<string, HelperSkill> = {
  rabbit_mom: {
    animalId: "rabbit_mom",
    skillName: "护崽本能",
    kind: "passive",
    description: "保护小兔、田鼠、小鹿、刺猬或小熊时效果更强。",
    upgraded: false
  },
  squirrel_courier: {
    animalId: "squirrel_courier",
    skillName: "快速雷达",
    kind: "passive",
    description: "更早发现资源和消费话题的风险，但容易提高焦虑。",
    upgraded: false
  },
  hedgehog_complainant: {
    animalId: "hedgehog_complainant",
    skillName: "边界提醒",
    kind: "passive",
    description: "关闭评论或保护当事动物时，关系伤害降低。",
    upgraded: false
  },
  deer_student: {
    animalId: "deer_student",
    skillName: "温柔共情",
    kind: "passive",
    description: "提高团结度，但容易被情绪化故事影响。",
    upgraded: false
  },
  crow_critic: {
    animalId: "crow_critic",
    skillName: "热度引线",
    kind: "passive",
    description: "快速提高热度和讨论量，但增加传闻变形风险。",
    upgraded: false
  },
  owl_librarian: {
    animalId: "owl_librarian",
    skillName: "查证书签",
    kind: "passive",
    description: "提高事实核查成功率，降低传闻变形。",
    upgraded: false
  },
  fox_parent: {
    animalId: "fox_parent",
    skillName: "叙事包装",
    kind: "passive",
    description: "让回应更有说服力，但可能让话题被利用。",
    upgraded: false
  },
  badger_inspector: {
    animalId: "badger_inspector",
    skillName: "规则印章",
    kind: "passive",
    description: "降低混乱，适合平台治理话题。",
    upgraded: false
  },
  turtle_elder: {
    animalId: "turtle_elder",
    skillName: "慢慢想清",
    kind: "passive",
    description: "一天结束时额外稳定恐慌和极化。",
    upgraded: false
  },
  raccoon_shopkeeper: {
    animalId: "raccoon_shopkeeper",
    skillName: "玩笑降温",
    kind: "passive",
    description: "降低紧张气氛，但可能让严肃话题被误解。",
    upgraded: false
  },
  goat_gardener: {
    animalId: "goat_gardener",
    skillName: "仓库账本",
    kind: "passive",
    description: "资源话题的事实核查更容易成功。",
    upgraded: false
  },
  mole_technician: {
    animalId: "mole_technician",
    skillName: "地下线索",
    kind: "passive",
    description: "有机会发现隐藏背景。",
    upgraded: false
  },
  panda_trainee: {
    animalId: "panda_trainee",
    skillName: "圆桌拥抱",
    kind: "passive",
    description: "降低恐慌，提高团结。",
    upgraded: false
  },
  frog_patient: {
    animalId: "frog_patient",
    skillName: "天气听诊",
    kind: "passive",
    description: "天气和公共设施话题更容易被解释清楚。",
    upgraded: false
  },
  snail_patient: {
    animalId: "snail_patient",
    skillName: "迟来的总结",
    kind: "passive",
    description: "日终提供更准确的反思，降低长期误会。",
    upgraded: false
  },
  bat_patient: {
    animalId: "bat_patient",
    skillName: "夜间观察",
    kind: "passive",
    description: "私下传闻更容易被发现。",
    upgraded: false
  },
  bear_cub: {
    animalId: "bear_cub",
    skillName: "真心发问",
    kind: "passive",
    description: "让复杂争议变得更容易被大家理解。",
    upgraded: false
  },
  woodpecker_patient: {
    animalId: "woodpecker_patient",
    skillName: "修理方案",
    kind: "passive",
    description: "基础设施和公共问题更容易转化为行动。",
    upgraded: false
  },
  field_mouse: {
    animalId: "field_mouse",
    skillName: "小动物警报",
    kind: "passive",
    description: "更容易发现弱势动物压力。",
    upgraded: false
  },
  rabbit_child: {
    animalId: "rabbit_child",
    skillName: "被看见的声音",
    kind: "passive",
    description: "被保护后，会提高森林对弱小动物处境的理解。",
    upgraded: false
  },
  raven_apprentice: {
    animalId: "raven_apprentice",
    skillName: "学着转发",
    kind: "passive",
    description: "若猫头鹰也值班，减少八卦；否则增加热度风险。",
    upgraded: false
  }
};

const objectiveTemplates: Array<{
  id: DailyObjectiveId;
  title: string;
  description: string;
}> = [
  { id: "panic_below_60", title: "别让森林炸锅", description: "今天结束时，恐慌低于 60。" },
  { id: "credibility_above_50", title: "守住公告栏信誉", description: "今天结束时，平台公信力高于 50。" },
  { id: "resolve_high_rumor", title: "拆掉一条高危传闻", description: "处理至少 1 个高传闻话题，并阻止它变形。" },
  { id: "protect_vulnerable", title: "护住小动物", description: "保护小兔、田鼠、小鹿、刺猬或小熊至少 1 次。" },
  { id: "prevent_mutation", title: "不让传闻变形", description: "今天不要出现任何二次传闻。" },
  { id: "use_fact_check", title: "点亮事实核查", description: "今天至少使用 1 次事实核查。" },
  { id: "no_close_comments", title: "别急着关门", description: "今天不要关闭评论。" },
  { id: "increase_solidarity", title: "让大家站近一点", description: "今天结束时，团结度比早上更高。" }
];

function seededIndex(dayNumber: number, length: number) {
  return Math.abs((dayNumber * 1103515245 + 12345) % length);
}

export function createDailyObjective(dayNumber: number): DailyObjective {
  const template = objectiveTemplates[seededIndex(dayNumber, objectiveTemplates.length)];
  return {
    ...template,
    completed: false,
    failed: false,
    progressText: "今天刚开始。"
  };
}

export function prepareDayState(state: GameState, selectedHelperIds: string[]): GameState {
  const maxActionPoints = Math.max(DEFAULT_ACTION_POINTS, state.maxActionPoints || DEFAULT_ACTION_POINTS);
  return {
    ...state,
    maxActionPoints,
    actionPoints: maxActionPoints,
    selectedHelperIds: selectedHelperIds.slice(0, 3),
    dailyObjective: createDailyObjective(state.dayNumber),
    dailyStartMetrics: { ...state.metrics },
    dailyStats: createDailyStats(),
    handledHeadlineIds: []
  };
}

export function canAffordAction(state: GameState, actionId: ModerationActionId) {
  return state.actionPoints >= actionPointCosts[actionId];
}

function addDelta(base: Partial<ForestMetrics>, delta: Partial<ForestMetrics>) {
  const next = { ...base };
  (Object.keys(delta) as Array<keyof ForestMetrics>).forEach((key) => {
    next[key] = (next[key] ?? 0) + (delta[key] ?? 0);
  });
  return next;
}

export function getHelperEffects(
  state: GameState,
  headline: HeadlineTemplate,
  actionId: ModerationActionId
): {
  metricsDelta: Partial<ForestMetrics>;
  rumorPotentialDelta: number;
  notes: string[];
  forceHiddenContext: boolean;
} {
  let metricsDelta: Partial<ForestMetrics> = {};
  let rumorPotentialDelta = 0;
  const notes: string[] = [];
  let forceHiddenContext = false;
  const helpers = new Set(state.selectedHelperIds);

  if (helpers.has("owl_librarian") && ["fact_check", "flag_suspicious", "delay_publish"].includes(actionId)) {
    rumorPotentialDelta -= 22;
    metricsDelta = addDelta(metricsDelta, { platformCredibility: 3, gossip: -3, trust: 1 });
    notes.push("猫头鹰把来源钉在公告边。");
  }
  if (helpers.has("panda_trainee")) {
    metricsDelta = addDelta(metricsDelta, { panic: -3, solidarity: 1 });
    notes.push("熊猫让围观声小了一点。");
  }
  if (helpers.has("mole_technician") && ["fact_check", "flag_suspicious", "delay_publish"].includes(actionId)) {
    forceHiddenContext = true;
    rumorPotentialDelta -= 10;
    metricsDelta = addDelta(metricsDelta, { platformCredibility: 2 });
    notes.push("鼹鼠从地下找到了半条线索。");
  }
  if (helpers.has("badger_inspector") && ["close_comments", "suppress", "flag_suspicious", "delay_publish"].includes(actionId)) {
    metricsDelta = addDelta(metricsDelta, { polarization: -4, panic: -2, trust: 1 });
    notes.push("獾把规则贴得很清楚。");
  }
  if (helpers.has("crow_critic") && ["promote", "let_spread", "request_response"].includes(actionId)) {
    rumorPotentialDelta += 12;
    metricsDelta = addDelta(metricsDelta, { attentionHeat: 6, gossip: 4, polarization: 1 });
    notes.push("乌鸦让话题更响亮。");
  }
  if (helpers.has("rabbit_mom") && (actionId === "protect_animal" || headline.category === "group_panic")) {
    metricsDelta = addDelta(metricsDelta, { panic: -4, solidarity: 3, trust: 1 });
    notes.push("兔妈妈先把小动物护到身后。");
  }
  if (helpers.has("woodpecker_patient") && ["infrastructure_issue", "technology_anxiety"].includes(headline.category)) {
    metricsDelta = addDelta(metricsDelta, { solidarity: 4, platformCredibility: 2, panic: -2 });
    notes.push("啄木鸟把争吵变成修理清单。");
  }
  if (helpers.has("turtle_elder")) {
    metricsDelta = addDelta(metricsDelta, { panic: -1, polarization: -1 });
    notes.push("乌龟提醒大家等一句完整话。");
  }
  if (helpers.has("fox_parent") && ["promote", "request_response", "let_spread"].includes(actionId)) {
    metricsDelta = addDelta(metricsDelta, { attentionHeat: 4, polarization: 2 });
    rumorPotentialDelta += 5;
    notes.push("狐狸把话题包装得更会流动。");
  }
  if (helpers.has("raven_apprentice")) {
    if (helpers.has("owl_librarian")) {
      metricsDelta = addDelta(metricsDelta, { gossip: -2, trust: 1 });
      rumorPotentialDelta -= 8;
      notes.push("渡鸦学徒学着先看来源。");
    } else {
      metricsDelta = addDelta(metricsDelta, { gossip: 2, attentionHeat: 2 });
      rumorPotentialDelta += 4;
      notes.push("渡鸦学徒很想跟着转发。");
    }
  }
  if (helpers.has("goat_gardener") && headline.category === "resource_distribution" && actionId === "fact_check") {
    forceHiddenContext = true;
    metricsDelta = addDelta(metricsDelta, { platformCredibility: 2, panic: -3 });
    notes.push("山羊拿出仓库账本。");
  }
  if (helpers.has("hedgehog_complainant") && ["protect_animal", "close_comments"].includes(actionId)) {
    metricsDelta = addDelta(metricsDelta, { trust: 2, polarization: -2 });
    notes.push("刺猬提醒大家保留边界。");
  }
  if (helpers.has("deer_student") && ["community_fairness", "group_panic"].includes(headline.category)) {
    metricsDelta = addDelta(metricsDelta, { solidarity: 3 });
    notes.push("小鹿把话说得软了一点。");
  }
  if (helpers.has("raccoon_shopkeeper") && headline.category === "consumption_trend") {
    metricsDelta = addDelta(metricsDelta, { panic: -2, attentionHeat: 2 });
    notes.push("狸猫把抢购梗做成了小游戏。");
  }
  if (helpers.has("frog_patient") && headline.category === "infrastructure_issue") {
    metricsDelta = addDelta(metricsDelta, { solidarity: 2, panic: -2 });
    notes.push("青蛙画出了池边绕行图。");
  }
  if (helpers.has("bat_patient") && ["group_panic", "platform_governance"].includes(headline.category)) {
    forceHiddenContext = true;
    rumorPotentialDelta -= 6;
    notes.push("蝙蝠补了一句夜里见闻。");
  }
  if (helpers.has("bear_cub") && actionId === "request_response") {
    metricsDelta = addDelta(metricsDelta, { trust: 2, solidarity: 2 });
    notes.push("小熊问出了大家都想问的话。");
  }
  if (helpers.has("field_mouse") && headline.category === "resource_distribution") {
    metricsDelta = addDelta(metricsDelta, { panic: -1 });
    notes.push("田鼠提前说出了小个子动物的担心。");
  }
  if (helpers.has("rabbit_child") && actionId === "protect_animal") {
    metricsDelta = addDelta(metricsDelta, { trust: 2, solidarity: 1 });
    notes.push("小兔把谢谢贴在公告栏角落。");
  }

  return {
    metricsDelta,
    rumorPotentialDelta,
    notes: notes.slice(0, 4),
    forceHiddenContext
  };
}

export function recordActionStats(
  state: GameState,
  actionId: ModerationActionId,
  headline: HeadlineTemplate,
  rumor: string | undefined,
  verifiedContext: string | undefined,
  reactions: AnimalReaction[],
  relationshipEvents: RelationshipEvent[]
) {
  const stats = { ...state.dailyStats };
  stats.actionsUsed += 1;
  if (rumor) stats.rumorMutations += 1;
  if (actionId === "fact_check" && verifiedContext) stats.successfulFactChecks += 1;
  if (actionId === "close_comments") {
    stats.closeCommentsUsed += 1;
    stats.commentsClosedToday = true;
  }
  const protectedIds = new Set(stats.protectedAnimals);
  reactions.forEach((reaction) => {
    if (reaction.stance === "protect" && reaction.targetAnimalId && vulnerableAnimalIds.includes(reaction.targetAnimalId)) {
      protectedIds.add(reaction.targetAnimalId);
    }
  });
  if (actionId === "protect_animal") {
    headline.affectedAnimalIds.filter((id) => vulnerableAnimalIds.includes(id)).forEach((id) => protectedIds.add(id));
  }
  stats.protectedAnimals = [...protectedIds];
  relationshipEvents.forEach((event) => {
    if (event.delta > 0) stats.relationshipRepair += 1;
    if (event.delta < 0) stats.relationshipDamage += 1;
  });
  if (headline.rumorPotential >= 70 && !rumor && ["fact_check", "flag_suspicious", "delay_publish"].includes(actionId)) {
    stats.highRumorResolved += 1;
  }
  return stats;
}

export function evaluateObjective(state: GameState): DailyObjective | undefined {
  if (!state.dailyObjective) return undefined;
  const objective = { ...state.dailyObjective };
  const start = state.dailyStartMetrics;
  const metrics = state.metrics;
  const stats = state.dailyStats;

  const checks: Record<DailyObjectiveId, { done: boolean; failed: boolean; progress: string }> = {
    panic_below_60: {
      done: metrics.panic < 60,
      failed: metrics.panic >= 60,
      progress: `恐慌 ${metrics.panic}/60`
    },
    credibility_above_50: {
      done: metrics.platformCredibility > 50,
      failed: metrics.platformCredibility <= 50,
      progress: `公信力 ${metrics.platformCredibility}/50`
    },
    resolve_high_rumor: {
      done: stats.highRumorResolved >= 1,
      failed: stats.actionsUsed >= 5 && stats.highRumorResolved < 1,
      progress: `高危传闻已拆 ${stats.highRumorResolved}/1`
    },
    protect_vulnerable: {
      done: stats.protectedAnimals.length >= 1,
      failed: stats.actionsUsed >= 5 && stats.protectedAnimals.length < 1,
      progress: `已保护 ${stats.protectedAnimals.length}/1`
    },
    prevent_mutation: {
      done: stats.rumorMutations === 0,
      failed: stats.rumorMutations > 0,
      progress: `传闻变形 ${stats.rumorMutations}/0`
    },
    use_fact_check: {
      done: stats.successfulFactChecks >= 1,
      failed: stats.actionsUsed >= 5 && stats.successfulFactChecks < 1,
      progress: `事实核查 ${stats.successfulFactChecks}/1`
    },
    no_close_comments: {
      done: !stats.commentsClosedToday,
      failed: stats.commentsClosedToday,
      progress: stats.commentsClosedToday ? "今天已经关评" : "还没有关评"
    },
    increase_solidarity: {
      done: metrics.solidarity > start.solidarity,
      failed: stats.actionsUsed >= 5 && metrics.solidarity <= start.solidarity,
      progress: `团结 ${start.solidarity} → ${metrics.solidarity}`
    }
  };

  const check = checks[objective.id];
  objective.completed = check.done;
  objective.failed = check.failed;
  objective.progressText = check.progress;
  return objective;
}

export function updateCrisisState(state: GameState) {
  const low = state.metrics.platformCredibility < 30 || state.metrics.trust < 30 || state.metrics.solidarity < 25;
  const recovered = state.metrics.platformCredibility > 45 && state.metrics.trust > 45 && state.metrics.solidarity > 40;
  if (low) return true;
  if (state.crisis && !recovered) return true;
  return false;
}

export function calculateDayRating(state: GameState) {
  if (state.dailyStats.actionsUsed === 0 || state.handledHeadlineIds.length === 0) return "D";
  const objective = evaluateObjective(state);
  let score = 62;
  if (objective?.completed) score += 14;
  if (objective?.failed) score -= 15;
  score += Math.max(0, state.metrics.trust - 55) * 0.22;
  score += Math.max(0, state.metrics.solidarity - 50) * 0.24;
  score += Math.max(0, state.metrics.platformCredibility - 55) * 0.28;
  score -= Math.max(0, state.metrics.panic - 35) * 0.28;
  score -= Math.max(0, state.metrics.gossip - 55) * 0.16;
  score -= Math.max(0, state.metrics.polarization - 40) * 0.22;
  score -= state.dailyStats.rumorMutations * 8;
  score += state.dailyStats.protectedAnimals.length * 4;
  score += state.dailyStats.successfulFactChecks * 4;
  score += state.dailyStats.relationshipRepair * 2;
  score -= state.dailyStats.relationshipDamage * 1.5;
  if (state.crisis) score -= 18;

  if (score < 30 || state.metrics.platformCredibility < 20 || state.metrics.trust < 20) return "Chaos";
  if (score >= 92) return "S";
  if (score >= 80) return "A";
  if (score >= 66) return "B";
  if (score >= 52) return "C";
  if (score >= 38) return "D";
  return "Chaos";
}

export function calculateRewards(state: GameState): DayReward[] {
  const rating = calculateDayRating(state);
  const rewards: DayReward[] = [];
  const starByRating = { S: 4, A: 3, B: 2, C: 1, D: 0, Chaos: 0 }[rating];
  if (starByRating > 0) {
    rewards.push({
      type: "trust_star",
      label: `信任星 x${starByRating}`,
      description: "森林愿意再给公告栏一点耐心。",
      amount: starByRating
    });
  }
  if (["S", "A", "B"].includes(rating)) {
    rewards.push({
      type: "shiba_badge",
      label: "柴犬徽章",
      description: "今日管理没有把森林带进大混乱。",
      amount: 1
    });
  }
  if (state.dailyStats.successfulFactChecks >= 1) {
    rewards.push({
      type: "memory_fragment",
      label: "事实碎片",
      description: "猫头鹰把今天的核查方法夹进档案。",
      amount: 1
    });
  }
  if (state.dailyStats.protectedAnimals.length > 0) {
    rewards.push({
      type: "decoration",
      label: "小盾牌贴纸",
      description: "贴在公告栏角落，提醒大家别围攻。",
      amount: 1
    });
  }
  return rewards;
}

export function findNewAchievements(state: GameState): Achievement[] {
  const unlocked = new Set(state.achievements.filter((item) => item.unlocked).map((item) => item.id));
  const animals = Object.values(state.animals);
  const crow = state.animals.crow_critic;
  const fox = state.animals.fox_parent;
  const mostInfluential = [...animals].sort((a, b) => b.influence - a.influence)[0];
  const checks: Record<string, boolean> = {
    calm_day: state.metrics.panic < 30,
    light_of_facts:
      state.dailyStats.successfulFactChecks >= 3 ||
      state.memoryFragments.length + (state.dailyStats.successfulFactChecks >= 1 ? 1 : 0) >= 3,
    small_guardian: state.dailyStats.protectedAnimals.some((id) => ["rabbit_child", "field_mouse", "deer_student"].includes(id)),
    trend_explosion: state.dailyStats.rumorMutations >= 3,
    crow_festival: mostInfluential?.id === "crow_critic",
    fox_rises: !!fox && fox.influence >= 84,
    forest_mediator: state.dailyStats.relationshipRepair >= 3,
    board_of_trust: state.metrics.platformCredibility >= 90
  };
  if (crow && state.dailyStats.rumorMutations > 0) {
    crow.influence = clamp(crow.influence + state.dailyStats.rumorMutations);
  }

  return achievementTemplates
    .filter((template) => !unlocked.has(template.id) && checks[template.id])
    .map((template) => ({ ...template, unlocked: true, dayUnlocked: state.dayNumber }));
}

export function applyRewardsAndAchievements(state: GameState) {
  const rewards = calculateRewards(state);
  const newAchievements = findNewAchievements(state);
  const trustStars = state.trustStars + rewards.filter((reward) => reward.type === "trust_star").reduce((sum, reward) => sum + (reward.amount ?? 0), 0);
  const shibaBadges = state.shibaBadges + rewards.filter((reward) => reward.type === "shiba_badge").reduce((sum, reward) => sum + (reward.amount ?? 0), 0);
  const decorations = [
    ...state.decorations,
    ...rewards.filter((reward) => reward.type === "decoration").map((reward) => reward.label)
  ].slice(-8);
  const memoryFragments = [
    ...state.memoryFragments,
    ...rewards.filter((reward) => reward.type === "memory_fragment").map((reward) => `${state.dayNumber}日：${reward.label}`)
  ].slice(-12);
  const achievements = [
    ...state.achievements.map((achievement) => newAchievements.find((item) => item.id === achievement.id) ?? achievement),
    ...newAchievements.filter((item) => !state.achievements.some((achievement) => achievement.id === item.id))
  ];

  return {
    state: {
      ...state,
      trustStars,
      shibaBadges,
      decorations,
      memoryFragments,
      achievements
    },
    rewards,
    newAchievements
  };
}

function consequenceHeadline(entry: TopicHistoryEntry, dayNumber: number): HeadlineTemplate {
  const baseId = `follow-${dayNumber}-${entry.headlineId}`;
  const common = {
    id: baseId,
    emotionalTone: "anxious" as const,
    rumorPotential: Math.min(95, 70 + (entry.rumor ? 14 : 0)),
    panicPotential: Math.min(95, 58 + (entry.rumor ? 18 : 0)),
    cooperationPotential: 48,
    tags: ["后续影响", "动态后果", "森林热搜"]
  };

  if (entry.category === "resource_distribution") {
    return {
      ...common,
      category: "resource_distribution",
      realLikeHeadline: "A previous resource debate creates a follow-up accusation",
      forestHeadline: "松鼠被怀疑偷偷囤了三袋浆果",
      affectedAnimalIds: ["squirrel_courier", "field_mouse", "goat_gardener", "crow_critic", "owl_librarian"],
      conflictType: "resource"
    };
  }
  if (entry.category === "platform_governance") {
    return {
      ...common,
      category: "platform_governance",
      realLikeHeadline: "Platform rule debate continues after users lose trust",
      forestHeadline: "乌鸦说公告栏把不爱听的话藏了起来",
      affectedAnimalIds: ["crow_critic", "raven_apprentice", "badger_inspector", "owl_librarian", "fox_parent"],
      conflictType: "visibility"
    };
  }
  if (entry.category === "infrastructure_issue") {
    return {
      ...common,
      category: "infrastructure_issue",
      realLikeHeadline: "Infrastructure delay creates a second community dispute",
      forestHeadline: "木桥迟迟没修好，青蛙开始组织绕路队",
      affectedAnimalIds: ["frog_patient", "woodpecker_patient", "goat_gardener", "badger_inspector", "field_mouse"],
      conflictType: "access"
    };
  }
  if (entry.category === "technology_anxiety") {
    return {
      ...common,
      category: "technology_anxiety",
      realLikeHeadline: "Automation concerns continue into a workplace debate",
      forestHeadline: "啄木鸟听说自动机器要接管修枝工作",
      affectedAnimalIds: ["woodpecker_patient", "owl_librarian", "mole_technician", "panda_trainee", "fox_parent"],
      conflictType: "labor"
    };
  }
  if (entry.category === "community_fairness") {
    return {
      ...common,
      category: "community_fairness",
      realLikeHeadline: "Fairness dispute creates a new organizing effort",
      forestHeadline: "田鼠组织小动物要求公开救助篮记录",
      affectedAnimalIds: ["field_mouse", "rabbit_mom", "rabbit_child", "badger_inspector", "panda_trainee"],
      conflictType: "fairness"
    };
  }
  return {
    ...common,
    category: "group_panic",
    realLikeHeadline: "A previous rumor becomes a new social panic",
    forestHeadline: "昨天的传闻换了说法，又在森林角落冒出来",
    affectedAnimalIds: ["crow_critic", "raven_apprentice", "rabbit_child", "bat_patient", "owl_librarian"],
    conflictType: "safety"
  };
}

export function createConsequenceSeeds(state: GameState): ConsequenceSeed[] {
  const existingIds = new Set(state.consequenceQueue.map((seed) => seed.sourceHeadlineId));
  const seeds = state.topicHistory
    .filter((entry) => {
      if (existingIds.has(entry.headlineId)) return false;
      const badAction = ["promote", "let_spread", "request_response"].includes(entry.actionId);
      return !!entry.rumor || (badAction && entry.heatScore > 70) || (state.metrics.panic > 65 && entry.heatScore > 60);
    })
    .slice(0, 2)
    .map((entry) => ({
      id: `seed-${state.dayNumber}-${entry.headlineId}`,
      sourceHeadlineId: entry.headlineId,
      createdDay: state.dayNumber,
      trigger: entry.rumor ? `传闻变形：${entry.rumor}` : `热度没有被降下来：${entry.forestHeadline}`,
      severity: Math.min(100, entry.heatScore + (entry.rumor ? 15 : 0)),
      followUpHeadline: consequenceHeadline(entry, state.dayNumber + 1)
    }));

  if (state.selectedHelperIds.includes("snail_patient")) {
    return seeds.map((seed) => ({ ...seed, severity: Math.max(20, seed.severity - 10) }));
  }
  return seeds;
}

export function endOfDayStabilityDelta(state: GameState): Partial<ForestMetrics> {
  let delta: Partial<ForestMetrics> = {};
  if (state.selectedHelperIds.includes("turtle_elder")) {
    delta = addDelta(delta, { panic: -5, polarization: -4, trust: 1 });
  }
  if (state.selectedHelperIds.includes("snail_patient")) {
    delta = addDelta(delta, { gossip: -3, panic: -2 });
  }
  if (state.crisis) {
    delta = addDelta(delta, { trust: -2, platformCredibility: -2, attentionHeat: 3 });
  }
  return delta;
}
