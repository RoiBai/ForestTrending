import type { TopicCategory } from "../types";

const topicRules: Array<{ category: TopicCategory; patterns: RegExp[] }> = [
  { category: "infrastructure_issue", patterns: [/repair|bridge|road|transit|walkway|maintenance|lamp|workspace|electric|grid|subway|metro|地铁|电网|公共服务|公共设施|基建|设施|维修|通勤|道路|桥|交通/i] },
  { category: "community_fairness", patterns: [/fairness|community|mentor|school|education|festival|schedule|spaces|booth|exam|job|loan|welfare|中考|高考|学校|老师|本科|考编|岗位|递补|维权|贷款|互助|公平|名额|规则|照顾|公共讨论/i] },
  { category: "resource_distribution", patterns: [/price|food|basket|queue|ticket|reserve|water|dry|eligibility|warehouse|housing|salary|价格|估值|上市|交易|市场|资源|名额|补水|广告位|仓库|祖宅|房子|工资|看管/i] },
  { category: "technology_anxiety", patterns: [/automation|robot|smart|app|tool|ai|automated|map|科技|模型|Siri|WWDC|App|XR|沉浸式|自动|工具|电子|机器人|智能|短片|伴侣/i] },
  { category: "platform_governance", patterns: [/platform|recommendation|rank|comment|publishing|visibility|notice wording|private chat|social|平台|治理|推荐|评论|点赞|朋友圈|热榜|热搜|限制|开放性|访问|频道|转播|流媒体/i] },
  { category: "consumption_trend", patterns: [/collectible|trend|sells out|charm|sticker|wellness|discount|shopping|fashion|消费|物欲|购物|高价|包|连衣裙|穿搭|智齿|耳机|健康|虚岁|医生|流行|复古|审美|推荐|观看/i] },
  { category: "group_panic", patterns: [/alert|warning|confusion|misunderstanding|inspection|safety|安全提醒|安全检查|风险|担忧|误读|恐慌|传言|谣言|异常|紧张/i] },
  { category: "celebrity_controversy", patterns: [/singer|chef|celebrity|performer|public festival|recipe|concert|album|music|song|stage|show|明星|名人|音乐|新歌|专辑|演唱|演出|舞台|电影|剧集|综艺|演员|卡司|导演|短剧|高定|首穿|档期|娱乐/i] }
];

export function classifyNewsTopic(title: string, categoryHint = ""): TopicCategory {
  const text = `${title} ${categoryHint}`;
  return topicRules.find((rule) => rule.patterns.some((pattern) => pattern.test(text)))?.category ?? "community_fairness";
}
