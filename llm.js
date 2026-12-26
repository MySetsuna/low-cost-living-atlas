// Atlas LLM client: bring-your-own-key, browser-direct.
// Providers are presets only — provider/protocol/baseUrl/model are all
// user-editable. Key lives in localStorage ('atlas.llm') on this device
// only; it is sent solely to the base URL the user configured.
(function (root) {
'use strict';
var PROTOCOLS = [
  { id: 'openai', label: 'OpenAI Chat Completions' },
  { id: 'anthropic', label: 'Anthropic Messages' },
  { id: 'gemini', label: 'Gemini generateContent' }
];
var PROVIDERS = [
  { id: 'openai', label: 'OpenAI', protocol: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', cors: 'ok' },
  { id: 'anthropic', label: 'Anthropic Claude', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-5', cors: 'ok' },
  { id: 'gemini', label: 'Google Gemini', protocol: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.0-flash', cors: 'ok' },
  { id: 'deepseek', label: 'DeepSeek', protocol: 'openai', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', cors: 'maybe' },
  { id: 'qwen', label: '通义千问 Qwen', protocol: 'openai', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', cors: 'maybe' },
  { id: 'kimi', label: 'Kimi (Moonshot)', protocol: 'openai', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', cors: 'maybe' },
  { id: 'zhipu', label: '智谱 GLM', protocol: 'openai', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', cors: 'maybe' },
  { id: 'openrouter', label: 'OpenRouter', protocol: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', cors: 'ok' },
  { id: 'custom', label: '自定义 OpenAI 兼容 / Custom', protocol: 'openai', baseUrl: '', model: '', cors: 'maybe' }
];
var LS = 'atlas.llm';
function storage() { try { return root.localStorage; } catch (e) { return null; } }
function preset(id) { return PROVIDERS.find(function (p) { return p.id === id; }) || PROVIDERS[0]; }
function getConfig() {
  var cfg = null, st = storage();
  try { cfg = JSON.parse(st && st.getItem(LS)); } catch (e) {}
  if (!cfg || typeof cfg !== 'object') {
    // migrate legacy key saved by game.js (atlasGameV3.llm.key)
    var legacyKey = '';
    try { var g = JSON.parse(st && st.getItem('atlasGameV3')); if (g && g.llm && g.llm.key) legacyKey = g.llm.key; } catch (e) {}
    cfg = { provider: 'openai', protocol: 'openai', baseUrl: preset('openai').baseUrl, model: preset('openai').model, key: legacyKey };
  }
  cfg.provider = cfg.provider || 'custom';
  cfg.protocol = PROTOCOLS.some(function (p) { return p.id === cfg.protocol; }) ? cfg.protocol : 'openai';
  cfg.baseUrl = String(cfg.baseUrl || '').trim();
  cfg.model = String(cfg.model || '').trim();
  cfg.key = String(cfg.key || '');
  return cfg;
}
function saveConfig(cfg) {
  var st = storage(); if (st) try { st.setItem(LS, JSON.stringify(cfg)); } catch (e) {}
  // keep legacy game store in sync so older code paths see the key
  try {
    if (root.AtlasGame && root.AtlasGame.S) { root.AtlasGame.S.llm = root.AtlasGame.S.llm || {}; root.AtlasGame.S.llm.key = cfg.key; root.AtlasGame.save(); }
  } catch (e) {}
  return cfg;
}
function hasKey(cfg) { cfg = cfg || getConfig(); return !!(cfg.key && cfg.baseUrl && cfg.model); }

// Build {url, headers, body} for one chat turn. messages: [{role,content}]
// with roles system/user/assistant. Pure function — unit-testable.
function buildRequest(cfg, messages, opts) {
  opts = opts || {};
  var base = String(cfg.baseUrl || '').replace(/\/+$/, '');
  var maxTokens = opts.maxTokens || 800;
  var temperature = opts.temperature == null ? 0.7 : opts.temperature;
  if (cfg.protocol === 'anthropic') {
    var system = messages.filter(function (m) { return m.role === 'system'; }).map(function (m) { return m.content; }).join('\n');
    var msgs = messages.filter(function (m) { return m.role !== 'system'; })
      .map(function (m) { return { role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }; });
    if (!msgs.length) msgs = [{ role: 'user', content: 'Hello' }];
    var body = { model: cfg.model, max_tokens: maxTokens, temperature: temperature, messages: msgs };
    if (system) body.system = system;
    return {
      url: base + '/v1/messages',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cfg.key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: body
    };
  }
  if (cfg.protocol === 'gemini') {
    var sys = messages.filter(function (m) { return m.role === 'system'; }).map(function (m) { return m.content; }).join('\n');
    var contents = messages.filter(function (m) { return m.role !== 'system'; })
      .map(function (m) { return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }; });
    if (!contents.length) contents = [{ role: 'user', parts: [{ text: 'Hello' }] }];
    var gbody = { contents: contents, generationConfig: { temperature: temperature, maxOutputTokens: maxTokens } };
    if (sys) gbody.systemInstruction = { parts: [{ text: sys }] };
    return {
      url: base + '/models/' + encodeURIComponent(cfg.model) + ':generateContent',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.key },
      body: gbody
    };
  }
  // openai-compatible (default)
  return {
    url: base + '/chat/completions',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key },
    body: { model: cfg.model, messages: messages, temperature: temperature, max_tokens: maxTokens }
  };
}
function parseResponse(cfg, j) {
  if (!j || typeof j !== 'object') return null;
  if (cfg.protocol === 'anthropic') {
    if (Array.isArray(j.content)) return j.content.filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('') || null;
    return null;
  }
  if (cfg.protocol === 'gemini') {
    var cand = j.candidates && j.candidates[0];
    var parts = cand && cand.content && cand.content.parts;
    if (Array.isArray(parts)) return parts.map(function (p) { return p.text || ''; }).join('') || null;
    return null;
  }
  var choice = j.choices && j.choices[0];
  return (choice && choice.message && choice.message.content) || null;
}
function errorText(status, j, raw) {
  var msg = '';
  if (j && typeof j === 'object') {
    msg = (j.error && (j.error.message || j.error.type || j.error.code)) || j.message || '';
  }
  if (!msg && raw) msg = String(raw).slice(0, 200);
  return 'HTTP ' + status + (msg ? ': ' + msg : '');
}
// Real request. Resolves {ok:true,text} or {ok:false,error,kind}
// kind: 'config' | 'http' | 'network' (likely CORS) | 'parse'
async function chat(messages, opts) {
  opts = opts || {};
  var cfg = opts.config || getConfig();
  if (!cfg.key) return { ok: false, kind: 'config', error: 'no-key' };
  if (!cfg.baseUrl) return { ok: false, kind: 'config', error: 'no-base-url' };
  if (!cfg.model) return { ok: false, kind: 'config', error: 'no-model' };
  var req = buildRequest(cfg, messages, opts);
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, opts.timeoutMs || 60000) : null;
  try {
    var r = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body), signal: ctrl ? ctrl.signal : undefined });
    var raw = await r.text();
    var j = null; try { j = JSON.parse(raw); } catch (e) {}
    if (!r.ok) return { ok: false, kind: 'http', status: r.status, error: errorText(r.status, j, raw) };
    var text = parseResponse(cfg, j);
    if (!text) return { ok: false, kind: 'parse', error: 'empty/unrecognized response: ' + String(raw).slice(0, 200) };
    return { ok: true, text: text };
  } catch (e) {
    var aborted = e && (e.name === 'AbortError');
    return { ok: false, kind: 'network', error: aborted ? 'timeout' : String((e && e.message) || e) };
  } finally { if (timer) clearTimeout(timer); }
}
async function testConnection(cfg) {
  var t0 = Date.now();
  var res = await chat([{ role: 'user', content: 'Reply with exactly: OK' }], { config: cfg, maxTokens: 16, temperature: 0, timeoutMs: 30000 });
  res.ms = Date.now() - t0;
  return res;
}
var api = { PROVIDERS: PROVIDERS, PROTOCOLS: PROTOCOLS, preset: preset, getConfig: getConfig, saveConfig: saveConfig, hasKey: hasKey, buildRequest: buildRequest, parseResponse: parseResponse, chat: chat, testConnection: testConnection };
root.AtlasLLM = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
