import { createRumorMutation } from "../simulation/rumorMutationEngine";
import type {
  AgentComment,
  AgentDiscussionResult,
  AnimalProfile,
  DailyHeadline,
  ForestMetrics,
  GameState,
  ModerationActionId,
  RelationshipEvent,
  Stance
} from "../types";

type GenerateArgs = {
  activeHeadline: DailyHeadline;
  currentRumorVersion?: string;
  animalProfiles: Record<string, AnimalProfile>;
  involvedAnimals: AnimalProfile[];
  forestMetrics: ForestMetrics;
  recentMemories: string[];
  playerActionHistory: ModerationActionId[];
  helperTeam: string[];
  actionId?: ModerationActionId;
};

const actionText: Partial<Record<ModerationActionId, string>> = {
  promote: "被推上热搜后",
  suppress: "热度被压低后",
  flag_suspicious: "被标记可疑后",
  fact_check: "查证开始后",
  request_response: "被要求回应后",
  close_comments: "评论被关闭后",
  protect_animal: "当事动物被保护后",
  recommend_relevant: "被推荐给相关动物后",
  delay_publish: "延迟发布后",
  let_spread: "放任传播时"
};

function categoryNoun(headline: DailyHeadline) {
  const map = {
    resource_distribution: "资源",
    platform_governance: "规则",
    celebrity_controversy: "名声",
    technology_anxiety: "新工具",
    consumption_trend: "流行物",
    group_panic: "安全提醒",
    infrastructure_issue: "公共设施",
    community_fairness: "公平"
  };
  return map[headline.category];
}

function stanceFor(animal: AnimalProfile, headline: DailyHeadline, actionId?: ModerationActionId): Stance {
  if (actionId === "fact_check" && ["owl_librarian", "mole_technician", "bat_patient", "woodpecker_patient"].includes(animal.id)) return "fact_check";
  if (actionId === "protect_animal" && (animal.empathy > 70 || ["rabbit_mom", "panda_trainee"].includes(animal.id))) return "protect";
  if (actionId === "close_comments" && animal.gossipTendency > 60) return "amplify";
  if (actionId === "suppress" && ["crow_critic", "raven_apprentice", "fox_parent"].includes(animal.id)) return "doubt";
  if (animal.id === "crow_critic" || animal.gossipTendency > 82) return "amplify";
  if (animal.id === "fox_parent" && headline.rumorPotential > 50) return "exploit";
  if (animal.id === "squirrel_courier" && ["resource_distribution", "consumption_trend"].includes(headline.category)) return "panic";
  if (animal.id === "rabbit_mom" && headline.panicPotential > 45) return "protect";
  if (animal.id === "panda_trainee" || animal.empathy > 82) return "calm";
  if (animal.skepticism > 72) return "doubt";
  if (animal.anxiety + headline.panicPotential > 130) return "panic";
  return "observe";
}

function beliefFor(stance: Stance, headline: DailyHeadline, currentRumor?: string) {
  const noun = categoryNoun(headline);
  if (currentRumor && ["amplify", "panic", "exploit", "misunderstand"].includes(stance)) return currentRumor;
  if (stance === "fact_check" || stance === "doubt") return `还只有公告版本，需要补证据。`;
  if (stance === "protect") return `这条${noun}消息可能伤到小动物。`;
  if (stance === "panic") return `${noun}可能不够，最好先准备。`;
  if (stance === "calm") return `先分清事实和担心。`;
  if (stance === "exploit") return `这条${noun}争议可以被讲成另一个故事。`;
  if (stance === "amplify") return `这条消息值得让更多动物看见。`;
  return headline.forestHeadline;
}

function commentText(animal: AnimalProfile, headline: DailyHeadline, stance: Stance, belief: string, actionId?: ModerationActionId) {
  const prefix = actionId ? actionText[actionId] ?? "" : "";
  if (animal.id === "crow_critic") {
    if (headline.category === "resource_distribution") return "等等，我听到的版本更刺激：这不是配额，是有人提前拿走了！";
    if (actionId === "close_comments") return "关门只会让大家去树洞下面说。";
    return "大家快看，这条里面肯定还有第二个版本！";
  }
  if (animal.id === "raven_apprentice") return "乌鸦老师说得像真的，我要不要也转一下？";
  if (animal.id === "owl_librarian") return "先别急。现在只有一条说法，还没有证据证明是谁的错。";
  if (animal.id === "mole_technician") return "地下记录里有一点背景，公告没说完整。";
  if (animal.id === "squirrel_courier") return "如果这个不够，那我的坚果仓库会不会也不够？";
  if (animal.id === "rabbit_mom") return "小兔先离公告栏远一点，大家激动时最容易吓到小动物。";
  if (animal.id === "fox_parent") return "有意思。谁先解释，谁就能决定大家怎么记住这件事。";
  if (animal.id === "panda_trainee") return "我们可以先分清楚：哪些是事实，哪些只是担心。";
  if (animal.id === "badger_inspector") return "规则要写清楚，吵得大声不等于有道理。";
  if (animal.id === "goat_gardener") return "讲资源就拿账本，别只凭嗓门排队。";
  if (animal.id === "woodpecker_patient") return "如果是桥或工具的问题，我可以先画修理步骤。";
  if (animal.id === "turtle_elder") return "慢一点。很多旧误会，都是少听了一句话。";
  if (animal.id === "snail_patient") return "我来得慢，但我想知道前一句到底是谁说的。";
  if (animal.id === "bat_patient") return "白天看不清的事，夜里可能有痕迹。";
  if (animal.id === "field_mouse") return "我只想确认，小个子动物是不是又排最后。";
  if (animal.id === "rabbit_child") return "如果大家都盯着看，我会有点不敢说话。";
  if (animal.id === "bear_cub") return "我有个笨问题：热度高，就一定是真的吗？";
  if (animal.id === "deer_student") return "我希望大家先听完，再决定站在哪边。";
  if (animal.id === "hedgehog_complainant") return "别把我的名字贴太大，我会想躲起来。";
  if (animal.id === "frog_patient") return "这事会不会只是天气和河水变了？";
  if (animal.id === "raccoon_shopkeeper") return "如果大家太紧张，要不要先把话题做成小游戏？";
  if (stance === "doubt") return `${prefix}我想先看来源。`;
  if (stance === "panic") return `${prefix}${belief}`;
  if (stance === "calm") return `${prefix}先把事实和想象分开放。`;
  return `${prefix}我听见了，但还想再看一眼。`;
}

function emotionFor(stance: Stance) {
  const map: Record<Stance, string> = {
    believe: "好奇",
    doubt: "谨慎",
    amplify: "兴奋",
    calm: "安抚",
    panic: "紧张",
    exploit: "盘算",
    protect: "保护",
    ignore: "路过",
    fact_check: "查证",
    misunderstand: "误解",
    observe: "观察"
  };
  return map[stance];
}

function insightFor(headline: DailyHeadline, actionId?: ModerationActionId, rumor?: string) {
  if (rumor) return "恐慌或八卦会把模糊信息改写成更容易传播的故事。";
  if (actionId === "promote") return "热度提高会带来更多参与，但不一定带来更多事实。";
  if (actionId === "close_comments") return "关闭评论可以减少表面冲突，但也可能让谣言转入私下传播。";
  if (actionId === "fact_check") return "事实核查能降低误传，但如果来得太晚，传闻已经形成记忆。";
  if (headline.category === "resource_distribution") return "资源不确定时，焦虑动物更容易把普通信息理解成危机。";
  if (headline.category === "platform_governance") return "平台操作会改变信息流，也会改变动物对公告栏的信任。";
  return "同一条公告会被不同性格的动物理解成不同故事。";
}

export function generateLocalAgentDiscussion(args: GenerateArgs): AgentDiscussionResult {
  const comments: AgentComment[] = args.involvedAnimals.slice(0, 8).map((animal) => {
    const stance = stanceFor(animal, args.activeHeadline, args.actionId);
    const beliefVersion = beliefFor(stance, args.activeHeadline, args.currentRumorVersion);
    return {
      animalId: animal.id,
      displayName: animal.displayName,
      stance,
      beliefVersion,
      emotion: emotionFor(stance),
      text: commentText(animal, args.activeHeadline, stance, beliefVersion, args.actionId)
    };
  });

  const mutation = createRumorMutation(args.activeHeadline, comments, args.currentRumorVersion);
  const panicDelta = comments.filter((comment) => comment.stance === "panic").length * 2 - comments.filter((comment) => comment.stance === "calm").length;
  const gossipDelta =
    comments.filter((comment) => comment.stance === "amplify").length * 2 +
    comments.filter((comment) => comment.stance === "exploit").length -
    comments.filter((comment) => comment.stance === "fact_check").length;
  const metricChanges = {
    panic: panicDelta + (mutation ? 3 : 0),
    gossip: gossipDelta + (mutation ? 5 : 0),
    solidarity: comments.filter((comment) => comment.stance === "protect" || comment.stance === "calm").length,
    platformCredibility: comments.filter((comment) => comment.stance === "fact_check").length + (mutation ? -2 : 0)
  };
  const relationshipChanges: RelationshipEvent[] = [];
  const publicSummary = mutation
    ? `森林里出现了新版本：“${mutation.newRumor}”`
    : `森林正在比较公告版本和动物们自己的理解。`;

  return {
    clusterId: `${args.activeHeadline.id}-${args.actionId ?? "preview"}-${args.playerActionHistory.length}`,
    animals: comments.map((comment) => comment.animalId),
    publicSummary,
    comments,
    rumorMutation: mutation,
    metricChanges,
    relationshipChanges,
    educationalInsight: insightFor(args.activeHeadline, args.actionId, mutation?.newRumor)
  };
}

