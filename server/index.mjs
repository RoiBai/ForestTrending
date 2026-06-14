import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const envFiles = [path.join(cwd, ".env.local"), path.join(cwd, ".env"), path.join(cwd, "..", ".env.local"), path.join(cwd, "..", ".env")];

for (const file of envFiles) {
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index);
    const value = trimmed.slice(index + 1);
    if (!process.env[key]) process.env[key] = value;
  }
}

const port = Number(process.env.PORT || 8789);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(data ? JSON.parse(data) : {}));
    req.on("error", reject);
  });
}

function cleanBaseUrl(url) {
  return (url || "").replace(/\/+$/, "");
}

async function callNewApi(payload) {
  const baseUrl = cleanBaseUrl(process.env.NEWAPI_BASE_URL || process.env.OPENAI_BASE_URL || process.env.VITE_OPENAI_BASE_URL || process.env.VITE_NEWAPI_BASE_URL);
  const apiKey = process.env.NEWAPI_API_KEY || process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY || process.env.VITE_NEWAPI_API_KEY;
  if (!baseUrl || !apiKey) {
    throw new Error("NEWAPI is not configured");
  }

  const models = [
    process.env.NEWAPI_TRENDING_MODEL || process.env.NEWAPI_PHONE_MODEL || "gpt-4.1",
    ...(process.env.NEWAPI_TRENDING_FALLBACK_MODELS || "gpt-4o-mini,gpt-5-mini")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  ];

  const system =
    "你是像素森林热搜游戏的短文案导演。只输出中文短句，不要提到AI、模型、真实政治、战争、国家、真实人物丑闻或创伤新闻。";
  const user = JSON.stringify(payload).slice(0, 5000);
  let lastError;

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user }
          ],
          temperature: 0.8,
          max_tokens: 180
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!response.ok) {
        lastError = new Error(`NewAPI ${response.status}`);
        continue;
      }
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) return { text, model };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("No model returned content");
}

function extractJson(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) throw new Error("Empty AI content");
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced?.[1]?.trim() || trimmed;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("AI content is not JSON");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

async function callAgentDiscussion(payload) {
  const baseUrl = cleanBaseUrl(process.env.NEWAPI_BASE_URL || process.env.OPENAI_BASE_URL || process.env.VITE_OPENAI_BASE_URL || process.env.VITE_NEWAPI_BASE_URL);
  const apiKey = process.env.NEWAPI_API_KEY || process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY || process.env.VITE_NEWAPI_API_KEY;
  if (!baseUrl || !apiKey) {
    throw new Error("NEWAPI is not configured");
  }

  const models = [
    process.env.NEWAPI_AGENT_MODEL || process.env.NEWAPI_TRENDING_MODEL || "gpt-4.1",
    ...(process.env.NEWAPI_AGENT_FALLBACK_MODELS || "gpt-5-mini,gpt-4.1-mini,gpt-4o-mini")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  ];

  const system = [
    "你是《森林热搜 Forest Trending》的AI agent导演。",
    "你要为像素动物社会生成结构化讨论数据，不能输出真实国家、战争、政治人物、真实人物丑闻、暴力犯罪或创伤新闻。",
    "所有内容必须是中文、短句、动物世界语境，像真实社交平台信息传播但安全虚构。",
    "每只动物必须有不同性格，不要重复模板句。",
    "comments 里的 animalId 必须严格来自用户 payload.involvedAnimals 的 id，displayName 使用对应中文名，不能创造新动物或新ID。",
    "所有评论、publicSummary、rumorMutation 都必须紧扣 payload.activeHeadline 的标题、officialSummary、tags 和 currentRumorVersion，不能跳到无关主题。",
    "如果标题或官方公告没有出现某只动物，不要把它写成机构主体。例如不能凭空写“猫头鹰工坊”“松鼠仓库”；不确定时写“工坊”“仓库”“公告栏”或“发布方”。",
    "传闻变形应该是从原公告逐步夸张、误读、错误归因或缺上下文，不要编出和原公告无关的幸运物、医疗、机器人、名人等新主题。",
    "rumorMutation 只能填写错误、夸张、恐慌、归因错误或缺上下文的变形版本；如果是澄清、事实补充、例行说明，必须省略 rumorMutation。",
    "只输出合法JSON，不要Markdown，不要解释。"
  ].join("\n");

  const schemaHint = {
    clusterId: "string",
    animals: ["animal_id"],
    publicSummary: "一句话说明森林当前怎么理解这条公告",
    comments: [
      {
        animalId: "animal_id",
        displayName: "中文名",
        stance: "amplify|doubt|panic|calm|protect|exploit|fact_check|misunderstand|observe",
        text: "8到28个中文字符，角色化发言",
        beliefVersion: "这个动物当前相信的版本",
        emotion: "短情绪词"
      }
    ],
    rumorMutation: {
      newRumor: "可选：如果发生变形，写新传闻",
      causedByAnimalId: "animal_id",
      distortionType: "exaggeration|misattribution|fear|status_game|missing_context"
    },
    metricChanges: {
      trust: 0,
      panic: 0,
      solidarity: 0,
      gossip: 0,
      polarization: 0,
      platformCredibility: 0,
      attentionHeat: 0,
      moderationPressure: 0
    },
    relationshipChanges: [],
    educationalInsight: "一句自然的小提示，不要说教"
  };

  const user = JSON.stringify({ schemaHint, ...payload }).slice(0, 12000);
  let lastError;

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user }
          ],
          temperature: 0.85,
          max_tokens: 900
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!response.ok) {
        lastError = new Error(`NewAPI ${response.status}`);
        continue;
      }
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      const discussion = extractJson(text);
      return { discussion, model };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("No model returned structured discussion");
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.url === "/api/ai/trending" && req.method === "POST") {
    try {
      const payload = await readBody(req);
      const result = await callNewApi(payload);
      sendJson(res, 200, { ok: true, ...result });
    } catch (error) {
      sendJson(res, 200, {
        ok: false,
        error: error instanceof Error ? error.message : "AI request failed"
      });
    }
    return;
  }

  if (req.url === "/api/ai/agent-discussion" && req.method === "POST") {
    try {
      const payload = await readBody(req);
      const result = await callAgentDiscussion(payload);
      sendJson(res, 200, { ok: true, ...result });
    } catch (error) {
      sendJson(res, 200, {
        ok: false,
        error: error instanceof Error ? error.message : "AI discussion request failed"
      });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: "Not found" });
});

server.listen(port, () => {
  console.log(`Forest Trending AI proxy listening on http://localhost:${port}`);
});
