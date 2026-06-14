import { generateLocalAgentDiscussion } from "./localDialogueFallback";
import type { AgentDiscussionResult, AnimalProfile, DailyHeadline, ForestMetrics, ModerationActionId } from "../types";

export type GenerateAgentDiscussionArgs = {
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

function headlineContext(args: GenerateAgentDiscussionArgs) {
  const headline = args.activeHeadline;
  return `${headline.forestHeadline} ${headline.officialSummary ?? ""} ${headline.sourceNews?.originalTitle ?? ""} ${headline.tags.join(" ")}`;
}

function topicFallbackLine(args: GenerateAgentDiscussionArgs) {
  const context = headlineContext(args);
  if (/年龄|虚岁|就医|医生|医|看病|沟通/.test(context)) return "就医沟通被放大成普遍误会。";
  if (/智齿|拔牙|牙|费用|账单/.test(context)) return "一次看牙经历被放大成收费争议。";
  if (/耳机|听力|健康提醒/.test(context)) return "生活提醒被转述成严重警告。";
  if (/机器人|新工具|自动|智能|工坊|机器/.test(context)) return "新工具用途边界被越传越模糊。";
  if (/活动|报名|名额|名单|规则|舞台|演出|公示/.test(context)) return "报名规则被说成小动物会吃亏。";
  if (/维修|电网|桥|路|公共服务|通勤|设施/.test(context)) return "临时维修被说成会影响所有路线。";
  if (/价格|消费|物价|购物|套餐|票价|补贴/.test(context)) return "消费变化被说成大家都必须跟上。";
  return "公告里的空白被补成了新说法。";
}

function alignTextToHeadline(text: string, args: GenerateAgentDiscussionArgs) {
  const context = headlineContext(args);
  let output = text;
  if (!/猫头鹰|owl/i.test(context)) output = output.replace(/猫头鹰工坊/g, "工坊");
  if (!/松鼠/.test(context)) output = output.replace(/松鼠仓库/g, "仓库");
  if (/年龄|虚岁|就医|医生|医|看病|沟通/.test(context) && /流行物|好运|发光橡果|库存|机器人|机器明天|替掉/.test(output)) {
    return topicFallbackLine(args);
  }
  if (/机器人|新工具|自动|智能|工坊|机器/.test(context) && /看病|医生|年龄|发光橡果|好运|拔牙/.test(output)) {
    return topicFallbackLine(args);
  }
  if (/活动|报名|名额|名单|规则|舞台|演出|公示/.test(context) && /看病|医生|年龄|发光橡果|好运|机器明天/.test(output)) {
    return topicFallbackLine(args);
  }
  if (/维修|电网|桥|路|公共服务|通勤|设施/.test(context) && /看病|医生|年龄|发光橡果|好运|替掉所有手艺/.test(output)) {
    return topicFallbackLine(args);
  }
  return output;
}

function sanitizeDiscussion(raw: AgentDiscussionResult, args: GenerateAgentDiscussionArgs): AgentDiscussionResult {
  const knownIds = new Set(Object.keys(args.animalProfiles));
  const rumorText = alignTextToHeadline(String(raw.rumorMutation?.newRumor || ""), args);
  const looksLikeClarification = /不是针对|只是|例行|没有提到|并非|不代表|误会/.test(rumorText);
  const comments = (raw.comments ?? [])
    .filter((comment) => knownIds.has(comment.animalId))
    .slice(0, 8)
    .map((comment) => ({
      animalId: comment.animalId,
      displayName: args.animalProfiles[comment.animalId]?.displayName ?? comment.displayName,
      stance: comment.stance,
      text: alignTextToHeadline(String(comment.text || "我还在想。"), args).slice(0, 42),
      beliefVersion: alignTextToHeadline(String(comment.beliefVersion || args.activeHeadline.forestHeadline), args).slice(0, 80),
      emotion: String(comment.emotion || "观察").slice(0, 12)
    }));

  return {
    clusterId: String(raw.clusterId || `${args.activeHeadline.id}-llm`),
    animals: comments.map((comment) => comment.animalId),
    publicSummary: alignTextToHeadline(String(raw.publicSummary || topicFallbackLine(args)), args).slice(0, 90),
    comments,
    rumorMutation:
      raw.rumorMutation && knownIds.has(raw.rumorMutation.causedByAnimalId) && rumorText.length >= 6 && !looksLikeClarification
        ? {
            newRumor: rumorText.slice(0, 70),
            causedByAnimalId: raw.rumorMutation.causedByAnimalId,
            distortionType: raw.rumorMutation.distortionType
          }
        : undefined,
    metricChanges: raw.metricChanges ?? {},
    relationshipChanges: raw.relationshipChanges ?? [],
    educationalInsight: String(raw.educationalInsight || "热度不等于真相。").slice(0, 90)
  };
}

export function generateAgentDiscussion(args: GenerateAgentDiscussionArgs): AgentDiscussionResult {
  return generateLocalAgentDiscussion(args);
}

export type AgentDiscussionResponse =
  | { discussion: AgentDiscussionResult; source: "llm"; model?: string }
  | { discussion?: undefined; source: "retry"; error: string };

export async function requestAgentDiscussion(args: GenerateAgentDiscussionArgs, timeoutMs = 15000): Promise<AgentDiscussionResponse> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch("/api/ai/agent-discussion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activeHeadline: args.activeHeadline,
        currentRumorVersion: args.currentRumorVersion,
        involvedAnimals: args.involvedAnimals.map((animal) => ({
          id: animal.id,
          displayName: animal.displayName,
          personalityTags: animal.personalityTags,
          trustInPlatform: animal.trustInPlatform,
          anxiety: animal.anxiety,
          influence: animal.influence,
          gossipTendency: animal.gossipTendency,
          skepticism: animal.skepticism,
          empathy: animal.empathy,
          memories: animal.memories.slice(0, 3),
          currentBelief: animal.currentBelief,
          recentComment: animal.recentComment
        })),
        forestMetrics: args.forestMetrics,
        recentMemories: args.recentMemories,
        playerActionHistory: args.playerActionHistory,
        helperTeam: args.helperTeam,
        actionId: args.actionId
      }),
      signal: controller.signal
    });
    window.clearTimeout(timer);
    if (!response.ok) return { source: "retry" as const, error: `HTTP ${response.status}` };
    const data = (await response.json()) as { ok?: boolean; discussion?: AgentDiscussionResult; model?: string; error?: string };
    if (!data.ok || !data.discussion) {
      return { source: "retry" as const, error: data.error || "AI discussion unavailable" };
    }
    const sanitized = sanitizeDiscussion(data.discussion, args);
    if (sanitized.comments.length < 2) {
      return { source: "retry" as const, error: "discussion animal ids did not match current forest" };
    }
    return { discussion: sanitized, source: "llm" as const, model: data.model };
  } catch (error) {
    return {
      source: "retry" as const,
      error: error instanceof Error ? error.message : "AI discussion unavailable"
    };
  }
}
