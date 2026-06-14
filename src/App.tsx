import { useEffect, useMemo, useRef, useState } from "react";
import { DaySummary } from "./components/DaySummary";
import { ForestScene } from "./components/ForestScene";
import { HeadlinePanel } from "./components/HeadlinePanel";
import { HelperTeamSelect } from "./components/HelperTeamSelect";
import { MetricsBar } from "./components/MetricsBar";
import { ModerationActions } from "./components/ModerationActions";
import { AgentInspector } from "./components/AgentInspector";
import { requestAgentDiscussion } from "./ai/agentDialogueAdapter";
import { createDiscussionClusters } from "./simulation/discussionEngine";
import {
  applyModerationAction,
  createGameStateForDay,
  finishDay,
  getDayPhase,
  loadGameState,
  previewHeadlineReactions,
  resetGameState,
  saveGameState,
  selectHelperTeam
} from "./simulation/agentEngine";
import { getHeadlinesForState } from "./simulation/newsAdapter";
import { requestTrendingAiText } from "./simulation/llmAdapter";
import { availableHotTopicDates, dateForDayNumber, dayNumberForDate, shortDateLabel } from "./data/dailyHotTopics";
import type {
  AgentDiscussionResult,
  DailyHeadline,
  DaySummary as DaySummaryType,
  ForestMetrics,
  GameState,
  ModerationActionId,
  SimulationResult,
  Stance,
  TopicCategory
} from "./types";

type Screen = "start" | "tutorial" | "setup" | "play" | "summary";

const DAILY_HEADLINE_COUNT = 5;
const DAILY_HEADLINE_POOL_COUNT = 30;
const JUNE_2026_DAYS = Array.from({ length: 30 }, (_, index) => `2026-06-${String(index + 1).padStart(2, "0")}`);
const NEWS_REFRESH_HOUR_BEIJING = 15;
const NEWS_REFRESH_STORAGE_KEY = "forest-trending-beijing-news-refresh-v1";

const tutorialCards = [
  {
    title: "欢迎来到森林热搜",
    body:
      "这里不是普通新闻游戏。每条新闻都会被改写成森林里的公共事件。动物们会根据自己的性格、记忆和关系，产生不同理解。乌鸦可能放大消息，猫头鹰会要求证据，松鼠可能紧张，狐狸可能利用争议，熊猫会试着安抚大家。"
  },
  {
    title: "公告栏是什么？",
    body:
      "左边是今天进入森林的 5 条热搜。当你点击一条热搜，它会被贴到森林公告栏上。公告栏显示的是官方版本，但动物们看到之后，不一定会照原样理解。"
  },
  {
    title: "动物为什么会聚在一起？",
    body:
      "当几个动物走到一起，头上出现「...」时，说明它们正在讨论。点击「...」可以看到它们说了什么。这些讨论可能会让新闻变清楚，也可能让新闻变形。"
  },
  {
    title: "值班小队是什么？",
    body:
      "每天开始前，你会选择 3 位小动物组成值班小队。它们不是装饰，而是你的舆论处理搭档。猫头鹰能查证，熊猫能安抚，乌鸦能提高热度但也可能让传闻变形。"
  },
  {
    title: "你可以做什么？",
    body:
      "底部是你的管理行动。选择一条公告后，你可以连续采取多种操作，观察舆论如何变化。行动会消耗行动点，不是每个选择都有完美结果。比如先标记可疑，再事实核查，最后要求回应。你的目标不是获得唯一正确答案，而是管理信任、恐慌、团结、八卦、撕裂、公信力和热度。"
  }
];

function normalizeHeadlineKey(input: string) {
  return input
    .replace(/[，。！？、：:；;\s"'“”‘’《》]/g, "")
    .replace(/…/g, "")
    .toLowerCase();
}

function seededShuffleScore(input: string, salt: number) {
  let hash = salt || 1;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 2147483647;
  }
  return hash / 2147483647;
}

const headlineCategoryPriority: TopicCategory[] = [
  "community_fairness",
  "infrastructure_issue",
  "resource_distribution",
  "technology_anxiety",
  "consumption_trend",
  "platform_governance",
  "group_panic",
  "celebrity_controversy"
];

function categoryPriority(category: TopicCategory) {
  const index = headlineCategoryPriority.indexOf(category);
  return index === -1 ? headlineCategoryPriority.length : index;
}

function civicSelectionWeight(headline: DailyHeadline) {
  const text = `${headline.realLikeHeadline} ${headline.forestHeadline} ${headline.sourceNews?.originalTitle ?? ""} ${headline.sourceNews?.category ?? ""}`;
  let score = 0;
  if (/升学|中考|高中|学习|教育|学校|岗位|递补|就业|维权|公共服务|电网|地铁|通勤|交通|贷款|财产|健康|医生|年龄|智齿|耳机/.test(text)) score += 80;
  if (/社区|公平|规则|生活|消费|家庭|传统|手艺|陪伴|工具|边界/.test(text)) score += 30;
  if (/娱乐|明星|综艺|电影|电视剧|新歌|专辑|演出|广场演出|作品/.test(text)) score -= 70;
  if (/赛事|世界杯|比赛|首球|八强|冠军|开幕/.test(text)) score -= 45;
  return score;
}

function rankHeadlinesWithBoosts(headlines: DailyHeadline[], boosts: Record<string, number>, count = DAILY_HEADLINE_COUNT, salt = 1) {
  const seen = new Set<string>();
  const unique = headlines
    .map((headline) => ({
      ...headline,
      heatScore: Math.min(
        99,
        Math.max(
          45,
          headline.heatScore +
            (boosts[headline.id] ?? 0) +
            (civicSelectionWeight(headline) >= 80 ? 4 : 0) -
            (headline.category === "celebrity_controversy" ? 12 : 0)
        )
      ),
      selectionScore: civicSelectionWeight(headline) + (boosts[headline.id] ?? 0) * 12 + seededShuffleScore(`${headline.id}-${headline.forestHeadline}`, salt) * 100
    }))
    .sort((a, b) => b.selectionScore - a.selectionScore)
    .filter((headline) => {
      const titleKey = normalizeHeadlineKey(headline.forestHeadline);
      const sourceKey = normalizeHeadlineKey(headline.sourceNews?.originalTitle ?? headline.realLikeHeadline);
      if (seen.has(titleKey) || seen.has(sourceKey)) return false;
      seen.add(titleKey);
      seen.add(sourceKey);
      return true;
    })
    .sort((a, b) => categoryPriority(a.category) - categoryPriority(b.category) || b.selectionScore - a.selectionScore);

  const picked: typeof unique = [];
  const usedCategories = new Set<TopicCategory>();

  headlineCategoryPriority.forEach((category) => {
    if (picked.length >= count) return;
    const next = unique.find((headline) => headline.category === category && !usedCategories.has(headline.category) && !picked.some((item) => item.id === headline.id));
    if (!next) return;
    picked.push(next);
    usedCategories.add(category);
  });

  unique.forEach((headline) => {
    if (picked.length >= count || picked.some((item) => item.id === headline.id)) return;
    if (headline.category === "celebrity_controversy" && picked.some((item) => item.category === "celebrity_controversy")) return;
    picked.push(headline);
  });

  return picked
    .slice(0, count)
    .sort((a, b) => b.heatScore - a.heatScore)
    .map((headline, index) => ({ ...headline, rank: index + 1 }));
}

function chooseAnimalDrivenHeadline(headlines: DailyHeadline[], animals: GameState["animals"], tick: number) {
  const animalList = Object.values(animals);
  const scored = headlines
    .flatMap((headline) =>
      animalList.map((animal) => {
        let score = headline.affectedAnimalIds.includes(animal.id) ? 32 : 0;
        if (animal.preferredTopics.includes(headline.category)) score += 38;
        if (animal.avoidedTopics.includes(headline.category)) score -= 18;
        score += animal.gossipTendency * 0.18;
        score += animal.anxiety * (headline.panicPotential / 100) * 0.18;
        score += animal.influence * (headline.rumorPotential / 100) * 0.14;
        return { headline, animal, score };
      })
    )
    .filter((item) => item.score > 34)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return undefined;
  return scored[tick % Math.min(scored.length, 8)];
}

function getBeijingDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour")
  };
}

function formatDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function previousDateKey(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 1);
  return formatDateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function latestAvailableDateOnOrBefore(dateKey: string) {
  const available = availableHotTopicDates.filter((date) => date <= dateKey);
  return available[available.length - 1] ?? availableHotTopicDates[availableHotTopicDates.length - 1] ?? "2026-06-14";
}

function getBeijingRefreshTarget(now = new Date()) {
  const { year, month, day, hour } = getBeijingDateParts(now);
  const effectiveDate = hour >= NEWS_REFRESH_HOUR_BEIJING ? formatDateKey(year, month, day) : previousDateKey(year, month, day);
  const availableDate = latestAvailableDateOnOrBefore(effectiveDate);
  return {
    date: availableDate,
    slot: `${availableDate}@${NEWS_REFRESH_HOUR_BEIJING}:00+08`
  };
}

function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [screen, setScreen] = useState<Screen>("start");
  const [selectedHelpers, setSelectedHelpers] = useState<string[]>([]);
  const [activeHeadline, setActiveHeadline] = useState<DailyHeadline | undefined>();
  const [preview, setPreview] = useState<SimulationResult | undefined>();
  const [lastResult, setLastResult] = useState<SimulationResult | undefined>();
  const [summary, setSummary] = useState<DaySummaryType | undefined>();
  const [aiNote, setAiNote] = useState("");
  const [summaryAiNote, setSummaryAiNote] = useState("");
  const [shibaMood, setShibaMood] = useState<"idle" | "stamp" | "worried">("idle");
  const [selectedAnimalId, setSelectedAnimalId] = useState<string | undefined>();
  const [helperTriggeredIds, setHelperTriggeredIds] = useState<string[]>([]);
  const [apFlash, setApFlash] = useState("");
  const [changedMetricKeys, setChangedMetricKeys] = useState<Array<keyof ForestMetrics>>([]);
  const [agentAiStatus, setAgentAiStatus] = useState<"idle" | "loading" | "llm">("idle");
  const [agentAiModel, setAgentAiModel] = useState("");
  const [preloadedResults, setPreloadedResults] = useState<Record<string, SimulationResult>>({});
  const [tutorialIndex, setTutorialIndex] = useState(0);
  const [headlineHeatBoosts, setHeadlineHeatBoosts] = useState<Record<string, number>>({});
  const [headlineSessionSeed, setHeadlineSessionSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [autoBuzzNote, setAutoBuzzNote] = useState("");
  const [boardCycleTick, setBoardCycleTick] = useState(0);
  const discussionRequestId = useRef(0);
  const manualFocusUntil = useRef(0);
  const preloadedIds = useRef<Set<string>>(new Set());
  const discussionRetryTimers = useRef<number[]>([]);

  const baseHeadlines = useMemo(() => getHeadlinesForState(state, DAILY_HEADLINE_POOL_COUNT), [state]);
  const headlines = useMemo(
    () => rankHeadlinesWithBoosts(baseHeadlines, headlineHeatBoosts, DAILY_HEADLINE_COUNT, headlineSessionSeed),
    [baseHeadlines, headlineHeatBoosts, headlineSessionSeed]
  );
  const latestRumorsByHeadline = useMemo(() => {
    const map: Record<string, string> = {};
    state.topicHistory.forEach((entry) => {
      if (map[entry.headlineId]) return;
      const clusterRumor = entry.discussionClusters?.find((cluster) => cluster.rumorMutation)?.rumorMutation?.newRumor;
      const rumor = entry.rumor ?? clusterRumor;
      if (rumor) map[entry.headlineId] = rumor;
    });
    return map;
  }, [state.topicHistory]);
  const phase = getDayPhase(state.handledHeadlineIds.length);
  const handled = activeHeadline ? state.handledHeadlineIds.includes(activeHeadline.id) : false;
  const selectedDate = dateForDayNumber(state.dayNumber);

  useEffect(() => {
    saveGameState(state);
  }, [state]);

  useEffect(() => {
    const applyRefreshIfNeeded = () => {
      const target = getBeijingRefreshTarget();
      const lastSlot = localStorage.getItem(NEWS_REFRESH_STORAGE_KEY);
      if (lastSlot === target.slot) return;

      localStorage.setItem(NEWS_REFRESH_STORAGE_KEY, target.slot);
      if (selectedDate === target.date) {
        setHeadlineSessionSeed(Math.floor(Math.random() * 1_000_000_000));
        return;
      }

      setState(createGameStateForDay(dayNumberForDate(target.date)));
      resetRoundUi();
      setScreen("start");
    };

    applyRefreshIfNeeded();
    const timer = window.setInterval(applyRefreshIfNeeded, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [selectedDate]);

  useEffect(() => {
    return () => clearDiscussionRetryTimers();
  }, []);

  useEffect(() => {
    if (!activeHeadline) return;
    const updated = headlines.find((headline) => headline.id === activeHeadline.id);
    if (updated && (updated.heatScore !== activeHeadline.heatScore || updated.rank !== activeHeadline.rank)) {
      setActiveHeadline(updated);
    }
  }, [activeHeadline, headlines]);

  function startToday() {
    setTutorialIndex(0);
    setScreen("tutorial");
  }

  function finishTutorial() {
    localStorage.setItem("forest-trending-onboarding-seen", "yes");
    setSelectedHelpers(state.selectedHelperIds.length === 3 ? state.selectedHelperIds : []);
    setScreen("setup");
  }

  function resetRoundUi() {
    clearDiscussionRetryTimers();
    discussionRequestId.current += 1;
    setSummary(undefined);
    setActiveHeadline(undefined);
    setLastResult(undefined);
    setPreview(undefined);
    setAiNote("");
    setSummaryAiNote("");
    setSelectedHelpers([]);
    setHeadlineHeatBoosts({});
    setHeadlineSessionSeed(Math.floor(Math.random() * 1_000_000_000));
    setAutoBuzzNote("");
    setSelectedAnimalId(undefined);
    setHelperTriggeredIds([]);
    setChangedMetricKeys([]);
    setPreloadedResults({});
    preloadedIds.current.clear();
    setAgentAiStatus("idle");
    setAgentAiModel("");
  }

  function clearDiscussionRetryTimers() {
    discussionRetryTimers.current.forEach((timer) => window.clearTimeout(timer));
    discussionRetryTimers.current = [];
  }

  function selectCalendarDate(date: string) {
    const next = createGameStateForDay(dayNumberForDate(date));
    setState(next);
    resetRoundUi();
  }

  function behaviorForStance(stance: Stance) {
    if (stance === "fact_check" || stance === "doubt") return "fact_checking" as const;
    if (stance === "amplify" || stance === "exploit" || stance === "misunderstand") return "whispering" as const;
    if (stance === "panic") return "avoiding_crowd" as const;
    if (stance === "protect") return "protecting" as const;
    if (stance === "calm") return "discussing" as const;
    return "observing" as const;
  }

  function iconForStance(stance: Stance) {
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

  function mergeDiscussionIntoResult(result: SimulationResult, discussion: AgentDiscussionResult): SimulationResult {
    const reactions = discussion.comments.map((comment) => ({
      animalId: comment.animalId,
      stance: comment.stance,
      bubbleText: comment.text,
      icon: iconForStance(comment.stance),
      moodDelta: 0,
      trustDelta: 0
    }));
    const clusters = createDiscussionClusters(discussion, result.event);
    const clusterRumors = clusters.map((cluster) => cluster.rumorMutation?.newRumor).filter(Boolean);
    return {
      ...result,
      reactions,
      rumor: clusterRumors[0] ?? discussion.rumorMutation?.newRumor ?? result.rumor,
      discussion,
      discussionClusters: clusters,
      publicInterpretation: clusterRumors.length
        ? `出现 ${clusterRumors.length} 个不同版本：${clusterRumors.slice(0, 2).join(" / ")}`
        : discussion.publicSummary,
      boardStatus: clusterRumors.length || discussion.rumorMutation ? "出现误读" : result.boardStatus ?? "正在讨论",
      metricExplanations: [discussion.educationalInsight, ...(result.metricExplanations ?? [])].slice(0, 5)
    };
  }

  function stripLocalDiscussion(result: SimulationResult, statusText: string): SimulationResult {
    return {
      ...result,
      reactions: [],
      rumor: undefined,
      discussion: undefined,
      discussionClusters: [],
      publicInterpretation: statusText,
      boardStatus: "正在讨论",
      groupBehavior: "公告栏前有几只动物停下来，小声交换刚看到的内容。",
      metricExplanations: ["同一条公告会被不同动物读出不同重点。"]
    };
  }

  function topicContextText(headline: DailyHeadline) {
    return `${headline.forestHeadline} ${headline.officialSummary ?? ""} ${headline.sourceNews?.originalTitle ?? ""} ${headline.tags.join(" ")}`;
  }

  function pendingTopicPrediction(headline: DailyHeadline, actionId?: ModerationActionId) {
    const context = topicContextText(headline);
    const actionLead: Partial<Record<ModerationActionId, string>> = {
      promote: "推高热度后，",
      suppress: "降温之后，",
      flag_suspicious: "贴上可疑标记后，",
      fact_check: "开始查证后，",
      request_response: "等待回应时，",
      close_comments: "评论安静下来后，",
      protect_animal: "先保护当事动物后，",
      recommend_relevant: "交给相关动物后，",
      delay_publish: "延迟发布时，",
      let_spread: "放任讨论时，"
    };
    const prefix = actionId ? actionLead[actionId] ?? "" : "";

    if (/年龄|虚岁|就医|医生|医|看病|沟通/.test(context)) {
      return `${prefix}公告栏边：大家开始分不清这是个别沟通，还是普遍现象。`;
    }
    if (/智齿|拔牙|牙|费用|账单/.test(context)) {
      return `${prefix}公告栏边：个人看牙经历和普遍收费问题被放在一起议论。`;
    }
    if (/耳机|听力|健康提醒/.test(context)) {
      return `${prefix}公告栏边：生活提醒被越说越像一条健康警告。`;
    }
    if (/机器人|新工具|自动|智能|工坊|机器/.test(context)) {
      return `${prefix}公告栏边：新工具的用途、边界和影响被说成了好几个版本。`;
    }
    if (/活动|报名|名额|名单|规则|舞台|演出|公示/.test(context)) {
      return `${prefix}公告栏边：大家开始问规则够不够公开，小动物会不会被排在后面。`;
    }
    if (/维修|电网|桥|路|公共服务|通勤|设施/.test(context)) {
      return `${prefix}公告栏边：临时调整会不会影响日常生活，已经有人在问了。`;
    }
    if (/价格|消费|物价|购物|套餐|票价|补贴/.test(context)) {
      return `${prefix}公告栏边：消费变化被说成资源不够，或者规则没讲清。`;
    }
    return `${prefix}公告栏边：同一句消息已经被听出了几个重点。`;
  }

  function predictedActionRumor(headline: DailyHeadline, actionId: ModerationActionId) {
    const context = topicContextText(headline);
    const suspense =
      actionId === "promote" || actionId === "let_spread" || actionId === "close_comments" || actionId === "suppress" || actionId === "protect_animal";
    if (!suspense) return undefined;
    if (/年龄|虚岁|就医|医生|医|看病|沟通/.test(context)) return "一次吐槽被说成所有医生都这样。";
    if (/智齿|拔牙|牙|费用|账单/.test(context)) return "个人看牙经历被传成普遍收费问题。";
    if (/耳机|听力|健康提醒/.test(context)) return "生活提醒被说成严重健康警告。";
    if (/机器人|新工具|自动|智能|工坊|机器/.test(context)) return "试用工具被传成马上全面替换旧办法。";
    if (/活动|报名|名额|名单|规则|舞台|演出|公示/.test(context)) return "报名规则被说成只照顾熟面孔。";
    if (/维修|电网|桥|路|公共服务|通勤|设施/.test(context)) return "临时维修被传成会影响所有路线。";
    if (/价格|消费|物价|购物|套餐|票价|补贴/.test(context)) return "消费变化被说成大家都必须跟上。";
    return "公告里的空白被补成了更夸张的说法。";
  }

  function actionPendingDetails(headline: DailyHeadline, actionId: ModerationActionId) {
    const rumor = predictedActionRumor(headline, actionId);
    const details: Record<ModerationActionId, {
      boardStatus: string;
      publicInterpretation: string;
      verifiedContext?: string;
      groupBehavior: string;
      insight: string;
      firstComment: string;
      stances: Stance[];
    }> = {
      promote: {
        boardStatus: "二轮扩散",
        publicInterpretation: "第二轮：更多动物围上来，开始复述更刺激的版本。",
        groupBehavior: "公告栏前围观变多，乌鸦和渡鸦学徒把消息带到树下。",
        insight: "热度上升会让问题被看见，也会让空白被更快补全。",
        firstComment: "大家都在看了！",
        stances: ["amplify", "panic", "observe", "exploit"]
      },
      suppress: {
        boardStatus: "低声讨论",
        publicInterpretation: "第二轮：热度降下去后，角落里反而开始问是不是还有话没说。",
        groupBehavior: "公告栏前安静了一点，但旁边的小灌木丛传来低声议论。",
        insight: "降温能减少围观，但解释不足时怀疑会转到私下。",
        firstComment: "怎么突然不热了？",
        stances: ["doubt", "observe", "misunderstand", "calm"]
      },
      flag_suspicious: {
        boardStatus: "谨慎围观",
        publicInterpretation: "第二轮：公告旁贴上可疑标记，动物们开始把原文和猜测分开。",
        verifiedContext: "谨慎便签：这条消息先别急着转发，等更多来源。",
        groupBehavior: "猫头鹰翻开记录本，几只动物把声音放低。",
        insight: "提醒谨慎不会立刻解决争议，但能让扩散慢一点。",
        firstComment: "先别急着转。",
        stances: ["doubt", "fact_check", "observe", "calm"]
      },
      fact_check: {
        boardStatus: "正在查证",
        publicInterpretation: "第二轮：查证便签贴上去后，动物们开始核对来源。",
        verifiedContext: "查证便签：先核对公告原文，再判断是不是普遍情况。",
        groupBehavior: "猫头鹰和鼹鼠把话题拿到记录角，旁边动物等结果。",
        insight: "查证会慢一点，但能把已确认的信息和猜测分开。",
        firstComment: "我去核对原文。",
        stances: ["fact_check", "doubt", "observe", "calm"]
      },
      request_response: {
        boardStatus: "等待回应",
        publicInterpretation: "第二轮：相关动物被请到公告栏旁，大家等它把情况说完整。",
        verifiedContext: "回应牌：请相关动物补充背景，不要只靠转述。",
        groupBehavior: "围观圈让出一条小路，等当事动物开口。",
        insight: "回应讲清楚能降温，讲含糊也可能让争议继续长大。",
        firstComment: "让它说完整。",
        stances: ["observe", "doubt", "calm", "exploit"]
      },
      close_comments: {
        boardStatus: "转入私聊",
        publicInterpretation: "第二轮：公告栏前安静了，但几只动物转到树后小声说。",
        groupBehavior: "公开争吵停下，树后出现新的低声版本。",
        insight: "关闭评论能减少表面混乱，但私下传闻可能更难看见。",
        firstComment: "那去旁边说。",
        stances: ["misunderstand", "doubt", "panic", "observe"]
      },
      protect_animal: {
        boardStatus: "保护中",
        publicInterpretation: "第二轮：当事动物先退到安全区，围观圈被往后推。",
        verifiedContext: "保护牌：先让被围观的动物喘口气，再继续讨论。",
        groupBehavior: "兔妈妈把小动物带到公告栏外侧，熊猫站到中间挡住拥挤。",
        insight: "保护能降低压力，也可能让旁观者讨论是否偏心。",
        firstComment: "先让它喘口气。",
        stances: ["protect", "calm", "doubt", "observe"]
      },
      recommend_relevant: {
        boardStatus: "请来相关动物",
        publicInterpretation: "第二轮：更懂这件事的动物被叫来，讨论换了一个方向。",
        verifiedContext: "相关动物补充：先听懂背景，再决定要不要转发。",
        groupBehavior: "几只相关动物靠近公告栏，围观者开始等具体解释。",
        insight: "把话题交给相关动物，能让讨论从情绪转向背景。",
        firstComment: "我补一点背景。",
        stances: ["fact_check", "observe", "calm", "doubt"]
      },
      delay_publish: {
        boardStatus: "暂缓扩散",
        publicInterpretation: "第二轮：公告暂时不再扩散，动物们等更完整的说明。",
        verifiedContext: "暂缓牌：等来源更清楚后，再让更多动物看见。",
        groupBehavior: "公告栏前的动物少了一点，远处仍有人回头看。",
        insight: "延迟能避免一开始爆开，但拖太久会消耗透明感。",
        firstComment: "先等说明吧。",
        stances: ["observe", "doubt", "calm", "misunderstand"]
      },
      let_spread: {
        boardStatus: "自然发酵",
        publicInterpretation: "第二轮：没人拦着，动物们按自己的理解把消息讲给旁边的人。",
        groupBehavior: "消息从公告栏一路传到树下，几个版本同时跑起来。",
        insight: "放任传播不花行动点，但空白会被不同动物各自补上。",
        firstComment: "我听到新版本！",
        stances: ["amplify", "misunderstand", "panic", "observe"]
      }
    };
    return { ...details[actionId], rumor };
  }

  function buildPendingActionResult(result: SimulationResult, headline: DailyHeadline, actionId: ModerationActionId): SimulationResult {
    const details = actionPendingDetails(headline, actionId);
    const availableIds = [
      ...result.reactions.map((reaction) => reaction.animalId),
      ...headline.affectedAnimalIds
    ].filter((id, index, all) => all.indexOf(id) === index);
    const commentIds = availableIds.slice(0, 4);
    const comments = commentIds.map((animalId, index) => {
      const animal = result.updatedState.animals[animalId];
      const stance = details.stances[index] ?? result.reactions[index]?.stance ?? "observe";
      const text =
        index === 0
          ? details.firstComment
          : details.rumor && index === 1
            ? details.rumor
            : index === 2
              ? "先看公告原文。"
              : "我再听听。";
      return {
        animalId,
        displayName: animal?.displayName ?? animalId,
        stance,
        text,
        beliefVersion: details.rumor ?? details.verifiedContext ?? details.publicInterpretation,
        emotion: stance === "panic" ? "紧张" : stance === "fact_check" ? "查证" : "观察"
      };
    });
    const discussion: AgentDiscussionResult = {
      clusterId: `pending-${headline.id}-${actionId}-${Date.now()}`,
      animals: comments.map((comment) => comment.animalId),
      publicSummary: details.publicInterpretation,
      comments,
      rumorMutation: details.rumor && comments[0]
        ? {
            newRumor: details.rumor,
            causedByAnimalId: comments[0].animalId,
            distortionType: actionId === "suppress" || actionId === "close_comments" ? "missing_context" : "exaggeration"
          }
        : undefined,
      metricChanges: {},
      relationshipChanges: [],
      educationalInsight: details.insight
    };
    const discussionClusters = createDiscussionClusters(discussion, headline);
    return {
      ...result,
      reactions: comments.map((comment) => ({
        animalId: comment.animalId,
        stance: comment.stance,
        bubbleText: comment.text,
        icon: iconForStance(comment.stance),
        moodDelta: 0,
        trustDelta: 0
      })),
      rumor: details.rumor,
      verifiedContext: details.verifiedContext,
      discussion,
      discussionClusters,
      publicInterpretation: details.publicInterpretation,
      boardStatus: details.boardStatus,
      groupBehavior: details.groupBehavior,
      metricExplanations: [details.insight, ...(result.metricExplanations ?? [])].slice(0, 5)
    };
  }

  function stripLatestTopicHistoryDiscussion(current: GameState, pendingResult: SimulationResult, actionId: ModerationActionId): GameState {
    return {
      ...current,
      topicHistory: current.topicHistory.map((entry, index) => {
        if (index !== 0 || entry.headlineId !== pendingResult.event.id || entry.actionId !== actionId) return entry;
        return {
          ...entry,
          rumor: pendingResult.rumor,
          verifiedContext: pendingResult.verifiedContext,
          groupBehavior: pendingResult.groupBehavior,
          biggestReaction: pendingResult.reactions[0]?.bubbleText ?? "公告栏前冒出了新的说法。",
          reactions: pendingResult.reactions,
          publicInterpretation: pendingResult.publicInterpretation,
          boardStatus: pendingResult.boardStatus,
          educationalInsight: pendingResult.discussion?.educationalInsight ?? "这轮讨论还在变。",
          metricExplanations: pendingResult.metricExplanations,
          discussionClusters: pendingResult.discussionClusters
        };
      })
    };
  }

  function createBasePreview(currentState: GameState, headline: DailyHeadline): SimulationResult {
    const predicted = previewHeadlineReactions(currentState, headline);
    return { ...predicted, metricsDelta: {}, relationshipEvents: [], updatedState: currentState };
  }

  function requestDiscussionArgs(baseResult: SimulationResult, headline: DailyHeadline, actionId?: ModerationActionId) {
    const animalsForPrompt = baseResult.updatedState.animals;
    const involved = baseResult.reactions.map((reaction) => animalsForPrompt[reaction.animalId]).filter(Boolean);
    const affected = headline.affectedAnimalIds.map((id) => animalsForPrompt[id]).filter(Boolean);
    const selectedAnimals = involved.length ? involved : affected.length ? affected : Object.values(animalsForPrompt).slice(0, 8);
    return {
      activeHeadline: headline,
      currentRumorVersion: baseResult.rumor,
      animalProfiles: animalsForPrompt,
      involvedAnimals: selectedAnimals,
      forestMetrics: baseResult.updatedState.metrics,
      recentMemories: selectedAnimals.flatMap((animal) => animal.memories.slice(0, 2)),
      playerActionHistory: baseResult.updatedState.topicHistory.filter((entry) => entry.headlineId === headline.id).map((entry) => entry.actionId),
      helperTeam: baseResult.updatedState.selectedHelperIds,
      actionId
    };
  }

  function applyDiscussionToAnimals(current: GameState, discussion: AgentDiscussionResult): GameState {
    const animals = { ...current.animals };
    discussion.comments.forEach((comment) => {
      const animal = animals[comment.animalId];
      if (!animal) return;
      animals[comment.animalId] = {
        ...animal,
        currentBelief: comment.beliefVersion,
        currentBehavior: behaviorForStance(comment.stance),
        currentStance: comment.stance,
        recentComment: comment.text,
        memories: [`热搜理解：${comment.text}`, ...animal.memories.filter((memory) => !memory.startsWith("热搜理解："))].slice(0, 5)
      };
    });
    return { ...current, animals };
  }

  function applyDiscussionToState(current: GameState, discussion: AgentDiscussionResult, merged: SimulationResult, actionId?: ModerationActionId): GameState {
    const withAnimals = applyDiscussionToAnimals(current, discussion);
    if (!actionId) return withAnimals;
    return {
      ...withAnimals,
      topicHistory: withAnimals.topicHistory.map((entry, index) => {
        if (index !== 0 || entry.headlineId !== merged.event.id || entry.actionId !== actionId) return entry;
        return {
          ...entry,
          rumor: merged.rumor,
          verifiedContext: merged.verifiedContext,
          groupBehavior: merged.groupBehavior,
          biggestReaction: merged.reactions[0]?.bubbleText ?? entry.biggestReaction,
          reactions: merged.reactions,
          relationshipEvents: merged.relationshipEvents,
          publicInterpretation: merged.publicInterpretation,
          boardStatus: merged.boardStatus,
          educationalInsight: merged.discussion?.educationalInsight ?? entry.educationalInsight,
          metricExplanations: merged.metricExplanations,
          discussionClusters: merged.discussionClusters
        };
      })
    };
  }

  function requestRealDiscussion(
    baseResult: SimulationResult,
    headline: DailyHeadline,
    actionId?: ModerationActionId,
    requestId = ++discussionRequestId.current,
    attempt = 0
  ) {
    if (attempt === 0) {
      clearDiscussionRetryTimers();
      setAgentAiStatus("loading");
      setAgentAiModel("");
    }
    void requestAgentDiscussion(requestDiscussionArgs(baseResult, headline, actionId), attempt === 0 ? 15000 : 22000).then((response) => {
      if (requestId !== discussionRequestId.current) return;
      if (response.source === "llm") {
        const { discussion, model } = response;
        setAgentAiStatus("llm");
        setAgentAiModel(model ?? "");
        const merged = mergeDiscussionIntoResult(baseResult, discussion);
        setState((current) => applyDiscussionToState(current, discussion, merged, actionId));
        if (actionId) {
          setLastResult(merged);
        } else {
          setPreview(merged);
        }
        return;
      }

      setAgentAiStatus("loading");
      setAiNote(attempt === 0 ? "树下还在接话，公告栏边又围上几只动物。" : "风声还没收束，公告栏先留着当前版本。");
      const retryDelay = Math.min(26000, 3600 + attempt * 2600);
      const timer = window.setTimeout(() => {
        requestRealDiscussion(baseResult, headline, actionId, requestId, attempt + 1);
      }, retryDelay);
      discussionRetryTimers.current.push(timer);
    });
  }

  function preloadHeadlineDiscussion(headline: DailyHeadline, baseResult: SimulationResult, attempt = 0) {
    void requestAgentDiscussion(requestDiscussionArgs(baseResult, headline), attempt === 0 ? 9000 : 20000).then((response) => {
      if (response.source === "llm") {
        const { discussion } = response;
        const merged = mergeDiscussionIntoResult(baseResult, discussion);
        setPreloadedResults((current) => ({ ...current, [headline.id]: merged }));
        return;
      }
      const retryDelay = Math.min(30000, 6000 + attempt * 3200);
      const timer = window.setTimeout(() => preloadHeadlineDiscussion(headline, baseResult, attempt + 1), retryDelay);
      discussionRetryTimers.current.push(timer);
    });
  }

  function toggleHelper(animalId: string) {
    setSelectedHelpers((current) => {
      if (current.includes(animalId)) return current.filter((id) => id !== animalId);
      if (current.length >= 3) return current;
      return [...current, animalId];
    });
  }

  function confirmHelpers() {
    if (selectedHelpers.length !== 3) return;
    const next = selectHelperTeam(state, selectedHelpers);
    setState(next);
    setActiveHeadline(undefined);
    setPreview(undefined);
    setLastResult(undefined);
    setAiNote("");
    setAutoBuzzNote("");
    setHeadlineHeatBoosts({});
    setPreloadedResults({});
    preloadedIds.current.clear();
    setScreen("play");
    void requestTrendingAiText(
      "objective",
      {
        day: next.dayNumber,
        objective: next.dailyObjective,
        helpers: selectedHelpers.map((id) => next.animals[id]?.displayName)
      },
      "值班小队已经就位，公告栏等第一阵风。"
    ).then(setAiNote);
  }

  function chooseHeadline(headline: DailyHeadline, source: "player" | "auto" = "player", actorName?: string) {
    if (source === "player") {
      manualFocusUntil.current = Date.now() + 45000;
      setAutoBuzzNote("");
    } else {
      setAutoBuzzNote(actorName ? `${actorName}把这条消息带到公告栏前。` : "有小动物自己把这条消息聊热了。");
    }
    setActiveHeadline(headline);
    const previewResult = createBasePreview(state, headline);
    const cached = preloadedResults[headline.id];
    const pendingText = pendingTopicPrediction(headline);
    setPreview(cached ?? stripLocalDiscussion(previewResult, pendingText));
    setLastResult(undefined);
    setAiNote(cached ? "小动物已经聊出第一轮看法。" : pendingText);
    setHelperTriggeredIds([]);
    setChangedMetricKeys([]);
    if (cached?.discussion) {
      setAgentAiStatus("llm");
      setState((current) => applyDiscussionToAnimals(current, cached.discussion as AgentDiscussionResult));
    } else {
      requestRealDiscussion(previewResult, headline);
    }
  }

  useEffect(() => {
    if (screen !== "play" || !headlines.length) return;
    headlines.slice(0, DAILY_HEADLINE_COUNT).forEach((headline) => {
      if (preloadedIds.current.has(headline.id)) return;
      preloadedIds.current.add(headline.id);
      const baseResult = createBasePreview(state, headline);
      preloadHeadlineDiscussion(headline, baseResult);
    });
  }, [headlines, screen, state.selectedHelperIds]);

  useEffect(() => {
    if (screen !== "play" || !headlines.length) return;
    const timer = window.setInterval(() => {
      const nextTick = boardCycleTick + 1;
      setBoardCycleTick(nextTick);
      const picked = chooseAnimalDrivenHeadline(headlines, state.animals, nextTick);
      if (!picked) return;
      const boost = 2 + Math.floor((picked.animal.influence + picked.animal.gossipTendency) / 55);
      const boostedHeadline = {
        ...picked.headline,
        heatScore: Math.min(99, picked.headline.heatScore + boost)
      };
      setHeadlineHeatBoosts((current) => ({
        ...current,
        [picked.headline.id]: Math.min(18, (current[picked.headline.id] ?? 0) + boost)
      }));
      if (activeHeadline || agentAiStatus === "loading" || Date.now() < manualFocusUntil.current) {
        setAutoBuzzNote(`${picked.animal.displayName}在聊另一条热搜，热度 +${boost}`);
        return;
      }
      chooseHeadline(boostedHeadline, "auto", picked.animal.displayName);
    }, 10500);
    return () => window.clearInterval(timer);
  }, [activeHeadline, boardCycleTick, headlines, screen, state.animals]);

  function deriveTriggeredHelpers(result: SimulationResult) {
    const notes = result.helperNotes ?? [];
    return state.selectedHelperIds.filter((id) => {
      const name = state.animals[id]?.displayName;
      return !!name && notes.some((note) => note.includes(name));
    });
  }

  function runAction(actionId: ModerationActionId) {
    if (!activeHeadline) return;
    const result = applyModerationAction(state, activeHeadline, actionId);
    const spent = Math.max(0, state.actionPoints - result.updatedState.actionPoints);
    const pendingResult = buildPendingActionResult(result, activeHeadline, actionId);
    setState(stripLatestTopicHistoryDiscussion(result.updatedState, pendingResult, actionId));
    setLastResult(pendingResult);
    setPreview(undefined);
    setAiNote(pendingResult.groupBehavior);
    setHelperTriggeredIds(deriveTriggeredHelpers(result));
    setChangedMetricKeys(
      Object.entries(result.metricsDelta)
        .filter(([, value]) => value !== 0)
        .map(([key]) => key as keyof ForestMetrics)
    );
    setApFlash(spent > 0 ? `-${spent}` : "0");
    setShibaMood(result.reactions.some((reaction) => reaction.stance === "panic") ? "worried" : "stamp");
    requestRealDiscussion(result, activeHeadline, actionId);
    window.setTimeout(() => {
      setShibaMood("idle");
      setHelperTriggeredIds([]);
      setApFlash("");
      setChangedMetricKeys([]);
    }, 1800);
  }

  function endDay() {
    const finished = finishDay(state);
    setState(finished.state);
    setSummary(finished.summary);
    setScreen("summary");
    void requestTrendingAiText(
      "summary",
      {
        day: finished.summary.dayNumber,
        rating: finished.summary.rating,
        objective: finished.summary.objective,
        metrics: finished.summary.metrics,
        topTopics: finished.summary.topTopics.map((topic) => topic.forestHeadline),
        misunderstanding: finished.summary.biggestMisunderstanding
      },
      finished.summary.consequences.join(" ")
    ).then(setSummaryAiNote);
  }

  function nextDay() {
    const next = resetGameState();
    setState(next);
    resetRoundUi();
    setScreen("start");
  }

  function resetAll() {
    const next = resetGameState();
    setState(next);
    resetRoundUi();
    setScreen("start");
  }

  if (screen === "start") {
    return (
      <main className="start-screen">
        <div className="start-card start-home-card">
          <section className="start-info-panel">
            <p className="eyebrow">像素森林舆论模拟</p>
            <h1>森林热搜</h1>
            <h2>Forest Trending</h2>
            <p>
              每天早上，5 条消息会被贴上森林公告栏。
              有的只是小事，有的会越传越大。
              小动物们会围过来讨论、猜测、转发，也会因为一句话开始紧张。
              今天由你来看住公告栏。
              你不需要判断谁一定对、谁一定错。
              你要做的是看住这片森林：别让恐慌跑得太快，也别让信任悄悄掉光。
            </p>
            <div className="selected-date-ticket">
              <span>当前日期</span>
              <strong>{shortDateLabel(selectedDate)}</strong>
              <small>北京时间 15:00 自动刷新当天 Top 5</small>
            </div>
            <div className="start-actions">
              <button onClick={startToday}>开始 {shortDateLabel(selectedDate)}</button>
              <button className="ghost" onClick={resetAll}>清空存档</button>
            </div>
            <p className="start-note">无文字输入。只需要点击、观察、选择行动。</p>
            <div className="save-strip">
              <span>{shortDateLabel(selectedDate)}</span>
              <span>信任星 {state.trustStars}</span>
              <span>柴犬徽章 {state.shibaBadges}</span>
              {state.crisis && <span className="danger">森林信任危机</span>}
            </div>
          </section>
          <section className="start-calendar-panel">
            <div className="calendar-copy">
              <strong>2026 年 6 月</strong>
              <span>点击日期查看当天真实热搜档案</span>
            </div>
            <section className="pixel-calendar sprite-calendar" aria-label="日期选择">
              <img className="calendar-art" src="/assets/ui/pixel-calendar-board.png" alt="" aria-hidden="true" />
              <div className="calendar-overlay-title">
                <strong>2026 年 6 月</strong>
                <span>森林热搜档案</span>
              </div>
              <div className="calendar-weekdays" aria-hidden="true">
                {["一", "二", "三", "四", "五", "六", "日"].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              <div className="calendar-grid">
                {JUNE_2026_DAYS.map((date) => {
                  const unlocked = availableHotTopicDates.includes(date);
                  const active = date === selectedDate;
                  return (
                    <button
                      key={date}
                      type="button"
                      className={[active ? "active-day" : "", unlocked ? "unlocked-day" : "locked-day", date === "2026-06-14" ? "today-day" : ""].join(" ")}
                      disabled={!unlocked}
                      onClick={() => selectCalendarDate(date)}
                      aria-label={`${shortDateLabel(date)}${unlocked ? " 可选择" : " 未开放"}`}
                    >
                      <span>{shortDateLabel(date)}</span>
                      {date === "2026-06-14" && <small>今日</small>}
                    </button>
                  );
                })}
              </div>
              <div className="calendar-footer">
                <span>已开放 6.1-6.14</span>
                <strong>当前：{shortDateLabel(selectedDate)}</strong>
              </div>
            </section>
          </section>
        </div>
      </main>
    );
  }

  if (screen === "tutorial") {
    const card = tutorialCards[tutorialIndex];
    return (
      <main className="tutorial-screen">
        <section className="tutorial-card">
          <p className="eyebrow">新手说明 {tutorialIndex + 1}/5</p>
          <h1>{card.title}</h1>
          <p>{card.body}</p>
          <div className="tutorial-actions">
            <button className="ghost" onClick={finishTutorial}>跳过</button>
            {tutorialIndex < tutorialCards.length - 1 ? (
              <button onClick={() => setTutorialIndex((index) => index + 1)}>下一步</button>
            ) : (
              <button onClick={finishTutorial}>开始管理</button>
            )}
          </div>
        </section>
      </main>
    );
  }

  if (screen === "setup") {
    return <HelperTeamSelect state={state} selectedIds={selectedHelpers} onToggle={toggleHelper} onConfirm={confirmHelpers} />;
  }

  if (screen === "summary" && summary) {
    return <DaySummary summary={summary} aiNote={summaryAiNote} onNextDay={nextDay} onReset={resetAll} />;
  }

  return (
    <main className="game-shell">
      <header className="topbar">
        <div className="topbar-title">
          <p className="eyebrow">{shortDateLabel(selectedDate)} · {phase === "morning" ? "Morning" : phase === "noon" ? "Noon" : "Evening"}</p>
          <h1>森林热搜 Forest Trending</h1>
          <p className="challenge-line">今日挑战：{state.dailyObjective?.title ?? "自由观察"} · {state.dailyObjective?.progressText}</p>
        </div>
        <div className="topbar-stats">
          <span>行动点 {state.actionPoints}/{state.maxActionPoints}</span>
          <span>信任星 {state.trustStars}</span>
          <span>徽章 {state.shibaBadges}</span>
          {state.crisis && <span className="danger">信任危机</span>}
        </div>
        <MetricsBar metrics={state.metrics} changedKeys={changedMetricKeys} deltas={lastResult?.metricsDelta} />
      </header>
      <section className="main-grid">
        <HeadlinePanel
          headlines={headlines}
          selectedId={activeHeadline?.id}
          handledIds={state.handledHeadlineIds}
          latestRumors={latestRumorsByHeadline}
          onSelect={chooseHeadline}
        />
        <ForestScene
          animals={state.animals}
          headline={activeHeadline}
          result={lastResult ?? preview}
          selectedHelperIds={state.selectedHelperIds}
          crisis={state.crisis}
          shibaMood={shibaMood}
          aiNote={aiNote}
          autoBuzzNote={autoBuzzNote}
          selectedAnimalId={selectedAnimalId}
          helperTriggeredIds={helperTriggeredIds}
          onAnimalSelect={setSelectedAnimalId}
        />
        <AgentInspector
          state={state}
          activeHeadline={activeHeadline}
          result={lastResult ?? preview}
          selectedAnimalId={selectedAnimalId}
          helperTriggeredIds={helperTriggeredIds}
          aiNote={aiNote}
          aiStatus={agentAiStatus}
          aiModel={agentAiModel}
        />
      </section>
      <ModerationActions
        state={state}
        activeHeadlineId={activeHeadline?.id}
        handled={handled}
        apFlash={apFlash}
        onAction={runAction}
        onEndDay={endDay}
      />
    </main>
  );
}

export default App;
