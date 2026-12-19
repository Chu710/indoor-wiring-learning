const siteOrigin = 'https://chu710.github.io';
const localOrigins = /^http:\/\/(127\.0\.0\.1|localhost):517\d$/;
const model = 'gemini-3.5-flash-lite';

function json(body, status, origin = '') {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers.Vary = 'Origin';
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export async function handleRequest(request, env) {
  const origin = request.headers.get('Origin') ?? '';
  if (origin !== siteOrigin && !localOrigins.test(origin)) return json({ error: '不允許此網站使用解說服務。' }, 403);
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '3600',
      Vary: 'Origin',
    } });
  }
  const path = new URL(request.url).pathname;
  const planning = path === '/agent/plan';
  if (request.method !== 'POST' || (!planning && path !== '/explain')) return json({ error: '找不到服務。' }, 404, origin);
  if (!env.GEMINI_API_KEY) return json({ error: '雲端解說服務尚未設定。' }, 503, origin);
  if (!env.AI_RATE_LIMITER || !env.AI_GLOBAL_LIMITER) return json({ error: '雲端解說服務暫時不可用。' }, 503, origin);

  let input;
  try {
    if (Number(request.headers.get('Content-Length')) > 4000) return json({ error: '資料過長。' }, 413, origin);
    const raw = await request.text();
    if (raw.length > 4000) return json({ error: '資料過長。' }, 413, origin);
    input = JSON.parse(raw);
    const valid = planning
      ? Array.isArray(input.options) && input.options.length >= 1 && input.options.length <= 3 && input.options.every((item) =>
        item && ['practical', 'theory', 'exam'].includes(item.kind) && typeof item.title === 'string' && item.title.trim() && item.title.length <= 200 && typeof item.reason === 'string' && item.reason.trim() && item.reason.length <= 1000 && Number.isInteger(item.evidence) && item.evidence >= 0 && item.evidence <= 1000)
      : typeof input.title === 'string' && typeof input.reason === 'string' && input.title.trim() && input.reason.trim() && input.title.length <= 200 && input.reason.length <= 1000;
    if (!valid) {
      return json({ error: '資料格式不正確。' }, 400, origin);
    }
  } catch {
    return json({ error: '資料格式不正確。' }, 400, origin);
  }

  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const limit = await env.AI_RATE_LIMITER.limit({ key: `gemini:${ip}` });
  if (!limit.success) return json({ error: '操作太頻繁，請稍後再試。' }, 429, origin);
  const globalLimit = await env.AI_GLOBAL_LIMITER.limit({ key: 'gemini:all' });
  if (!globalLimit.success) return json({ error: '目前使用人數較多，請稍後再試。' }, 429, origin);

  try {
    let api;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        api = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify(planning ? {
            systemInstruction: { parts: [{ text: '你是室內配線丙級網站的學習規劃助教。根據候選練習的錯誤次數與說明，選一個最值得先做的練習。只回 JSON：choiceIndex 為候選陣列的 0 起始索引，guidance 為不超過 100 字的繁體中文複習引導。只能選現有候選，不得編造端子號、實體接線或聲稱已驗證安全；提醒核對官方圖面與現場器材。' }] },
            contents: [{ role: 'user', parts: [{ text: JSON.stringify(input.options) }] }],
            generationConfig: { maxOutputTokens: 250, responseMimeType: 'application/json' },
          } : {
            systemInstruction: { parts: [{ text: '你是室內配線丙級練習網站的中文學習助理。只根據提供的練習建議，寫一段不超過100字的複習說明。不要編造端子號、實體接線操作或宣稱已完成安全驗證。提醒以官方圖面與現場器材核對。' }] },
            contents: [{ role: 'user', parts: [{ text: `練習建議：${input.title}\n網站統計原因：${input.reason}` }] }],
            generationConfig: { maxOutputTokens: 300 },
          }),
          signal: AbortSignal.timeout(15000),
        });
        break;
      } catch (error) {
        if (attempt === 1) throw error;
      }
    }
    if (api.status === 429) return json({ error: 'Gemini 免費額度已達上限，請稍後再試。' }, 429, origin);
    if (!api.ok) return json({ error: 'Gemini 暫時無法使用。' }, 502, origin);
    const data = await api.json();
    const explanation = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('\n').trim();
    if (!explanation) return json({ error: 'Gemini 沒有傳回解說。' }, 502, origin);
    if (planning) {
      let plan;
      try { plan = JSON.parse(explanation); } catch { return json({ error: '無法判讀 AI 規劃結果。' }, 502, origin); }
      if (!Number.isInteger(plan.choiceIndex) || plan.choiceIndex < 0 || plan.choiceIndex >= input.options.length || typeof plan.guidance !== 'string' || !plan.guidance.trim() || plan.guidance.length > 400) {
        return json({ error: 'AI 規劃結果不符合練習項目。' }, 502, origin);
      }
      return json({ choiceIndex: plan.choiceIndex, guidance: plan.guidance.trim() }, 200, origin);
    }
    return json({ explanation }, 200, origin);
  } catch {
    return json({ error: 'AI 教學服務連線暫時不穩，請稍後再試。' }, 502, origin);
  }
}

export default { fetch: handleRequest };
