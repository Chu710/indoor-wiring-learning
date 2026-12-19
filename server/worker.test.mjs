// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from './worker.mjs';

const origin = 'https://chu710.github.io';
const request = (body, headers = {}) => new Request('https://example.workers.dev/explain', {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const planRequest = (body) => new Request('https://example.workers.dev/agent/plan', {
  method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const env = () => ({ GEMINI_API_KEY: 'test-key', AI_RATE_LIMITER: { limit: vi.fn().mockResolvedValue({ success: true }) }, AI_GLOBAL_LIMITER: { limit: vi.fn().mockResolvedValue({ success: true }) } });

afterEach(() => vi.unstubAllGlobals());

describe('public Gemini endpoint', () => {
  it('rejects other sites and does not call Gemini', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleRequest(request({ title: 'test', reason: 'test' }, { Origin: 'https://other.example' }), env());
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed input before consuming quota', async () => {
    const bindings = env();
    const response = await handleRequest(request({ title: '', reason: 'test' }), bindings);
    expect(response.status).toBe(400);
    expect(bindings.AI_RATE_LIMITER.limit).not.toHaveBeenCalled();
  });

  it('enforces the rate limit before calling Gemini', async () => {
    const bindings = env();
    bindings.AI_RATE_LIMITER.limit.mockResolvedValue({ success: false });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleRequest(request({ title: '複習學科', reason: '答錯一題' }), bindings);
    expect(response.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stops requests when the shared limit is reached', async () => {
    const bindings = env();
    bindings.AI_GLOBAL_LIMITER.limit.mockResolvedValue({ success: false });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleRequest(request({ title: '複習學科', reason: '答錯一題' }), bindings);
    expect(response.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a short Gemini explanation without exposing the key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '請先複習相關觀念。' }] } }] }), { status: 200 })));
    const response = await handleRequest(request({ title: '複習學科', reason: '答錯一題' }), env());
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    const body = await response.json();
    expect(body.explanation).toBe('請先複習相關觀念。');
    expect(JSON.stringify(body)).not.toContain('test-key');
  });

  it('retries once when the Gemini connection fails temporarily', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError('temporary network failure'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '請先對照官方圖面。' }] } }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleRequest(request({ title: '複習配線', reason: '端子接錯' }), env());
    expect(response.status).toBe(200);
    expect((await response.json()).explanation).toBe('請先對照官方圖面。');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('lets Gemini choose only one of the supplied practice tasks', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"choiceIndex":1,"guidance":"先練習學科錯題，再核對解析。"}' }] } }] }), { status: 200 })));
    const response = await handleRequest(planRequest({ options: [
      { kind: 'practical', title: '第一題接線', reason: '一處錯誤', evidence: 1 },
      { kind: 'theory', title: '學科錯題', reason: '錯了兩次', evidence: 2 },
    ] }), env());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ choiceIndex: 1, guidance: '先練習學科錯題，再核對解析。' });
  });

  it('rejects a fabricated task index from Gemini', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"choiceIndex":5,"guidance":"錯誤選擇"}' }] } }] }), { status: 200 })));
    const response = await handleRequest(planRequest({ options: [{ kind: 'theory', title: '學科', reason: '待練習', evidence: 0 }] }), env());
    expect(response.status).toBe(502);
  });
});
