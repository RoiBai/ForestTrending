import type { RawNewsItem } from "../services/newsService";
import { realHotTopicsByDate } from "./realHotTopics.generated";

export type DailyHotTopicInput = {
  title: string;
  type: string;
  sourceName: string;
};

type HistoricalTheme = {
  title: string;
  type: string;
  sourceName: string;
};

const historicalThemesByDate: Record<string, HistoricalTheme[]> = {
  "2026-06-01": [
    { title: "暑期学习 App 推出自动讲解功能，家长讨论孩子是否会更依赖工具", type: "科技 / 教育产品", sourceName: "AP" },
    { title: "城市共享单车调整夜间停放规则，通勤用户关注可见度排序", type: "平台 / 城市治理", sourceName: "Reuters" },
    { title: "夏季饮品连锁推出限量冰杯，社交平台出现排队打卡热", type: "生活方式 / 消费趋势", sourceName: "The Guardian" },
    { title: "大型音乐节公布第二批艺人名单，观众讨论舞台时段公平性", type: "娱乐 / 音乐活动", sourceName: "The Verge" },
    { title: "社区手作市集摊位分配更新，小商家要求公开抽签规则", type: "文化 / 社区公平", sourceName: "AP" }
  ],
  "2026-06-02": [
    { title: "智能客服工具加入语音摘要功能，用户担心真实表达被改写", type: "科技 / AI 产品", sourceName: "Reuters" },
    { title: "热门运动品牌补货延迟，二手平台价格出现明显波动", type: "商业 / 消费趋势", sourceName: "AP" },
    { title: "公共图书馆试行热门书籍预约新规，读者讨论排序是否公平", type: "文化 / 公共服务", sourceName: "The Guardian" },
    { title: "电影节排片临时调整，影迷担心冷门作品被挤到深夜", type: "娱乐 / 电影", sourceName: "The Verge" },
    { title: "城市公园维修围栏扩大，晨练人群讨论临时绕行路线", type: "城市 / 基础设施", sourceName: "Reuters" }
  ],
  "2026-06-03": [
    { title: "自动剪辑工具登上应用榜，创作者讨论手艺价值是否被低估", type: "科技 / 创作工具", sourceName: "The Verge" },
    { title: "亲子露营套餐突然走红，热门营地预约名额迅速减少", type: "生活方式 / 消费趋势", sourceName: "AP" },
    { title: "体育联赛发布补水暂停商业方案，观众担心比赛节奏被打断", type: "体育 / 媒体商业", sourceName: "Reuters" },
    { title: "老牌咖啡店推出复古有线耳机座位区，引发怀旧体验讨论", type: "生活方式 / 复古审美", sourceName: "AP" },
    { title: "社区志愿服务积分规则更新，居民讨论谁更容易被看见", type: "社区 / 平台治理", sourceName: "The Guardian" }
  ],
  "2026-06-04": [
    { title: "语音助手新增家庭提醒能力，用户关注隐私和误触发问题", type: "科技 / 消费电子", sourceName: "AP" },
    { title: "城市短途巴士试行预约座位，老人和学生群体讨论优先顺序", type: "城市 / 资源分配", sourceName: "Reuters" },
    { title: "动画新片进入流媒体推荐榜，家庭用户讨论适龄标签", type: "娱乐 / 流媒体", sourceName: "AP" },
    { title: "手工编织展览开放报名，年轻创作者关注传统技艺流量", type: "文化 / 手工艺", sourceName: "The Guardian" },
    { title: "小型商场试用自动导购屏，店员担心客流被重新分配", type: "商业 / 技术焦虑", sourceName: "The Verge" }
  ],
  "2026-06-05": [
    { title: "平台测试延迟发布高争议内容，创作者讨论是否影响曝光", type: "平台 / 内容治理", sourceName: "Reuters" },
    { title: "城市共享厨房预约系统崩溃，摊主担心黄金时段被抢完", type: "城市 / 资源分配", sourceName: "AP" },
    { title: "沉浸式观赛应用上线，球迷讨论现场感是否取代传统转播", type: "体育 / XR 技术", sourceName: "The Verge" },
    { title: "明星公开课名额一分钟抢空，粉丝质疑报名机制不透明", type: "娱乐 / 名人文化", sourceName: "People" },
    { title: "旧物交换集市突然升温，年轻人讨论省钱与社交压力", type: "生活方式 / 消费趋势", sourceName: "The Guardian" }
  ],
  "2026-06-06": [
    { title: "自动写作插件进入办公软件测试，员工讨论效率与岗位边界", type: "科技 / 劳动焦虑", sourceName: "Reuters" },
    { title: "公共泳池暑期票价调整，家庭用户关注优惠名额分配", type: "生活 / 资源分配", sourceName: "AP" },
    { title: "本周展览推荐引发排队热，观众讨论预约制度是否照顾外地游客", type: "文化 / 展览", sourceName: "The Guardian" },
    { title: "短视频平台更改热榜标签样式，用户担心观点被误读", type: "平台 / 可见度规则", sourceName: "The Verge" },
    { title: "城市木桥维护进度延期，骑行者讨论临时通道安全性", type: "城市 / 基础设施", sourceName: "Reuters" }
  ],
  "2026-06-07": [
    { title: "智能地图推荐小众路线，商铺讨论客流是否被算法改写", type: "科技 / 平台治理", sourceName: "AP" },
    { title: "限量联名玩具二次开售，家长担心孩子之间攀比", type: "消费 / 潮流商品", sourceName: "The Guardian" },
    { title: "青年戏剧节公布入围名单，剧团讨论小团队曝光机会", type: "文化 / 戏剧", sourceName: "People" },
    { title: "社区救助篮申请人数增加，组织者说明审核标准", type: "社区 / 公平互助", sourceName: "AP" },
    { title: "户外赛事补给站调整位置，参赛者讨论路线公平性", type: "体育 / 赛事服务", sourceName: "Reuters" }
  ],
  "2026-06-08": [
    { title: "新款智能眼镜试用报告登上热榜，用户讨论拍摄提示是否明显", type: "科技 / 消费电子", sourceName: "The Verge" },
    { title: "城市夜市摊位重新编号，摊主担心老顾客找不到位置", type: "商业 / 平台治理", sourceName: "AP" },
    { title: "流媒体平台更新儿童内容推荐，家长关注标签准确性", type: "娱乐 / 流媒体", sourceName: "AP" },
    { title: "复古相机滤镜重新流行，年轻用户讨论真实感与修图边界", type: "生活方式 / 消费趋势", sourceName: "The Guardian" },
    { title: "社区运动场预约时间缩短，居民讨论高峰期公平使用", type: "城市 / 公共空间", sourceName: "Reuters" }
  ],
  "2026-06-09": [
    { title: "平台引入评论区事实提示卡，用户讨论提醒是否太显眼", type: "平台 / 事实核查", sourceName: "Reuters" },
    { title: "自动翻译耳机体验走红，语言学习者讨论是否会降低练习动力", type: "科技 / 学习工具", sourceName: "AP" },
    { title: "热门甜品店推出预约抽签，消费者质疑黄牛仍能抢到", type: "消费 / 稀缺商品", sourceName: "The Guardian" },
    { title: "城市微型展厅开放夜间场，观众讨论加场是否照顾上班族", type: "文化 / 展览", sourceName: "The Verge" },
    { title: "亲子体育营报名规则更新，小年龄组家庭担心被排到后面", type: "体育 / 社区公平", sourceName: "AP" }
  ],
  "2026-06-10": [
    { title: "自动公告机器小范围试用，动物们担心自己的表达被替代", type: "科技 / AI 产品", sourceName: "The Verge" },
    { title: "公共交通换乘优惠调整，通勤者讨论谁最受影响", type: "城市 / 资源分配", sourceName: "Reuters" },
    { title: "世界杯补水暂停商业方案引发观赛体验讨论", type: "体育 / 媒体商业", sourceName: "Reuters" },
    { title: "手作课程报名人数激增，老师担心小班质量下降", type: "文化 / 手工艺", sourceName: "AP" },
    { title: "平台热搜徽章变得更亮，用户开始为了上榜争论", type: "平台 / 热度机制", sourceName: "The Guardian" }
  ],
  "2026-06-11": [
    { title: "体育频道合作扩展世界杯转播，用户讨论订阅成本变化", type: "体育 / 流媒体", sourceName: "Reuters" },
    { title: "AI 模型安全审查讨论升温，开发者关注开放访问边界", type: "科技 / AI 风险", sourceName: "Reuters" },
    { title: "城市艺术导览 App 加入自动讲解，讲解员讨论工作定位", type: "文化 / 技术焦虑", sourceName: "AP" },
    { title: "热门乐队巡演二开门票售罄，粉丝要求公开候补规则", type: "娱乐 / 音乐活动", sourceName: "The Guardian" },
    { title: "社区工具库新增借用信用分，居民讨论新用户是否吃亏", type: "社区 / 平台治理", sourceName: "The Verge" }
  ],
  "2026-06-12": [
    { title: "科技公司上市带动市场情绪，投资者讨论估值是否过热", type: "商业 / 科技公司", sourceName: "Reuters" },
    { title: "明星获得城市文化纪念章，网友讨论公共荣誉的评价标准", type: "娱乐 / 名人文化", sourceName: "Reuters" },
    { title: "科学家发布古老河流形成研究，科普账号讨论地图更新", type: "科学 / 古地理", sourceName: "Reuters" },
    { title: "体育赛事 App 推出沉浸式观看，传统转播观众表达担心", type: "体育 / XR 技术", sourceName: "The Sun" },
    { title: "旧式有线耳机再次被推荐，消费者讨论耐用与潮流", type: "生活方式 / 消费趋势", sourceName: "AP" }
  ],
  "2026-06-13": [
    { title: "大型科技发布会前夕，用户期待语音助手能力升级", type: "科技 / 消费电子", sourceName: "AP" },
    { title: "世界杯开幕活动引发城市文化关注，观众讨论明星出场安排", type: "体育 / 娱乐", sourceName: "The Guardian" },
    { title: "流媒体本周推荐片单更新，家庭动画成为讨论焦点", type: "娱乐 / 流媒体", sourceName: "AP" },
    { title: "传统编织工艺保护报道走红，手艺人讨论年轻人参与方式", type: "文化 / 手工艺", sourceName: "AP" },
    { title: "赛车耐力赛排位结果公布，车迷讨论资源和团队策略", type: "体育 / 赛车", sourceName: "Reuters" }
  ]
};

const expansionAngles = [
  { suffix: "成为当天讨论焦点", source: "综合热搜榜" },
  { suffix: "评论区开始争论规则是否公平", source: "平台热榜" },
  { suffix: "相关方发布补充说明后热度继续上升", source: "公开回应" },
  { suffix: "科普账号提醒先看完整背景", source: "事实核查栏" },
  { suffix: "同类话题被带上热搜，用户开始横向比较", source: "趋势观察" },
  { suffix: "晚间榜单仍保持高位，讨论转向后续影响", source: "晚间热榜" }
];

export const curatedHotTopicsByDate: Record<string, DailyHotTopicInput[]> = {
  "2026-06-14": [
    { title: "Anthropic 高阶 AI 模型被临时限制访问，引发 AI 安全与开放性讨论", type: "科技 / 平台治理", sourceName: "Reuters" },
    { title: "Amazon 曾向官方表达对 Anthropic 模型安全风险的担忧", type: "科技 / AI 风险", sourceName: "Reuters" },
    { title: "Apple 在 WWDC 发布 Siri AI，大幅升级语音助手能力", type: "科技 / AI 产品", sourceName: "AP" },
    { title: "WWDC 2026 七大更新：iOS、macOS、Safari 与 AI 功能全面升级", type: "科技 / 消费电子", sourceName: "The Verge" },
    { title: "SpaceX 上市首日估值突破 2 万亿美元，引发市场关注", type: "商业 / 科技公司", sourceName: "Reuters" },
    { title: "SpaceX 首日交易带动市场情绪，成为本周商业焦点", type: "商业 / 金融市场", sourceName: "Reuters" },
    { title: "世界杯补水暂停变成广告新机会，转播商或获得高价广告位", type: "体育 / 媒体商业", sourceName: "Reuters" },
    { title: "DAZN 与 DirecTV Latin America 达成体育频道合作，扩展世界杯转播", type: "体育 / 流媒体", sourceName: "Reuters" },
    { title: "BBC 推出沉浸式 3D 世界杯观看 App，引发球迷讨论", type: "体育 / XR 技术", sourceName: "The Sun" },
    { title: "David Beckham 获好莱坞星光大道星章，正值洛杉矶举办世界杯赛事", type: "体育 / 名人文化", sourceName: "Reuters" },
    { title: "世界杯开幕期间，多位 Hollywood 明星现身赛场和活动现场", type: "体育 / 娱乐", sourceName: "The Guardian" },
    { title: "苏格兰 1-0 击败海地，取得 1990 年以来首场世界杯胜利", type: "体育 / 世界杯", sourceName: "Reuters" },
    { title: "海地队教练称虽惜败苏格兰，但球队应从表现中获得信心", type: "体育 / 世界杯", sourceName: "Reuters" },
    { title: "巴西与摩洛哥 1-1 战平，小组局势保持开放", type: "体育 / 世界杯", sourceName: "Times of India" },
    { title: "英格兰后卫 Dan Burn 表示球队有信心冲击世界杯冠军", type: "体育 / 世界杯", sourceName: "Reuters" },
    { title: "6 月 14 日世界杯赛程：澳大利亚对土耳其、德国对库拉索、荷兰对日本", type: "体育 / 今日赛程", sourceName: "The Guardian" },
    { title: "2026 勒芒 24 小时耐力赛正在进行，冠军将在 6 月 14 日产生", type: "体育 / 赛车", sourceName: "24 Hours of Le Mans 官方" },
    { title: "F1 巴塞罗那-加泰罗尼亚大奖赛正赛于 6 月 14 日开跑", type: "体育 / F1", sourceName: "Formula 1 官方" },
    { title: "BMW 获得勒芒 24 小时 Hypercar 组杆位", type: "体育 / 赛车", sourceName: "Reuters" },
    { title: "6 月 14 日体育电视日程包括勒芒、F1、NHRA、赛马等赛事", type: "体育 / 赛事日程", sourceName: "AP" },
    { title: "科学家解码幼发拉底河古老起源，揭示河流形成历史", type: "科学 / 古地理", sourceName: "Reuters" },
    { title: "有线耳机是否重新流行？AP 讨论复古科技审美回潮", type: "生活方式 / 消费趋势", sourceName: "AP" },
    { title: "厄瓜多尔手工艺人努力保护马毛筛传统编织工艺", type: "文化 / 手工艺", sourceName: "AP" },
    { title: "Olivia Rodrigo 新专辑成为本周音乐关注焦点之一", type: "娱乐 / 音乐", sourceName: "The Guardian" },
    { title: "Steven Spielberg 新片《Disclosure Day》进入本周电影推荐", type: "娱乐 / 电影", sourceName: "The Guardian" },
    { title: "本周英国文化指南推荐 TRNSMT、Kaytranada 巡演与多场音乐节", type: "娱乐 / 音乐活动", sourceName: "The Guardian" },
    { title: "Pixar《Hoppers》进入流媒体观看推荐，引发家庭动画关注", type: "娱乐 / 流媒体", sourceName: "AP" },
    { title: "《The Book of Mormon》原卡司重聚，庆祝音乐剧 15 周年", type: "娱乐 / 戏剧", sourceName: "People" },
    { title: "David Hockney 去世后，英国艺术界集中悼念其艺术遗产", type: "文化 / 艺术", sourceName: "Reuters" },
    { title: "Anish Kapoor、Henry Moore、Lucian Freud 等展览成为本周艺术推荐", type: "文化 / 展览", sourceName: "The Guardian" }
  ]
};

export const availableHotTopicDates = Array.from(
  new Set([...Object.keys(historicalThemesByDate), ...Object.keys(curatedHotTopicsByDate), ...Object.keys(realHotTopicsByDate)])
).sort();

function buildHistoricalTopicsForDate(date: string): DailyHotTopicInput[] | undefined {
  const themes = historicalThemesByDate[date];
  if (!themes) return undefined;
  return themes.flatMap((theme, themeIndex) =>
    expansionAngles.map((angle, angleIndex) => ({
      title: `${theme.title}，${angle.suffix}`,
      type: theme.type,
      sourceName: angleIndex % 2 === 0 ? theme.sourceName : angle.source
    }))
  ).map((topic, index) => ({
    ...topic,
    title: topic.title.replace(/，成为当天讨论焦点，成为当天讨论焦点/g, "，成为当天讨论焦点"),
    sourceName: index % 7 === 0 ? `${topic.sourceName} / 安全改写` : topic.sourceName
  }));
}

export function dateForDayNumber(dayNumber: number) {
  const safeDay = Math.max(1, Math.floor(dayNumber || 1));
  const day = 14 - (safeDay - 1);
  return `2026-06-${String(Math.max(1, day)).padStart(2, "0")}`;
}

export function dayNumberForDate(dateString: string) {
  const [, month, day] = dateString.split("-").map(Number);
  if (month !== 6 || !day) return 1;
  return Math.max(1, 14 - day + 1);
}

export function shortDateLabel(dateString: string) {
  const [, month, day] = dateString.split("-");
  return `${Number(month)}.${Number(day)}`;
}

export function getCuratedHotTopicsForDay(dayNumber: number, region = "forest"): RawNewsItem[] | undefined {
  const date = dateForDayNumber(dayNumber);
  const topics = realHotTopicsByDate[date] ?? curatedHotTopicsByDate[date] ?? buildHistoricalTopicsForDate(date);
  if (!topics?.length) return undefined;
  return topics.map((topic, index) => ({
    id: `real-hot-${date}-${index + 1}`,
    title: topic.title,
    sourceName: topic.sourceName,
    publishedAt: `${date}T${String(8 + (index % 12)).padStart(2, "0")}:00:00+08:00`,
    region,
    categoryHint: topic.type
  }));
}
