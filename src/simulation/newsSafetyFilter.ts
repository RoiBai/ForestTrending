import type { RawNewsItem } from "../services/newsService";

const unsafePatterns = [
  /war|terror|attack|mass shooting|shooting|murder|homicide|killed|dead|death toll/i,
  /election|president|prime minister|parliament|senate|campaign|politician/i,
  /court case|trial|lawsuit against private|scandal involving/i,
  /hate speech|ethnic conflict|national conflict|border dispute/i,
  /earthquake deaths|flood deaths|wildfire deaths|fatal/i,
  /战争|恐袭|袭击|凶杀|杀人|死亡|身亡|离世|遇难|伤亡|灾难|去世|悼念|大选|总统|首相|议会|边境|军事|政治|国防|外交|五角大楼/,
  /枪击|爆炸|坠机|地震|洪水|火灾|ICU|器官衰竭|自杀|猝死|毒死|打人|落水|漂到|失联|遗体|绑架|性侵|猥亵|虐待|暴力|被捕|武器/,
  /艾滋|急诊|医院|疾病|感染|抢救|多器官/,
  /出轨|塌房|嫖|丑闻|私生活|绯闻|离婚|婚礼|求婚|怀孕|隐婚|身材|学历|辟谣|恋情|叫本名|被叫本名|本名/,
  /刷礼物|手机壳|太帅了|不会老吗|现任丈夫|结婚原因|档期很空|新规第一人|正面回应/
];

export function isNewsSafeForForest(item: RawNewsItem) {
  return !unsafePatterns.some((pattern) => pattern.test(item.title));
}

export function filterSafeNews(items: RawNewsItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key =
      item.title
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim() || item.id;
    if (!isNewsSafeForForest(item) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
