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
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/explain') return json({ error: '找不到服務。' }, 404, origin);
  if (!env.GEMINI_API_KEY) return json({ error: '雲端解說服務尚未設定。' }, 503, origin);
  if (!env.AI_RATE_LIMITER || !env.AI_GLOBAL_LIMITER) return json({ error: '雲端解說服務暫時不可用。' }, 503, origin);

  let input;
  try {
    if (Number(request.headers.get('Content-Length')) > 4000) return json({ error: '資料過長。' }, 413, origin);
    const raw = await request.text();
    if (raw.length > 4000) return json({ error: '資料過長。' }, 413, origin);
    input = JSON.parse(raw);
    if (typeof input.title !== 'string' || typeof input.reason !== 'string' || !input.title.trim() || !input.reason.trim() || input.title.length > 200 || input.reason.length > 1000) {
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
          body: JSON.stringify({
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
    return json({ explanation }, 200, origin);
  } catch {
    return json({ error: 'AI 教學服務連線暫時不穩，請稍後再試。' }, 502, origin);
  }
}

export default { fetch: handleRequest };
