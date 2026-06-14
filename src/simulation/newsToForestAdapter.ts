import type { RawNewsItem } from "../services/newsService";
import type { EmotionalTone, HeadlineTemplate, TopicCategory } from "../types";
import { classifyNewsTopic } from "./topicClassifier";

const animalsByCategory: Record<TopicCategory, string[]> = {
  resource_distribution: ["squirrel_courier", "goat_gardener", "field_mouse", "rabbit_mom", "fox_parent"],
  platform_governance: ["crow_critic", "raven_apprentice", "owl_librarian", "badger_inspector", "fox_parent"],
  celebrity_controversy: ["crow_critic", "fox_parent", "deer_student", "panda_trainee", "owl_librarian"],
  technology_anxiety: ["owl_librarian", "woodpecker_patient", "rabbit_child", "badger_inspector", "squirrel_courier"],
  consumption_trend: ["squirrel_courier", "raccoon_shopkeeper", "bear_cub", "field_mouse", "fox_parent"],
  group_panic: ["crow_critic", "raven_apprentice", "rabbit_mom", "rabbit_child", "bat_patient", "owl_librarian"],
  infrastructure_issue: ["frog_patient", "goat_gardener", "woodpecker_patient", "badger_inspector", "field_mouse"],
  community_fairness: ["rabbit_mom", "rabbit_child", "field_mouse", "panda_trainee", "badger_inspector", "deer_student"]
};

const categoryTone: Record<TopicCategory, EmotionalTone> = {
  resource_distribution: "anxious",
  platform_governance: "skeptical",
  celebrity_controversy: "curious",
  technology_anxiety: "anxious",
  consumption_trend: "playful",
  group_panic: "anxious",
  infrastructure_issue: "angry",
  community_fairness: "protective"
};

const categoryTags: Record<TopicCategory, string[]> = {
  resource_distribution: ["资源", "公平", "焦虑"],
  platform_governance: ["平台治理", "可见度", "规则"],
  celebrity_controversy: ["名誉", "围观", "证据"],
  technology_anxiety: ["技术焦虑", "工作", "身份"],
  consumption_trend: ["消费潮流", "稀缺", "攀比"],
  group_panic: ["安全提醒", "误读", "安抚"],
  infrastructure_issue: ["公共设施", "维修", "优先级"],
  community_fairness: ["社区公平", "照顾", "协商"]
};

const headlineByCategory: Record<TopicCategory, string[]> = {
  resource_distribution: ["森林仓库发布资源分配说明", "浆果与木柴领取规则更新", "公共储备箱等待重新清点"],
  platform_governance: ["森林公告栏调整推荐规则", "公告栏试行新的评论排序", "公告栏发布热度规则说明"],
  celebrity_controversy: ["森林表演名单出现调整", "广场明星活动安排更新", "热门课程名额公布"],
  technology_anxiety: ["猫头鹰工坊试用新工具", "自动公告机器开始小范围测试", "森林新工具演示日开放"],
  consumption_trend: ["发光橡果成为本周流行物", "新款叶子饰品一夜走红", "森林商店发布热门物品库存说明"],
  group_panic: ["森林发布安全提醒等待核查", "树洞例行检查开始", "河边异常影子等待说明"],
  infrastructure_issue: ["木桥维修进度更新", "池边台阶改造等待反馈", "橡果小路临时封闭公告"],
  community_fairness: ["森林互助名额分配公告", "小动物活动报名规则更新", "公共空间使用时间重新协商"]
};

const officialByCategory: Record<TopicCategory, string> = {
  resource_distribution: "公告只说明资源数量和领取顺序，尚未证明谁被优先或谁被排除。",
  platform_governance: "公告栏正在调整信息如何被看见，规则需要解释清楚。",
  celebrity_controversy: "目前只有活动安排变动，尚不能判断是谁抢走了机会。",
  technology_anxiety: "新工具仍在试用，真正影响需要由动物共同观察。",
  consumption_trend: "热门物品变多动物关注，但它不一定是每只动物都需要的东西。",
  group_panic: "这是公共提醒，不等于危险已经发生。",
  infrastructure_issue: "公共设施需要维修或调整，重点是公开顺序和绕行方式。",
  community_fairness: "资源或机会有限，公告栏需要说明分配理由。"
};

const educationalByCategory: Record<TopicCategory, string> = {
  resource_distribution: "资源不确定会放大焦虑，普通公告容易被听成危机。",
  platform_governance: "平台规则影响谁被看见，也影响大家是否信任公告栏。",
  celebrity_controversy: "名气会让模糊信息变成站队故事。",
  technology_anxiety: "技术焦虑常常来自害怕自己的价值被忽略。",
  consumption_trend: "流行不等于必需，热度会制造缺货和攀比感。",
  group_panic: "恐慌会把提醒改写成危险已经发生。",
  infrastructure_issue: "公共设施争议常常不是谁对谁错，而是谁承担不便。",
  community_fairness: "公平需要解释过程，而不只是公布结果。"
};

const categoryForestPrefix: Record<TopicCategory, string> = {
  resource_distribution: "资源分配公告",
  platform_governance: "公告栏规则更新",
  celebrity_controversy: "广场活动消息",
  technology_anxiety: "新工具观察",
  consumption_trend: "生活消费风向",
  group_panic: "安全提醒公告",
  infrastructure_issue: "公共服务公告",
  community_fairness: "社区公平公告"
};

const englishTitleTranslations: Record<string, string> = {
  "Public library tests new recommendation shelf for popular books": "公共图书馆试行热门书推荐架",
  "Local transit repair delay frustrates morning commuters": "本地交通维修延误影响早高峰通勤",
  "New automation tool raises concerns among creative workers": "新自动化工具让创作者担心工作边界",
  "Collectible charm sells out overnight after social media trend": "收藏挂件因社交平台走红一夜售罄",
  "Community food basket program updates eligibility rules": "社区食物篮项目更新领取资格规则",
  "Weather alert causes confusion about school pickup times": "天气提醒让学校接送时间出现误会",
  "Online platform changes how calm replies are ranked": "线上平台调整冷静回复排序方式",
  "Popular singer criticized after a public festival schedule change": "热门歌手因公共节日档期调整受到质疑",
  "Shared workspace introduces quiet hours after complaints": "共享工作空间因投诉设置安静时段",
  "Neighborhood bridge maintenance takes longer than expected": "社区桥梁维修时间超过预期",
  "New smart door system worries older residents": "新智能门禁系统让年长居民担心",
  "Seasonal berry prices rise as demand increases": "季节性浆果因需求上升而涨价",
  "School sticker trend creates pressure among students": "学校贴纸潮流给学生带来攀比压力",
  "City park lamp sharing plan creates fairness debate": "城市公园共享灯具计划引发公平争议",
  "Repair robot trial changes public maintenance work": "维修机器人试点改变公共维护工作",
  "Small business road closure affects weekend shoppers": "小商铺附近道路封闭影响周末客流",
  "Public service form redesign confuses first-time users": "公共服务表格改版让首次使用者困惑",
  "Food delivery app tests automated route suggestions": "外送应用测试自动路线建议",
  "A wellness stone trend spreads after influencer posts": "健康石潮流因达人分享而扩散",
  "Community mentor program receives more applications than spaces": "社区导师项目报名人数超过名额",
  "Privacy concerns grow after private chat screenshot circulates": "私人聊天截图流出引发隐私担忧",
  "Weather damage slows repairs to a riverside walkway": "天气损坏拖慢河边步道维修",
  "Local maker market debates booth placement fairness": "本地创作者市集讨论摊位位置公平",
  "Platform tests delay before publishing heated discussion topics": "平台测试高争议话题延迟发布",
  "New education app sparks worries about homework pressure": "新教育应用引发作业压力担忧",
  "Festival ticket queue rules updated after complaints": "节日门票排队规则因投诉而更新",
  "Smart map feature marks old neighborhood paths": "智能地图功能标记老社区小路",
  "Community garden water schedule changes during dry week": "干燥周里社区花园浇水时间调整",
  "A celebrity chef recipe class fills up quickly": "名厨食谱课名额很快报满",
  "Public notice wording causes misunderstanding about inspections": "公共通知措辞导致检查事项被误解"
};

function hasChinese(input: string) {
  return /[\u4e00-\u9fff]/.test(input);
}

function isEntertainmentLike(title: string, categoryHint = "") {
  return /娱乐|明星|综艺|电视剧|电影|音乐|新歌|专辑|演唱|演员|导演|短剧|高定|首穿|卡司|直播|淘汰|档期|歌手/.test(`${title} ${categoryHint}`);
}

function stripKnownRealNames(title: string) {
  return title
    .replace(/迪丽热巴|Angelababy|王天辰|郭晓婷|黄天仁|任嘉伦|鹿晗|陈飞宇|陈赫|福原爱|程潇|辛芷蕾|白鹿|谢娜|周兴哲|孙兴慜|夏奇拉|哈登|布伦森|莫离|张雪|李书福/g, "某位当事人")
    .replace(/[A-Za-z][A-Za-z0-9&.' -]{1,}/g, "某个品牌")
    .replace(/某位当事人某位当事人/g, "几位当事人");
}

function abstractChineseTitle(title: string, category: TopicCategory, categoryHint = "") {
  const text = stripKnownRealNames(title);
  if (isEntertainmentLike(text, categoryHint)) {
    if (/短剧|电视剧|新剧|导演|上线|卡司|电影|动画|作品/.test(text)) return "一部新作品的排期和热度引发讨论";
    if (/歌手|直播|淘汰|演唱|新歌|专辑|音乐/.test(text)) return "一场广场演出让观众开始讨论规则";
    if (/高定|首穿|穿搭|连衣裙|手机壳/.test(text)) return "一件流行穿搭被大家反复围观";
    if (/刷礼物|礼物/.test(text)) return "直播间礼物榜引发围观和争论";
    return "一条娱乐活动消息被大家围观";
  }
  if (/取消中考选拔|全员直升|直升高中/.test(text)) return "小城升学规则调整，孩子们不用再提前分流";
  if (/中考|高中|本科|老师|分数|学校|大学|教育/.test(text)) return "升学和学习评价规则引发家长讨论";
  if (/考编第一|递补|维权后岗位取消/.test(text)) return "岗位递补争议后，公开规则受到追问";
  if (/考编|岗位|职务|就业/.test(text)) return "岗位公开规则和递补顺序引发讨论";
  if (/新一代新型电网|电网/.test(text)) return "新一代电网建设加速，大家关注生活影响";
  if (/地铁|通勤|城市待过/.test(text)) return "地铁生活改变了大家对通勤的期待";
  if (/交通|公共服务|城市/.test(text)) return "公共服务更新影响了大家的日常路线";
  if (/贷款/.test(text)) return "家庭贷款责任边界引发讨论";
  if (/祖宅|看管/.test(text)) return "看管老屋的约定变成财产争议";
  if (/房子|房产|工资|市场|下跌|估值/.test(text)) return "家庭财产和市场变化引发担忧";
  if (/机器人伴侣|伴侣仅限成人/.test(text)) return "陪伴机器人设置年龄限制，引发边界讨论";
  if (/机器人|智能|AI|自动|工具|短片/.test(text)) return "新工具进入生活后引发边界讨论";
  if (/虚岁|医生/.test(text)) return "年龄说法影响就医沟通，大家开始吐槽";
  if (/智齿|拔/.test(text)) return "拔牙账单和健康选择引发生活吐槽";
  if (/耳机/.test(text)) return "长时间戴耳机的提醒被大家转发";
  if (/虾|运动|健康/.test(text)) return "生活健康提醒被大家转发讨论";
  if (/物欲|花钱|包|消费|买|价格|朋友圈|点赞/.test(text)) return "日常消费和社交习惯引发共鸣";
  if (/文化遗产|手工艺|编织|传统/.test(text)) return "传统手艺怎样走进日常生活引发讨论";
  if (/阿嬷|情书/.test(text)) return "一封写给长辈的信让大家聊起陪伴";
  if (/世界杯开幕|开幕式/.test(text)) return "大型赛事开幕，广场讨论秩序和观赛安排";
  if (/世界杯|赛事|比赛|对阵|首球|八强|冠军|机车/.test(text)) return "大型赛事进展让广场讨论升温";
  if (/说清楚|话说清楚/.test(text)) return "把话说清楚这件小事突然引发共鸣";
  if (/小猫|班味|理解了自己/.test(text)) return "一条生活共鸣让大家开始分享经历";
  if (category === "infrastructure_issue") return "公共服务更新需要大家重新适应";
  if (category === "technology_anxiety") return "新工具改变了大家熟悉的做法";
  if (category === "consumption_trend") return "一股生活消费潮流突然变热";
  if (category === "resource_distribution") return "资源和机会分配方式引发讨论";
  if (category === "platform_governance") return "平台可见度和规则变化引发讨论";
  if (category === "group_panic") return "一条提醒被部分动物理解成危险信号";
  return "一件社区公共事务引发大家讨论";
}

export function localizeNewsTitle(title: string) {
  if (hasChinese(title)) return stripKnownRealNames(title);
  return englishTitleTranslations[title] ?? title;
}

function compactSubject(title: string, category: TopicCategory, seed: number, categoryHint = "") {
  const localized = (hasChinese(title) ? abstractChineseTitle(title, category, categoryHint) : localizeNewsTitle(title))
    .replace(/Anthropic/gi, "模型工坊")
    .replace(/Amazon/gi, "大仓库工坊")
    .replace(/Apple|WWDC|Siri|iOS|macOS|Safari/gi, (match) => {
      const map: Record<string, string> = {
        Apple: "树果工坊",
        WWDC: "开发者会",
        Siri: "语音助手",
        iOS: "口袋镜系统",
        macOS: "桌面树屋系统",
        Safari: "森林浏览器"
      };
      return map[match] ?? "树果工坊";
    })
    .replace(/SpaceX/gi, "发光飞艇工坊")
    .replace(/DAZN|DirecTV Latin America|BBC/gi, "转播棚")
    .replace(/David Beckham|Hollywood|Olivia Rodrigo|Steven Spielberg|Pixar|TRNSMT|Kaytranada|David Hockney|Anish Kapoor|Henry Moore|Lucian Freud/gi, "广场名人")
    .replace(/BMW|F1|Formula 1|勒芒/gi, "松果车队")
    .replace(/苏格兰|海地|巴西|摩洛哥|英格兰|澳大利亚|土耳其|德国|库拉索|荷兰|日本/g, "森林球队")
    .replace(/\bAI\b/gi, "智能工具")
    .replace(/[A-Za-z][A-Za-z0-9&.' -]{1,}/g, "森林作品")
    .replace(/[《》"]/g, "")
    .split(/[。；;]/)[0]
    .trim();
  const trimmed = localized.length > 28 ? `${localized.slice(0, 28)}…` : localized;
  return trimmed || headlineByCategory[category][seed % headlineByCategory[category].length];
}

function hashText(input: string) {
  return input.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function forestHeadlineFromNews(title: string, category: TopicCategory, seed: number, categoryHint = "") {
  const subject = compactSubject(title, category, seed, categoryHint);
  return `${categoryForestPrefix[category]}：${subject}`;
}

function contextualOfficialSummary(title: string, category: TopicCategory, categoryHint = "") {
  const text = `${title} ${categoryHint}`;
  if (/虚岁|年龄|医生|就医|看病|沟通/.test(text)) {
    return "公告只说明一次就医沟通里的年龄说法差异，不代表所有医生或患者都这样。";
  }
  if (/智齿|拔牙|牙|费用|账单/.test(text)) {
    return "这是一条个人就医消费吐槽，不代表所有治疗费用都相同。";
  }
  if (/耳机|听力/.test(text)) {
    return "这是生活习惯提醒，不等于所有耳机使用都会造成问题。";
  }
  if (/机器人伴侣|伴侣仅限成人|陪伴机器人/.test(text)) {
    return "公告说明的是试用边界，不等于陪伴机器已经进入所有家庭。";
  }
  if (/机器人|智能|自动|工具|AI|科技/.test(text)) {
    return "新工具仍在试用，真正影响需要由动物共同观察。";
  }
  return officialByCategory[category];
}

function contextualTags(title: string, category: TopicCategory, categoryHint = "") {
  const text = `${title} ${categoryHint}`;
  if (/虚岁|年龄|医生|就医|看病|沟通/.test(text)) return ["就医沟通", "生活经验", "别急着扩散"];
  if (/智齿|拔牙|牙|费用|账单/.test(text)) return ["健康消费", "费用沟通", "个案不等于全部"];
  if (/耳机|听力/.test(text)) return ["生活提醒", "健康习惯", "别夸大"];
  if (/机器人伴侣|伴侣仅限成人|陪伴机器人/.test(text)) return ["陪伴工具", "年龄边界", "试用"];
  return categoryTags[category];
}

export function adaptNewsToForestTrend(item: RawNewsItem, index: number, dayNumber: number): HeadlineTemplate {
  const category = classifyNewsTopic(item.title, item.categoryHint);
  const seed = hashText(`${item.title}-${dayNumber}-${index}`);
  const anonymizedTitle = hasChinese(item.title) ? abstractChineseTitle(item.title, category, item.categoryHint) : localizeNewsTitle(item.title);
  const forestHeadline = forestHeadlineFromNews(item.title, category, seed, item.categoryHint);
  return {
    id: `forest-${dayNumber}-${index}-${seed}`,
    category,
    realLikeHeadline: anonymizedTitle,
    forestHeadline,
    officialSummary: contextualOfficialSummary(item.title, category, item.categoryHint),
    affectedAnimalIds: animalsByCategory[category],
    emotionalTone: categoryTone[category],
    conflictType:
      category === "resource_distribution"
        ? "resource"
        : category === "platform_governance"
          ? "visibility"
          : category === "celebrity_controversy"
            ? "reputation"
            : category === "technology_anxiety"
              ? "labor"
              : category === "consumption_trend"
                ? "status"
                : category === "group_panic"
                  ? "safety"
                  : category === "infrastructure_issue"
                    ? "access"
                    : "fairness",
    rumorPotential: Math.min(92, 44 + (seed % 38) + (category === "group_panic" ? 12 : 0)),
    panicPotential: Math.min(92, 30 + ((seed >> 2) % 44) + (category === "resource_distribution" ? 10 : 0)),
    cooperationPotential: Math.min(92, 30 + ((seed >> 4) % 48) + (category === "community_fairness" ? 12 : 0)),
    tags: contextualTags(item.title, category, item.categoryHint),
    sourceNews: {
      originalTitle: anonymizedTitle,
      sourceName: item.sourceName,
      publishedAt: item.publishedAt,
      url: item.url,
      region: item.region,
      category: item.categoryHint,
      demoMode: item.id.startsWith("demo-news")
    },
    adaptationNote: `保留真实热搜里的社会结构，去掉真实名称，改写成森林公告栏事件。`,
    educationalAngle: educationalByCategory[category]
  };
}
