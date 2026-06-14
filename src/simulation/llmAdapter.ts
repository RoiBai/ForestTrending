export type TrendingAiPurpose = "objective" | "reaction" | "summary" | "consequence";

export async function requestTrendingAiText(
  purpose: TrendingAiPurpose,
  payload: Record<string, unknown>,
  temporaryText: string,
  timeoutMs = 2200
) {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch("/api/ai/trending", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose, ...payload }),
      signal: controller.signal
    });
    window.clearTimeout(timer);
    if (!response.ok) return temporaryText;
    const data = (await response.json()) as { ok?: boolean; text?: string };
    if (!data.ok) return temporaryText;
    const text = data.text?.trim();
    if (!text) return temporaryText;
    return text.length > 90 ? `${text.slice(0, 88)}…` : text;
  } catch {
    return temporaryText;
  }
}
