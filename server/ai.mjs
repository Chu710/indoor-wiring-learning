import { createServer } from 'node:http';

const host = '127.0.0.1';
const port = 8787;
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

createServer(async (request, response) => {
  const origin = request.headers.origin ?? '';
  const allowed = /^http:\/\/127\.0\.0\.1:517\d$/.test(origin) || /^http:\/\/localhost:517\d$/.test(origin);
  if (!allowed) { response.writeHead(403).end('Forbidden'); return; }
  response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Vary', 'Origin');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method === 'OPTIONS') { response.writeHead(204).end(); return; }
  if (request.method !== 'POST' || request.url !== '/explain') { response.writeHead(404).end(JSON.stringify({ error: '找不到服務' })); return; }
  if (!process.env.GEMINI_API_KEY) { response.writeHead(503).end(JSON.stringify({ error: '尚未設定 GEMINI_API_KEY' })); return; }
  try {
    let raw = '';
    for await (const chunk of request) {
      raw += chunk;
      if (raw.length > 4000) throw new Error('資料過長');
    }
    const input = JSON.parse(raw);
    if (typeof input.title !== 'string' || typeof input.reason !== 'string' || input.title.length > 200 || input.reason.length > 1000) throw new Error('資料格式不正確');
    const api = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: '你是室內配線丙級練習網站的中文學習助理。只根據提供的練習建議，寫一段不超過100字的複習說明。不要編造端子號、實體接線操作或宣稱已完成安全驗證。提醒以官方圖面與現場器材核對。' }] },
        contents: [{ role: 'user', parts: [{ text: `練習建議：${input.title}\n網站統計原因：${input.reason}` }] }],
        generationConfig: { maxOutputTokens: 300 },
      }),
    });
    if (!api.ok) { response.writeHead(api.status === 429 ? 429 : 502).end(JSON.stringify({ error: api.status === 429 ? 'Gemini 免費額度或速率限制已達上限，稍後再試。' : `Gemini 暫時無法使用（${api.status}）` })); return; }
    const data = await api.json();
    const explanation = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('\n').trim();
    if (!explanation) { response.writeHead(502).end(JSON.stringify({ error: '模型沒有傳回說明' })); return; }
    response.writeHead(200).end(JSON.stringify({ explanation }));
  } catch (error) {
    response.writeHead(400).end(JSON.stringify({ error: error instanceof Error ? error.message : '處理失敗' }));
  }
}).listen(port, host, () => console.log(`本機 AI 解說服務：http://${host}:${port}`));
