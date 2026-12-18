// ===== API 工具 (Android 原生桥) =====
function _nativeCall(method, path, body) {
  try {
    const raw = window.NativeApi.call(method, path, body || '');
    return JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}
async function api(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body || '';
  // 原生桥调用在独立线程执行网络请求，此处通过微任务让出 UI 线程
  return await Promise.resolve().then(() => _nativeCall(method, path, body));
}
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });

// ===== UI 工具 =====
const $ = (id) => document.getElementById(id);
let toastTimer;
function toast(msg, type = '') {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'toast show ' + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.className = 'toast', 2800);
}
function fmtBytes(b) {
  if (b == null || isNaN(b)) return '--';
  b = Number(b);
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  return (b / 1073741824).toFixed(2) + ' GB';
}
function fmtUptime(sec) {
  if (!sec) return '--';
  sec = Number(sec);
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
  return (d ? d + '天 ' : '') + h + '小时 ' + m + '分';
}
function kv(list, pairs) {
  list.innerHTML = pairs.filter(p => p[1] !== undefined && p[1] !== null && p[1] !== '')
    .map(([k, v]) => `<div class="kv-item"><span>${k}</span><b>${v}</b></div>`).join('') || '<div class="empty">暂无数据</div>';
}
function setConn(state, text) {
  $('connDot').className = 'conn-dot ' + state;
  $('connText').textContent = text;
}

// ===== 导航 =====
const TITLES = {
  dashboard: ['状态总览', '实时掌握设备运行状态'],
  control: ['设备控制', '重启、网络、SIM 等设备操作'],
  network: ['网络设置', '频段锁定与 APN 配置'],
  sms: ['短信中心', '收发与管理短信'],
  advanced: ['高级工具', 'Shell、请求头与原始命令'],
};
document.querySelectorAll('.nav-item[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.nav-item[data-tab]').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
    $('pageTitle').textContent = TITLES[tab][0];
    $('pageSub').textContent = TITLES[tab][1];
    if (tab === 'sms') loadSms();
    if (tab === 'network') loadNetParams();
    if (tab === 'advanced') loadCustomHeader();
  });
});

// ===== 状态总览 =====
let netData = {};
async function loadStatus() {
  try {
    const r = await api('/api/status');
    if (!r.ok) throw new Error('连接失败');
    setConn('on', '已连接');
    const base = r.base || {}, ver = r.version || {};
    $('devModel').textContent = (ver.model || base.model || 'U30Pro') + ' · U30Pro';
    $('devFw').textContent = '固件 ' + (base.app_ver || ver.app_ver || '--') + ' · ' + (base.model || '');
    $('batteryVal').textContent = base.battery ?? '--';
    const pct = Number(base.battery || 0);
    $('batteryRing').style.strokeDashoffset = String(264 - 264 * pct / 100);
    $('sDaily').textContent = fmtBytes(base.daily_data);
    $('sMonthly').textContent = fmtBytes(base.monthly_data);
    $('sCpu').textContent = (base.cpu_usage ?? '--') + '%';
    $('sMem').textContent = (base.mem_usage ?? '--') + '%';
    $('cpuBar').style.width = (base.cpu_usage || 0) + '%';
    $('memBar').style.width = (base.mem_usage || 0) + '%';
    $('mTemp').textContent = base.cpu_temp ? (Number(base.cpu_temp) / 1000).toFixed(1) + '°C' : '--';
    $('mUptime').textContent = fmtUptime(base.boot_time);
    $('mVolt').textContent = base.voltage_now ? (Number(base.voltage_now) / 1000000).toFixed(2) + 'V' : '--';
    $('mConn').textContent = r.conn?.data ? Object.values(r.conn.data).reduce((a, b) => a + (Number(b) || 0), 0) : '--';
    $('updateTime').textContent = '更新于 ' + new Date().toLocaleTimeString('zh-CN');
    kv($('deviceInfo'), [
      ['型号', ver.model || base.model],
      ['固件版本', ver.app_ver || base.app_ver],
      ['内网 IP', base.client_ip],
      ['MAC 地址', netData.mac_address],
      ['本机存储', fmtBytes(base.internal_available_storage) + ' / ' + fmtBytes(base.internal_total_storage)],
      ['CPU 温度', base.cpu_temp ? (Number(base.cpu_temp) / 1000).toFixed(1) + '°C' : '--'],
    ]);
    // 网络信息由单独命令补充
    loadNetInfo();
    $('detailBox').textContent = JSON.stringify(base, null, 2).slice(0, 4000);
  } catch (e) {
    setConn('err', '连接失败');
  }
}

async function loadNetInfo() {
  try {
    const r = await api('/api/cmd?cmd=' + encodeURIComponent('network_type,signal,rsrp,rsrq,sinr,plmn,cell_id,sim_status,sim_iccid,wan_ip_address,ipv6_wan_ipaddr,apn_name,bearer_preference,netmode_select,mac_address,roaming_enable,cell_band'));
    if (!r.ok) return;
    netData = r.data;
    $('netType').textContent = netData.network_type || '--';
    $('signalText').textContent = '信号 ' + (netData.signal || '--');
    const s = Number(netData.signal || 0);
    const bars = s >= 4 ? '▂▄▆█' : s === 3 ? '▂▄▆_' : s === 2 ? '▂▄__' : '▂___';
    $('signalBars').textContent = bars;
    $('netStatus').textContent = netData.sim_status === 'ready' ? 'SIM 正常' : (netData.sim_status || '未知');
    kv($('networkInfo'), [
      ['网络类型', netData.network_type],
      ['信号强度', netData.signal],
      ['RSRP', netData.rsrp],
      ['RSRQ', netData.rsrq],
      ['SINR', netData.sinr],
      ['PLMN', netData.plmn],
      ['小区 ID', netData.cell_id],
      ['WAN IP', netData.wan_ip_address],
      ['IPv6', netData.ipv6_wan_ipaddr],
      ['APN', netData.apn_name],
      ['SIM 状态', netData.sim_status],
      ['ICCID', netData.sim_iccid],
      ['Bearer 偏好', netData.bearer_preference],
      ['频段', netData.cell_band],
    ]);
  } catch (e) {}
}

$('refreshBtn').addEventListener('click', loadStatus);
$('detailToggle').addEventListener('click', () => {
  const box = $('detailBox');
  box.style.display = box.style.display === 'none' ? 'block' : 'none';
  $('detailToggle').textContent = box.style.display === 'none' ? '展开详情 ▾' : '收起详情 ▴';
});

// ===== 设备控制 =====
async function runCommand(goformId, extra = {}, successMsg) {
  try {
    const r = await post('/api/command', { goformId, ...extra });
    if (!r.ok) throw new Error(r.error || '命令失败');
    toast(successMsg || (goformId + ' 执行成功'), 'success');
    setTimeout(loadStatus, 900);
    return true;
  } catch (e) {
    toast(goformId + ' 失败: ' + e.message, 'error');
    return false;
  }
}
document.querySelectorAll('[data-cmd]').forEach(btn => {
  btn.addEventListener('click', () => {
    let extra = {};
    try { extra = JSON.parse(btn.dataset.extra || '{}'); } catch {}
    runCommand(btn.dataset.cmd, extra);
  });
});

$('setBearerBtn').addEventListener('click', () => runCommand('SET_BEARER_PREFERENCE', { BearerPreference: $('bearerPref').value }, '网络偏好已设置'));
$('setSimBtn').addEventListener('click', () => runCommand('SET_SIM_SLOT', { sim_slot: $('simSlot').value }, 'SIM 卡槽已切换'));
$('setRebootBtn').addEventListener('click', () => runCommand('RESTART_SCHEDULE_SETTING', { restart_time: $('rebootTime').value, restart_schedule_switch: '1' }, '定时重启已设置'));
$('setSleepBtn').addEventListener('click', () => runCommand('SET_WIFI_SLEEP_INFO', { sleep_sysIdleTimeToSleep: $('sleepTime').value }, 'WiFi 休眠已设置'));
$('setUsbBtn').addEventListener('click', () => runCommand('SET_USB_NETWORK_PROTOCAL', { usb_network_protocal: $('usbProto').value }, 'USB 协议已设置'));

// ===== 网络设置 =====
$('lockLteBtn').addEventListener('click', () => runCommand('LTE_BAND_LOCK', { lte_band_lock: $('lteBands').value.trim() }, 'LTE 频段已锁定'));
$('lockNrBtn').addEventListener('click', () => runCommand('NR_BAND_LOCK', { nr_band_lock: $('nrBands').value.trim() }, 'NR 频段已锁定'));
$('apnAuto').addEventListener('change', e => $('apnManual').style.display = e.target.checked ? 'none' : 'block');
$('setApnBtn').addEventListener('click', async () => {
  const isAuto = $('apnAuto').checked;
  try {
    const r = await post('/api/command', { goformId: 'APN_PROC_EX', apn_mode: isAuto ? 'auto' : 'manual', apn_action: 'set_default', set_default_flag: '1', index: 0 });
    toast(r.ok ? 'APN 设置成功' : 'APN 设置失败', r.ok ? 'success' : 'error');
  } catch (e) { toast('APN 设置失败', 'error'); }
});
async function loadNetParams() {
  try {
    const r = await api('/api/cmd?cmd=' + encodeURIComponent('apn_wan_apn,apn_ppp_username,apn_pdp_type,bearer_preference,netmode_select,network_type,cell_band,roaming_enable,network_restrict'));
    if (!r.ok) return;
    kv($('netParams'), Object.entries(r.data).map(([k, v]) => [k, v]));
  } catch (e) {}
}
$('refreshNetwork').addEventListener('click', loadNetParams);

// ===== 短信 =====
async function loadSms() {
  try {
    const r = await api('/api/sms');
    const msgs = r.data?.messages || [];
    $('smsList').innerHTML = msgs.length ? msgs.map(m => `
      <div class="sms-item">
        <div class="sms-meta"><span>📱 ${m.number || m.sender || '未知号码'}</span><span>${m.date || m.time || ''}</span></div>
        <div class="sms-body">${escapeHtml(m.content || m.text || '')}</div>
      </div>`).join('') : '<div class="empty">暂无短信</div>';
  } catch (e) {}
}
function escapeHtml(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
$('refreshSms').addEventListener('click', loadSms);
$('sendSmsBtn').addEventListener('click', async () => {
  const number = $('smsNumber').value.trim(), content = $('smsContent').value.trim();
  if (!number || !content) return toast('请填写号码和内容', 'error');
  try {
    const r = await post('/api/sms/send', { number, content });
    toast(r.ok ? '短信已发送' : '发送失败', r.ok ? 'success' : 'error');
    if (r.ok) { $('smsContent').value = ''; loadSms(); }
  } catch (e) { toast('发送失败', 'error'); }
});

// ===== 高级工具 =====
let shellRoot = false;
document.querySelectorAll('#shellMode button').forEach(b => b.addEventListener('click', () => {
  shellRoot = b.dataset.root === '1';
  document.querySelectorAll('#shellMode button').forEach(x => x.classList.toggle('active', x === b));
}));
$('shellRun').addEventListener('click', async () => {
  const cmd = $('shellCmd').value.trim();
  if (!cmd) return;
  const out = $('terminalOut');
  out.textContent += '\n$ ' + cmd + '\n';
  try {
    const r = await post('/api/shell', { command: cmd, root: shellRoot });
    const d = r.data || {};
    out.textContent += (d.error || d.result || d.raw || '(无输出)') + '\n';
    out.scrollTop = out.scrollHeight;
  } catch (e) { out.textContent += '错误: ' + e.message + '\n'; }
});
async function loadCustomHeader() {
  try { const r = await api('/api/custom-header'); $('customHeader').value = r.text || ''; } catch (e) {}
}
$('loadHeaderBtn').addEventListener('click', loadCustomHeader);
$('saveHeaderBtn').addEventListener('click', async () => {
  try {
    const r = await post('/api/custom-header', { text: $('customHeader').value });
    toast(r.ok ? '请求头已保存' : '保存失败', r.ok ? 'success' : 'error');
  } catch (e) { toast('保存失败', 'error'); }
});
$('rawSendBtn').addEventListener('click', async () => {
  const goformId = $('rawCmd').value.trim();
  if (!goformId) return toast('请输入 goformId', 'error');
  let extra = {};
  try { extra = JSON.parse($('rawParams').value || '{}'); } catch { return toast('参数 JSON 格式错误', 'error'); }
  runCommand(goformId, extra, '命令已发送');
});

// ===== 设备连接设置 =====
function loadCfgIntoForm() {
  try {
    const cfg = JSON.parse(window.NativeApi.getConfig());
    $('cfgHost').value = cfg.host || '';
    $('cfgPort').value = cfg.port || '';
    $('cfgPass').value = cfg.password || '';
  } catch (e) {}
}
$('saveCfgBtn').addEventListener('click', () => {
  try {
    const r = JSON.parse(window.NativeApi.setConfig($('cfgHost').value.trim(), $('cfgPort').value.trim(), $('cfgPass').value));
    if (r.ok) { toast('已保存，正在连接…', 'success'); setTimeout(loadStatus, 400); }
    else toast('保存失败', 'error');
  } catch (e) { toast('保存失败: ' + e.message, 'error'); }
});

// ===== 初始化 =====
loadCfgIntoForm();
loadStatus();
setInterval(loadStatus, 30000);
