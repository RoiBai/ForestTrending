import type { AgentComment, DailyHeadline, RumorMutation, TopicCategory } from "../types";

const categoryRumors: Record<TopicCategory, Array<{ text: string; type: RumorMutation["distortionType"] }>> = {
  resource_distribution: [
    { text: "有人提前拿走了木柴。", type: "misattribution" },
    { text: "小动物可能最后才分到。", type: "fear" },
    { text: "仓库名单早就写好了。", type: "missing_context" }
  ],
  platform_governance: [
    { text: "公告栏只让乖话上榜。", type: "missing_context" },
    { text: "热门规则其实是给大动物准备的。", type: "status_game" },
    { text: "有人在私下绕过公告栏。", type: "exaggeration" }
  ],
  celebrity_controversy: [
    { text: "后台名单早就写好了。", type: "misattribution" },
    { text: "这不是误会，是抢走机会。", type: "exaggeration" },
    { text: "谁先说话，谁就会赢。", type: "status_game" }
  ],
  technology_anxiety: [
    { text: "机器明天就要替掉所有手艺。", type: "fear" },
    { text: "自动公告机会偷走大家的名字。", type: "exaggeration" },
    { text: "新工具没有说明全部用途。", type: "missing_context" }
  ],
  consumption_trend: [
    { text: "没有发光橡果就会被笑。", type: "status_game" },
    { text: "商店故意藏起了库存。", type: "misattribution" },
    { text: "这个流行物能带来好运。", type: "exaggeration" }
  ],
  group_panic: [
    { text: "神秘影子已经靠近树洞。", type: "fear" },
    { text: "今晚最好都别出门。", type: "exaggeration" },
    { text: "公告栏没有把危险说全。", type: "missing_context" }
  ],
  infrastructure_issue: [
    { text: "维修队只照顾大脚动物。", type: "misattribution" },
    { text: "木桥延误是故意拦住小动物。", type: "fear" },
    { text: "谁先过桥，是看关系。", type: "status_game" }
  ],
  community_fairness: [
    { text: "救助篮名单早被决定了。", type: "misattribution" },
    { text: "嗓门大的动物会先拿到。", type: "status_game" },
    { text: "小动物可能又被忘在最后。", type: "fear" }
  ]
};

function hashText(input: string) {
  return input.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function headlineContext(headline: DailyHeadline) {
  return `${headline.forestHeadline} ${headline.officialSummary ?? ""} ${headline.sourceNews?.originalTitle ?? ""} ${headline.tags.join(" ")}`;
}

function contextualRumors(headline: DailyHeadline): Array<{ text: string; type: RumorMutation["distortionType"] }> {
  const context = headlineContext(headline);
  if (/年龄|虚岁|就医|医生|医|看病|沟通/.test(context)) {
    return [
      { text: "有动物说看病时年龄都会被听错。", type: "exaggeration" },
      { text: "一次吐槽被说成所有医生都这样。", type: "exaggeration" },
      { text: "年龄说法被传成不能好好沟通。", type: "missing_context" }
    ];
  }
  if (/智齿|拔牙|牙|费用|账单/.test(context)) {
    return [
      { text: "拔牙账单被说成大家都会多花钱。", type: "exaggeration" },
      { text: "有人说诊所没有把费用讲清楚。", type: "missing_context" },
      { text: "一次看牙经历被传成普遍问题。", type: "exaggeration" }
    ];
  }
  if (/耳机|听力|健康提醒/.test(context)) {
    return [
      { text: "有动物说戴耳机都会出问题。", type: "exaggeration" },
      { text: "生活提醒被传成严重警告。", type: "fear" },
      { text: "有人把使用建议说成强制规定。", type: "missing_context" }
    ];
  }
  if (/机器人|新工具|自动|智能|工坊|机器/.test(context)) {
    return [
      { text: "新工具明天就要替掉所有手艺。", type: "fear" },
      { text: "有人说工坊没讲清全部用途。", type: "missing_context" },
      { text: "试用消息被说成马上全面上线。", type: "exaggeration" }
    ];
  }
  if (/活动|报名|名额|名单|规则/.test(context)) {
    return [
      { text: "名单被说成早就内部定好了。", type: "misattribution" },
      { text: "有动物说小个子会被排在最后。", type: "fear" },
      { text: "报名规则被传成只照顾熟面孔。", type: "status_game" }
    ];
  }
  if (/维修|电网|桥|路|公共服务|通勤|设施/.test(context)) {
    return [
      { text: "维修进度被传成会影响所有路线。", type: "exaggeration" },
      { text: "有人说公共服务只照顾近处动物。", type: "misattribution" },
      { text: "临时调整被听成长期不方便。", type: "missing_context" }
    ];
  }
  return [];
}

export function createRumorMutation(headline: DailyHeadline, comments: AgentComment[], currentRumor?: string, salt = 0): RumorMutation | undefined {
  const amplifier =
    comments.find((comment) => comment.stance === "amplify") ??
    comments.find((comment) => comment.stance === "exploit") ??
    comments.find((comment) => comment.stance === "panic");
  if (!amplifier || headline.rumorPotential < 55) return undefined;

  const contextual = contextualRumors(headline);
  const pool = contextual.length ? contextual : categoryRumors[headline.category];
  const offset = currentRumor ? 1 : 0;
  const groupSeed = hashText(comments.map((comment) => `${comment.animalId}:${comment.stance}`).join("|"));
  const picked = pool[(headline.id.length + amplifier.animalId.length + groupSeed + comments.length + offset + salt) % pool.length];
  return {
    newRumor: picked.text,
    causedByAnimalId: amplifier.animalId,
    distortionType: picked.type
  };
}
