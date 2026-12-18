/**
 * ZTE U30Pro 高级后台控制 APP - 本地代理服务
 * 将浏览器的请求签名并转发到设备 192.168.0.1:2333 的 UFI-TOOLS 后台
 */
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ---------- 配置 ----------
const DEVICE_HOST = process.env.UFI_HOST || '192.168.0.1';
const DEVICE_PORT = process.env.UFI_PORT || '2333';
const DEVICE_PASSWORD = process.env.UFI_PASSWORD || 'admin';
const LISTEN_PORT = process.env.PORT || 7788;
const BASE = `http://${DEVICE_HOST}:${DEVICE_PORT}`;

// ---------- 签名算法 (来自设备 ufi-tools-web) ----------
const SIGN_SECRET = 'minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const sha256hex = (data) => crypto.createHash('sha256').update(data).digest('hex');

function kanoSign(method, pathname, timestamp) {
  const msg = 'minikano' + method.toUpperCase() + pathname + timestamp;
  const hmac = crypto.createHmac('md5', SIGN_SECRET).update(msg).digest();
  const half = hmac.length / 2;
  const a = crypto.createHash('sha256').update(hmac.slice(0, half)).digest();
  const b = crypto.createHash('sha256').update(hmac.slice(half)).digest();
  return crypto.createHash('sha256').update(Buffer.concat([a, b])).digest('hex');
}

const AUTH_TOKEN = sha256hex(DEVICE_PASSWORD).toLowerCase();

// ---------- 缓存 ----------
let cookie = '';           // kano-cookie / JSESSIONID
let adCache = null;        // { value, ts }

async function signedFetch(apiPath, { method = 'GET', body, json = false, headers = {}, useCookie = true, useAuth = true } = {}) {
  const t = String(Date.now());
  const pathname = apiPath.split('?')[0];
  const h = {
    'kano-t': t,
    'kano-sign': kanoSign(method, pathname, t),
    ...headers,
  };
  if (useAuth) h['authorization'] = AUTH_TOKEN;
  if (useCookie && cookie) h['Cookie'] = cookie;
  if (body !== undefined) {
    if (json) {
      h['Content-Type'] = 'application/json';
    } else {
      h['Content-Type'] = 'application/x-www-form-urlencoded';
    }
  }
  const opts = { method, headers: h };
  if (body !== undefined) opts.body = json ? JSON.stringify(body) : new URLSearchParams(body).toString();
  const resp = await fetch(BASE + apiPath, opts);
  const kc = resp.headers.get('kano-cookie');
  if (kc) cookie = kc.split(';')[0];
  return resp;
}

async function getJson(apiPath, opts) {
  const r = await signedFetch(apiPath, opts);
  const txt = await r.text();
  if (!txt) return { status: r.status, data: {} };
  try { return { status: r.status, data: JSON.parse(txt) }; }
  catch { return { status: r.status, data: { raw: txt } }; }
}

// 获取 AD 令牌 (设置类命令必需)
async function getAD() {
  if (adCache && Date.now() - adCache.ts < 60000) return adCache.value;
  const ver = await getJson('/api/goform/goform_get_cmd_process?isTest=false&cmd=wa_inner_version,cr_version&_=' + Date.now());
  const rd = await getJson('/api/goform/goform_get_cmd_process?isTest=false&cmd=RD&_=' + Date.now());
  if (!ver.data.wa_inner_version || !rd.data.RD) throw new Error('无法获取版本信息或 RD');
  const ad = sha256hex(sha256hex(ver.data.wa_inner_version + ver.data.cr_version) + rd.data.RD);
  adCache = { value: ad, ts: Date.now() };
  return ad;
}

async function postCommand(goformId, params = {}) {
  const AD = await getAD();
  const body = { goformId, isTest: 'false', AD, ...params };
  const r = await signedFetch('/api/goform/goform_set_cmd_process', { method: 'POST', body });
  const txt = await r.text();
  let data;
  try { data = txt ? JSON.parse(txt) : { result: 'ok' }; }
  catch { data = { raw: txt }; }
  // 命令成功后 AD 会变化，失效缓存
  adCache = null;
  return { status: r.status, data };
}

// 登录（沿用 web 端流程，保留 cookie）
async function doLogin(password) {
  const LDres = await getJsonNoAuth('/api/goform/goform_get_cmd_process?isTest=false&cmd=LD&_=' + Date.now());
  const LD = LDres.data.LD;
  if (!LD) throw new Error('无法获取 LD 挑战值');
  const pwHash = sha256hex(sha256hex(password || DEVICE_PASSWORD) + LD);
  const body = { goformId: 'LOGIN_MULTI_USER', isTest: 'false', password: pwHash, IP: 'localhost', user: 'admin' };
  const r = await signedFetch('/api/goform/goform_set_cmd_process', { method: 'POST', body, useCookie: false });
  await r.text();
  return { ok: r.status === 200, cookie };
}

async function getJsonNoAuth(apiPath, opts) {
  const r = await signedFetch(apiPath, { ...opts, useAuth: true });
  const txt = await r.text();
  try { return { status: r.status, data: JSON.parse(txt) }; }
  catch { return { status: r.status, data: {} }; }
}

// ---------- 工具函数 ----------
function send(res, code, data, contentType = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
  if (Buffer.isBuffer(data)) return res.end(data);
  res.end(typeof data === 'string' ? data : JSON.stringify(data));
}

async function readBody(req) {
  return new Promise((resolve) => {
    let buf = '';
    req.on('data', c => buf += c);
    req.on('end', () => resolve(buf));
  });
}

// ---------- 静态文件 ----------
const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden', 'text/plain');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not Found', 'text/plain');
    send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream');
  });
}

// ---------- API 路由 ----------
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  try {
    // 状态总览
    if (p === '/api/status' && method === 'GET') {
      const [base, conn, ver] = await Promise.all([
        getJson('/api/baseDeviceInfo'),
        getJson('/api/connInfo'),
        getJson('/api/version_info'),
      ]);
      return send(res, 200, { ok: true, base: base.data, conn: conn.data, version: ver.data });
    }

    // 通用 goform 读取命令: /api/cmd?cmd=a,b,c
    if (p === '/api/cmd' && method === 'GET') {
      const cmd = url.searchParams.get('cmd');
      if (!cmd) return send(res, 400, { ok: false, error: '缺少 cmd 参数' });
      const extra = {};
      for (const [k, v] of url.searchParams) if (!['cmd', '_'].includes(k)) extra[k] = v;
      // 设备要求 cmd 中的逗号保持原样（不编码为 %2C）
      const parts = [`multi_data=1`, `isTest=false`, `cmd=${cmd}`, `_=${Date.now()}`];
      for (const [k, v] of Object.entries(extra)) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
      const r = await getJson('/api/goform/goform_get_cmd_process?' + parts.join('&'));
      return send(res, 200, { ok: r.status === 200, data: r.data });
    }

    // 通用设置命令: POST /api/command  {goformId, ...params}
    if (p === '/api/command' && method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}');
      if (!body.goformId) return send(res, 400, { ok: false, error: '缺少 goformId' });
      const { goformId, ...params } = body;
      const r = await postCommand(goformId, params);
      return send(res, 200, { ok: r.status === 200, data: r.data });
    }

    // 登录
    if (p === '/api/login' && method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}');
      const r = await doLogin(body.password);
      return send(res, 200, r);
    }

    // SMS 列表
    if (p === '/api/sms' && method === 'GET') {
      const page = url.searchParams.get('page') || '0';
      const per = url.searchParams.get('per') || '20';
      const qs = new URLSearchParams({ multi_data: '1', isTest: 'false', cmd: 'sms_data_total', page, data_per_page: per, mem_store: '1', order_by: '10', _: String(Date.now()) });
      const r = await getJson('/api/goform/goform_get_cmd_process?' + qs.toString());
      return send(res, 200, { ok: true, data: r.data });
    }

    // 短信发送
    if (p === '/api/sms/send' && method === 'POST') {
      const b = JSON.parse(await readBody(req) || '{}');
      if (!b.number || !b.content) return send(res, 400, { ok: false, error: '缺少 number 或 content' });
      const r = await postCommand('SEND_SMS', { number: b.number, content: b.content });
      return send(res, 200, { ok: true, data: r.data });
    }

    // 标记已读 / 删除短信
    if (p === '/api/sms/action' && method === 'POST') {
      const b = JSON.parse(await readBody(req) || '{}');
      const id = b.id || '';
      const r = await postCommand(b.action === 'delete' ? 'DELETE_SMS' : 'SET_MSG_READ', { id });
      return send(res, 200, { ok: true, data: r.data });
    }

    // Shell
    if (p === '/api/shell' && method === 'POST') {
      const b = JSON.parse(await readBody(req) || '{}');
      const apiPath = b.root ? '/api/root_shell' : '/api/user_shell';
      const payload = b.root ? { command: b.command || '', timeout: b.timeout || 10000 } : { command: b.command || '' };
      const r = await signedFetch(apiPath, { method: 'POST', body: payload, json: true });
      const txt = await r.text();
      let data; try { data = JSON.parse(txt); } catch { data = { raw: txt }; }
      return send(res, 200, { ok: r.status === 200, data });
    }

    // 自定义请求头
    if (p === '/api/custom-header' && method === 'GET') {
      const r = await getJson('/api/get_custom_head');
      return send(res, 200, { ok: true, text: r.data.text || '' });
    }
    if (p === '/api/custom-header' && method === 'POST') {
      const b = JSON.parse(await readBody(req) || '{}');
      const r = await signedFetch('/api/set_custom_head', { method: 'POST', body: { text: b.text || '' }, json: true });
      const txt = await r.text();
      let data; try { data = JSON.parse(txt); } catch { data = { raw: txt }; }
      return send(res, 200, { ok: true, data });
    }

    // 任意 API 代理（高级）
    if (p === '/api/proxy' && method === 'GET') {
      const target = url.searchParams.get('url');
      if (!target) return send(res, 400, { ok: false, error: '缺少 url' });
      const apiPath = target.startsWith('/') ? target : '/' + target;
      const r = await signedFetch(apiPath, { method: 'GET' });
      const txt = await r.text();
      return send(res, 200, { ok: r.status === 200, status: r.status, body: txt });
    }

    return send(res, 404, { ok: false, error: '未知接口 ' + p });
  } catch (err) {
    console.error('[API ERROR]', p, err);
    return send(res, 500, { ok: false, error: err.message });
  }
}

// ---------- 服务器 ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  serveStatic(req, res, url.pathname);
});

server.listen(LISTEN_PORT, '127.0.0.1', () => {
  console.log(`\n  ZTE U30Pro 控制中心已启动`);
  console.log(`  打开浏览器访问: http://127.0.0.1:${LISTEN_PORT}`);
  console.log(`  设备地址: ${BASE}`);
  console.log(`  管理员密码: ${DEVICE_PASSWORD}\n`);
});
