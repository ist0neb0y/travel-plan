// 自驾旅居（P0）：分段路线 + 停留天数 + 旅居地 + 返程单独规划
// 依赖 index.html 内联脚本暴露的全局：API_BASE / aiHeaders / go / HEADER_BTNS / S / ICONS / pinSVG /
// remainingQuota / consumeQuota / getQuota / saveQuota / checkCooldown / showQuotaModal / trackEvent / toast / download

const DRIVE_LS_KEY = 'travel-drive-state';
const DS_TYPE_ICON = { sight: '🏞', food: '🍜', leisure: '🎡', camp: '⛺' };
const DS_STAGE_COLORS = ['#64B5FF', '#E8B268', '#4CC39B', '#8B95F6', '#D9826C', '#56B9C9'];
const DS_ROAD_PREF_LABEL = { highway: '高速优先', national: '国道优先', mixed: '高速+国道结合' };
let driveMap = null, driveLayers = null;

function dEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function dPad2(n) { return String(n).padStart(2, '0'); }
function dYmd(d) { return d.getFullYear() + '-' + dPad2(d.getMonth() + 1) + '-' + dPad2(d.getDate()); }
function dAddDays(dateStr, n) { const d = new Date(dateStr + 'T00:00:00'); d.setDate(d.getDate() + n); return dYmd(d); }
function dKm(n) { return n == null ? '里程待定' : Number(n).toLocaleString('zh-CN') + ' km'; }
function dHrs(n) { return n == null ? '' : '约 ' + Number(n).toFixed(1).replace(/\.0$/, '') + ' h'; }
function setDriveBrand(text) { const el = document.getElementById('brandSub'); if (el) el.textContent = text; }

/* ============ 头部按钮与 go() 兼容 ============ */
HEADER_BTNS.drive =
  '<button class="btn btn-head" id="btnDriveBack">← 返回首页</button>' +
  '<button class="btn btn-head" id="btnHelp">' + ICONS.help + '帮助</button>';
HEADER_BTNS.driveResult =
  '<button class="btn btn-head" id="btnDriveShare">' + ICONS.share + '复制行程</button>' +
  '<button class="btn btn-head btn-head-accent" id="btnDriveExport">' + ICONS.image + '导出长图</button>' +
  '<button class="btn btn-head" id="btnDriveEdit">' + ICONS.reset + '修改重规划</button>' +
  '<button class="btn btn-head" id="btnDriveHome">← 首页</button>' +
  '<button class="btn btn-head" id="btnHelp">' + ICONS.help + '帮助</button>';

const __driveOrigGo = window.go;
window.go = function (screen) {
  const r = __driveOrigGo.apply(null, arguments);
  if (screen === 'loading' && !S._driveLoading) {
    const h2 = document.querySelector('#screen-loading h2');
    if (h2) h2.textContent = '正在为你编排旅程';
    const tip = document.querySelector('#screen-loading .loading-tip');
    if (tip) tip.textContent = '正在同步天气、筛选景点并估算预算';
  }
  return r;
};

function bindDriveHeader() {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('btnDriveBack', () => go('welcome'));
  on('btnDriveHome', () => go('welcome'));
  on('btnDriveEdit', () => openDriveForm(true));
  on('btnDriveShare', shareDrivePlan);
  on('btnDriveExport', exportDriveAsImage);
}

/* ============ 表单 ============ */
function updateDriveQuotaHint() {
  const el = document.getElementById('dQuotaHint');
  if (!el) return;
  try {
    el.textContent = '今日剩余免费额度 ' + remainingQuota() + ' / ' + totalQuotaToday() + ' 次（与普通规划共用，免费）';
  } catch (e) { el.textContent = ''; }
}
function syncReturnBox() {
  const chk = document.getElementById('d_return');
  const box = document.getElementById('d_returnBox');
  if (chk && box) box.style.display = chk.checked ? 'grid' : 'none';
  const o = document.getElementById('d_origin');
  const re = document.getElementById('d_return_end');
  if (o && re && !re.dataset.touched) re.placeholder = '默认返回出发地' + (o.value.trim() ? '：' + o.value.trim() : '');
}
function openDriveForm(keepValues, preset) {
  go('drive');
  setDriveBrand('自驾旅居规划');
  bindDriveHeader();
  const el = id => document.getElementById(id);
  const f = preset || ((keepValues && S.drive && S.drive.form) ? S.drive.form : null);
  if (f) {
    el('d_origin').value = f.origin || '';
    el('d_dest').value = f.destination || '';
    el('d_waypoints').value = (f.waypoints || []).join('、');
    el('d_start').value = f.startDate || '';
    el('d_stay').value = f.stayDays || 30;
    el('d_roadpref').value = f.roadPref || 'mixed';
    el('d_camping').checked = !!f.camping;
    el('d_return').checked = !!(f.returnTrip && f.returnTrip.enabled);
    el('d_return_date').value = (f.returnTrip && f.returnTrip.departDate) || '';
    el('d_return_end').value = (f.returnTrip && f.returnTrip.endCity) || '';
    el('d_return_pref').value = (f.returnTrip && f.returnTrip.roadPref) || 'mixed';
    el('d_notes').value = f.notes || '';
  } else {
    if (!el('d_start').value) el('d_start').value = dAddDays(dYmd(new Date()), 7);
    if (!el('d_stay').value) el('d_stay').value = 30;
  }
  syncReturnBox();
  updateDriveQuotaHint();
  const err = el('d_error'); if (err) { err.style.display = 'none'; err.textContent = ''; }
}

function collectDriveForm() {
  const el = id => document.getElementById(id);
  const err = el('d_error');
  const fail = msg => { err.textContent = msg; err.style.display = 'block'; return null; };
  err.style.display = 'none'; err.textContent = '';
  const v = id => (el(id).value || '').trim();
  const origin = v('d_origin'), destination = v('d_dest');
  if (!origin) return fail('请填写出发地');
  if (!destination) return fail('请填写目的地 / 旅居地');
  if (origin === destination) return fail('出发地和目的地不能相同');
  const startDate = v('d_start');
  if (!startDate) return fail('请选择出发日期');
  const stayDays = parseInt(v('d_stay'), 10);
  if (!Number.isFinite(stayDays) || stayDays < 1 || stayDays > 365) return fail('旅居停留天数请填 1--365 之间的整数');
  const waypoints = v('d_waypoints').split(/[,，、;；\s]+/).map(s => s.trim()).filter(Boolean).slice(0, 6);
  if (waypoints.indexOf(origin) >= 0 || waypoints.indexOf(destination) >= 0) return fail('途经城市不要重复填写出发地或目的地');
  const roadPref = el('d_roadpref').value || 'mixed';
  const camping = !!el('d_camping').checked;
  const retEnabled = !!el('d_return').checked;
  const returnEnd = v('d_return_end') || origin;
  if (retEnabled && returnEnd === destination) return fail('返程终点不能与目的地相同');
  const returnTrip = {
    enabled: retEnabled,
    departDate: v('d_return_date') || null,
    endCity: retEnabled ? returnEnd : origin,
    roadPref: el('d_return_pref').value || 'mixed'
  };
  const notes = v('d_notes').slice(0, 200);
  return { origin, destination, waypoints, startDate, stayDays, roadPref, camping, notes, returnTrip };
}

function refundQuota() {
  try {
    const q = getQuota();
    if (q.used > 0) { q.used -= 1; saveQuota(q); }
  } catch (e) {}
}

function driveError(msg) {
  const err = document.getElementById('d_error');
  if (err) { err.textContent = msg; err.style.display = 'block'; }
  alert(msg);
}

/* ============ 生成（loading + 请求） ============ */
function runDriveLoading(done) {
  S._driveLoading = true;
  go('loading');
  setDriveBrand('正在规划自驾路线');
  const h2 = document.querySelector('#screen-loading h2');
  if (h2) h2.textContent = '正在规划自驾旅居路线';
  const tip = document.querySelector('#screen-loading .loading-tip');
  if (tip) tip.textContent = '正在规划分段路线、测算真实里程并查询营地，约 10--30 秒';
  const steps = ['分析出发地与途经城市', '规划高速 / 国道分段与停留天数', '计算真实里程与驾驶时长', '匹配沿途景点、美食与住宿', '生成旅居地与返程建议'];
  const ul = document.getElementById('loadSteps');
  ul.innerHTML = steps.map(s => '<li>○ ' + s + '</li>').join('');
  const lis = ul.querySelectorAll('li');
  const fill = document.getElementById('progressFill');
  const pct = document.getElementById('progressPct');
  let i = 0;
  const tick = () => {
    if (i > 0) { lis[i - 1].className = 'done'; lis[i - 1].innerHTML = ICONS.check + '<span>' + steps[i - 1] + '</span>'; }
    if (i >= steps.length) {
      fill.style.width = '92%'; pct.textContent = '92%';
      Promise.resolve().then(done).catch(e => console.error('drive load failed:', e));
      return;
    }
    lis[i].className = 'doing'; lis[i].textContent = '◉ ' + steps[i] + '…';
    const p = Math.round(((i + 1) / (steps.length + 1)) * 90);
    fill.style.width = p + '%'; pct.textContent = p + '%';
    i++;
    setTimeout(tick, i === 3 ? 900 : 650);
  };
  setTimeout(tick, 250);
}

async function submitDrive() {
  if (S._driveBusy) return;
  if (remainingQuota() <= 0) { showQuotaModal(); return; }
  if (!checkCooldown()) return;
  const payload = collectDriveForm();
  if (!payload) return;
  const btn = document.getElementById('btnDriveSubmit');
  S._driveBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
  consumeQuota();
  runDriveLoading(async () => {
    try {
      const r = await fetch(API_BASE + '/api/roadtrip', {
        method: 'POST', headers: aiHeaders(), body: JSON.stringify(payload)
      });
      const data = await r.json().catch(() => ({}));
      if (r.status === 429) throw new Error(data.message || '今日额度已用完，可输入公众号口令免费扩容');
      if (!r.ok) throw new Error(data.message || ('HTTP ' + r.status));
      if (!data || !data.plan) throw new Error('返回数据异常');
      S.drive = {
        form: payload, plan: data.plan,
        source: data.source || 'ai', poiQuota: data.poiQuota || null, warning: data.warning || ''
      };
      saveDriveState();
      renderDriveResult();
      trackEvent('plan_generated', { origin: payload.origin, cities: [payload.destination], days: data.plan.totalDays, mode: 'drive' });
    } catch (err) {
      console.error('roadtrip failed:', err);
      refundQuota();
      go('drive');
      bindDriveHeader();
      updateDriveQuotaHint();
      driveError('生成失败：' + err.message + '。请检查网络或稍后重试（本次额度已返还）');
    } finally {
      S._driveBusy = false; S._driveLoading = false;
      if (btn) { btn.disabled = false; btn.textContent = '生成自驾方案 ✨'; }
    }
  });
}

/* ============ 结果渲染 ============ */
function saveDriveState() {
  try { localStorage.setItem(DRIVE_LS_KEY, JSON.stringify({ form: S.drive.form, plan: S.drive.plan, source: S.drive.source })); } catch (e) {}
}
function loadDriveState() {
  try {
    const o = JSON.parse(localStorage.getItem(DRIVE_LS_KEY) || 'null');
    if (o && o.plan) return o;
  } catch (e) {}
  return null;
}

function campBlockHtml(camps) {
  const rows = (camps || []).map(c => {
    let dist = '';
    if (c.distanceM != null) dist = c.distanceM >= 1000 ? '距此约 ' + (c.distanceM / 1000).toFixed(1) + ' km' : '距此约 ' + c.distanceM + ' m';
    return '<div class="ds-camp-item"><b>' + dEsc(c.name) + '</b>' +
      (dist ? '<span class="ds-camp-dist">' + dist + '</span>' : '') +
      (c.address ? '<span>' + dEsc(c.address) + '</span>' : '') +
      (c.tel ? '<span>☎ ' + dEsc(c.tel) + '</span>' : '') + '</div>';
  }).join('');
  return '<div class="ds-camp"><div class="ds-camp-hd">⛺ 附近营地（地图 POI）</div>' + rows +
    '<div class="ds-camp-note">营地是否开放、能否过夜、有无水电及收费，请以电话和现场为准。</div></div>';
}

function stageCardHtml(s, group, idx, color) {
  const h = [];
  const chips = (s.highlights || []).map(x =>
    '<span class="ds-chip">' + (DS_TYPE_ICON[x.type] || '📍') + ' ' + dEsc(x.name) +
    (x.note ? ' <small>' + dEsc(x.note) + '</small>' : '') + '</span>').join('');
  h.push('<div class="drive-stage" data-group="' + group + '" data-idx="' + idx + '" style="--st-color:' + color + '">');
  h.push('<div class="ds-head"><span class="ds-no">' + (group === 'ret' ? '返' : '段') + ' ' + (idx + 1) + '</span>' +
    '<span class="ds-route">' + dEsc(s.from) + ' → ' + dEsc(s.to) + '</span>' +
    '<span class="ds-road ' + dEsc(s.roadType) + '">' + dEsc(s.roadLabel || '') + '</span>' +
    '<span class="ds-meta">' + dKm(s.distanceKm) + (s.durationHours != null ? ' · ' + dHrs(s.durationHours) : '') + '</span></div>');
  h.push('<div class="ds-body">');
  let dateTxt;
  if (group === 'ret') {
    dateTxt = dEsc(s.departDate) + ' 出发' + (s.stayDays ? ' · 停留 ' + s.stayDays + ' 天' : '') + ' · 到达 ' + dEsc(s.arriveDate);
  } else if (s.isFinal) {
    dateTxt = dEsc(s.arriveDate) + ' 抵达 · 旅居 ' + s.stayDays + ' 天（至 ' + dEsc(s.leaveDate) + '）';
  } else {
    dateTxt = dEsc(s.departDate) + ' 出发 · 抵达后停留 ' + s.stayDays + ' 天（至 ' + dEsc(s.leaveDate) + '）';
  }
  h.push('<div class="ds-date">📅 ' + dateTxt + ' · 里程' + (s.distanceSource === 'tencent' ? '为地图测算' : '为估算') + '</div>');
  if (s.roads && s.roads.length) h.push('<div class="ds-line"><span class="ds-k">主要道路</span><span>' + s.roads.map(dEsc).join(' · ') + '（以导航为准）</span></div>');
  if (chips) h.push('<div class="ds-line"><span class="ds-k">沿途推荐</span><span class="ds-hl">' + chips + '</span></div>');
  if (s.foodList && s.foodList.length) h.push('<div class="ds-line"><span class="ds-k">特色美食</span><span>' + s.foodList.map(dEsc).join('、') + '</span></div>');
  if (s.lodging && s.lodging.hotel) h.push('<div class="ds-line"><span class="ds-k">住宿建议</span><span>' + dEsc(s.lodging.hotel) + '</span></div>');
  if (s.lodging && s.lodging.camp) h.push('<div class="ds-line"><span class="ds-k">车宿/营地</span><span>' + dEsc(s.lodging.camp) + '</span></div>');
  const campingOn = !!(S.drive && S.drive.form && S.drive.form.camping);
  if (!s.isFinal) {
    if (s.camps && s.camps.length) h.push(campBlockHtml(s.camps));
    else if (campingOn && group === 'out') h.push('<div class="ds-camp"><div class="ds-camp-note">⛺ 暂未查到附近营地 POI（可能今日查询额度已用完或地图未收录），请在地图 App 搜索“露营地 / 房车营地”，以现场为准。</div></div>');
  }
  h.push('</div></div>');
  return h.join('');
}

function destStayHtml(ds) {
  const h = [];
  h.push('<div class="drive-stay-card">');
  h.push('<div class="ds-head dst-head"><span class="ds-no dst-badge">旅居</span><span class="ds-route">' + dEsc(ds.city) + ' · 停留 ' + ds.days + ' 天</span>' +
    '<span class="ds-meta">' + dEsc(ds.arriveDate) + ' → ' + dEsc(ds.leaveDate) + '</span></div>');
  h.push('<div class="ds-body">');
  if (ds.climate || ds.bestWindow) {
    h.push('<div class="ds-line"><span class="ds-k">气候窗口</span><span>' +
      (ds.climate ? dEsc(ds.climate) : '') + (ds.bestWindow ? (ds.climate ? ' ｜ ' : '') + '适合旅居：' + dEsc(ds.bestWindow) : '') + '</span></div>');
  }
  const chips = (ds.highlights || []).map(x =>
    '<span class="ds-chip">' + (DS_TYPE_ICON[x.type] || '📍') + ' ' + dEsc(x.name) + (x.note ? ' <small>' + dEsc(x.note) + '</small>' : '') + '</span>').join('');
  if (chips) h.push('<div class="ds-line"><span class="ds-k">推荐体验</span><span class="ds-hl">' + chips + '</span></div>');
  if (ds.foodList && ds.foodList.length) h.push('<div class="ds-line"><span class="ds-k">特色美食</span><span>' + ds.foodList.map(dEsc).join('、') + '</span></div>');
  if (ds.lodging) h.push('<div class="ds-line"><span class="ds-k">月租住宿</span><span>' + dEsc(ds.lodging) + '</span></div>');
  if (ds.lifeTips && ds.lifeTips.length) {
    h.push('<div class="ds-line"><span class="ds-k">长住提示</span><span>' + ds.lifeTips.map((t, i) => (i + 1) + '. ' + dEsc(t)).join('；') + '</span></div>');
  }
  if (ds.camp) h.push('<div class="ds-line"><span class="ds-k">车宿露营</span><span>' + dEsc(ds.camp) + '</span></div>');
  if (ds.camps && ds.camps.length) h.push(campBlockHtml(ds.camps));
  else if (S.drive && S.drive.form && S.drive.form.camping) h.push('<div class="ds-camp"><div class="ds-camp-note">⛺ 暂未查到旅居地附近营地 POI，请在地图 App 搜索“露营地 / 房车营地”，以现场为准。</div></div>');
  h.push('</div></div>');
  return h.join('');
}

function buildDriveCardsHtml(p) {
  const h = [];
  const rt = p.returnTrip;
  const prefLabel = DS_ROAD_PREF_LABEL[p.roadPref] || '';
  h.push('<div class="drive-summary">');
  h.push('<div class="dsm-title">' + dEsc(p.origin) + ' → ' + dEsc(p.destination) + ' <span>旅居 ' + p.stayDays + ' 天</span></div>');
  h.push('<div class="dsm-meta">' + dEsc(p.startDate) + ' 出发 · 去程+旅居共 ' + p.totalDays + ' 天 · ' + (p.totalKm ? '约 ' + p.totalKm.toLocaleString('zh-CN') + ' km' : '里程待定') + ' · ' + (p.stages ? p.stages.length : 0) + ' 段' +
    (rt ? ' · 返程' + (rt.distanceKm ? '约 ' + rt.distanceKm.toLocaleString('zh-CN') + ' km' : '里程待定') : '') + '</div>');
  if (p.recommendedStops && p.recommendedStops.length) {
    h.push('<div class="dsm-stops">🧭 顺路推荐停留：' + p.recommendedStops.map(dEsc).join(' · ') + '</div>');
  }
  const tags = ['<span class="ds-road mixed">' + dEsc(prefLabel) + '</span>'];
  if (p.camping) tags.push('<span class="ds-road mixed">⛺ 含车宿/露营</span>');
  if (rt) tags.push('<span class="ds-road mixed">↩ 含单独返程</span>');
  h.push('<div class="dsm-tags">' + tags.join('') + '</div></div>');

  if (S.drive && S.drive.source === 'fallback') {
    h.push('<div class="drive-warn">⚠️ AI 推荐内容暂时不可用，已生成基础路线骨架（里程与时长以各卡片标注为准），稍后重试可获得完整景点、美食与营地建议。</div>');
  }

  h.push('<div class="drive-section-title">去程 · 分段路线与停留</div>');
  (p.stages || []).forEach((s, i) => h.push(stageCardHtml(s, 'out', i, DS_STAGE_COLORS[i % DS_STAGE_COLORS.length])));

  if (p.destinationStay) {
    h.push('<div class="drive-section-title">旅居地 · 长停留</div>');
    h.push(destStayHtml(p.destinationStay));
  }

  h.push('<div class="drive-section-title">返程 · 单独规划</div>');
  if (rt && rt.stages && rt.stages.length) {
    h.push('<div class="drive-return-summary">' + dEsc(rt.from) + ' → ' + dEsc(rt.to) + ' · ' + dEsc(rt.departDate) + ' 出发 · 约 ' + rt.totalDays + ' 天 · ' + (rt.distanceKm ? '约 ' + rt.distanceKm.toLocaleString('zh-CN') + ' km' : '里程待定') +
      (rt.adjusted ? '（返程日期已按旅居结束日对齐）' : '') + '</div>');
    rt.stages.forEach((s, i) => h.push(stageCardHtml(s, 'ret', i, '#B48AD6')));
  } else {
    h.push('<div class="drive-empty">未勾选返程规划。可在“修改重规划”里单独设置返程出发日与终点。</div>');
  }

  h.push('<div class="drive-tips-card"><h4>💧 水源与补给提示</h4><ul>' +
    (p.waterTips || []).map(t => '<li>' + dEsc(t) + '</li>').join('') +
    '</ul><p class="drive-disclaimer">' + dEsc(p.disclaimer || '') + '</p></div>');
  return h.join('');
}

function renderDriveResult() {
  const st = S.drive;
  if (!st || !st.plan) return;
  const p = st.plan;
  go('driveResult');
  setDriveBrand(p.origin + ' → ' + p.destination + ' · 自驾 ' + p.totalDays + ' 天');
  const cards = document.getElementById('driveCards');
  cards.innerHTML = buildDriveCardsHtml(p);
  cards.querySelectorAll('.drive-stage').forEach(el => {
    el.onclick = () => focusDriveStage(el.dataset.group, +el.dataset.idx);
  });
  bindDriveHeader();
  setTimeout(() => renderDriveMap(p), 80);
}

/* ============ 地图 ============ */
function initDriveMap() {
  if (driveMap) return true;
  if (!window.L) { const f = document.getElementById('driveMapFallback'); if (f) f.style.display = 'flex'; return false; }
  const el = document.getElementById('driveMap');
  if (!el) return false;
  const fb = document.getElementById('driveMapFallback'); if (fb) fb.style.display = 'none';
  driveMap = L.map('driveMap', { zoomControl: false, attributionControl: true }).setView([31.2304, 112.4737], 5);
  L.control.zoom({ position: 'topright' }).addTo(driveMap);
  L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}', {
    subdomains: ['1', '2', '3', '4'], maxZoom: 18, minZoom: 3, attribution: '© 高德地图 · Obsidian Atlas'
  }).addTo(driveMap);
  driveLayers = L.layerGroup().addTo(driveMap);
  return true;
}
function driveMarker(coord, color, label, popup) {
  const icon = L.icon({ iconUrl: pinSVG(color, label), iconSize: [30, 38], iconAnchor: [15, 38], popupAnchor: [0, -34] });
  L.marker([coord.lat, coord.lng], { icon }).bindPopup(popup || '').addTo(driveLayers);
}
function renderDriveMap(p) {
  let retries = 25;
  (function tryInit() {
    if (!initDriveMap()) { if (--retries > 0) setTimeout(tryInit, 300); return; }
    driveMap.invalidateSize();
    driveLayers.clearLayers();
    const allPts = [];
    const stages = p.stages || [];
    stages.forEach((s, i) => {
      const a = s.fromCoord, b = s.toCoord;
      if (!a || !b) return;
      const color = s.roadType === 'highway' ? '#64B5FF' : s.roadType === 'national' ? '#52C49A' : '#E8B268';
      L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color, weight: 3.2, opacity: 0.9 }).addTo(driveLayers);
      allPts.push([a.lat, a.lng], [b.lat, b.lng]);
    });
    if (stages.length && stages[0].fromCoord) {
      const c = stages[0].fromCoord;
      driveMarker(c, '#E8B268', '起', '<div class="iw"><b>起点 · ' + dEsc(p.origin) + '</b><br>' + dEsc(p.startDate) + ' 出发</div>');
    }
    stages.forEach((s, i) => {
      if (!s.toCoord) return;
      const dest = !!s.isFinal || i === stages.length - 1;
      const label = dest ? '终' : String(i + 1);
      const color = dest ? '#E8B268' : DS_STAGE_COLORS[i % DS_STAGE_COLORS.length];
      const popup = '<div class="iw"><b>' + dEsc(s.to) + '</b><br>' + dEsc(s.roadLabel || '') + ' · ' + dKm(s.distanceKm) +
        '<br>' + (dest ? '旅居 ' + s.stayDays + ' 天' : '停留 ' + s.stayDays + ' 天') + '（' + dEsc(s.arriveDate) + ' 抵达）</div>';
      driveMarker(s.toCoord, color, label, popup);
    });
    const rt = p.returnTrip;
    if (rt && rt.stages) {
      rt.stages.forEach((s, i) => {
        const a = s.fromCoord, b = s.toCoord;
        if (!a || !b) return;
        L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color: '#B48AD6', weight: 2.8, opacity: 0.9, dashArray: '7 7' }).addTo(driveLayers);
        allPts.push([a.lat, a.lng], [b.lat, b.lng]);
        if (s.toCoord) {
          const popup = '<div class="iw"><b>返程 · ' + dEsc(s.to) + '</b><br>' + dEsc(s.roadLabel || '') + ' · ' + dKm(s.distanceKm) + '<br>' + dEsc(s.arriveDate) + ' 到达</div>';
          driveMarker(s.toCoord, '#B48AD6', '返', popup);
        }
      });
    }
    if (allPts.length) driveMap.fitBounds(L.latLngBounds(allPts), { padding: [46, 46] });
  })();
}
function focusDriveStage(group, idx) {
  const st = S.drive; if (!st || !st.plan) return;
  const stages = group === 'ret' ? ((st.plan.returnTrip && st.plan.returnTrip.stages) || []) : (st.plan.stages || []);
  const s = stages[idx]; if (!s) return;
  document.querySelectorAll('.drive-stage').forEach(el => el.classList.toggle('active', el.dataset.group === group && +el.dataset.idx === idx));
  if (!driveMap || !s.fromCoord || !s.toCoord) return;
  driveMap.fitBounds(L.latLngBounds([[s.fromCoord.lat, s.fromCoord.lng], [s.toCoord.lat, s.toCoord.lng]]), { padding: [50, 50], maxZoom: 10 });
}

/* ============ 导出与分享 ============ */
function driveToMarkdown(p) {
  const lines = [];
  const ds = p.destinationStay || {};
  lines.push('# ' + p.title);
  lines.push('');
  lines.push('- 行程：' + p.startDate + ' 出发 · 去程+旅居共 ' + p.totalDays + ' 天 · ' + (p.totalKm ? '约 ' + p.totalKm + ' km' : '里程待定'));
  lines.push('- 旅居地停留：' + p.stayDays + ' 天（' + (ds.arriveDate || '') + ' → ' + (ds.leaveDate || '') + '）');
  if (p.recommendedStops && p.recommendedStops.length) lines.push('- 顺路推荐停留：' + p.recommendedStops.join('、'));
  lines.push('');
  lines.push('## 去程分段');
  (p.stages || []).forEach(s => {
    lines.push('');
    lines.push('### 段 ' + s.no + '：' + s.from + ' → ' + s.to + '（' + s.roadLabel + '，' + (s.distanceKm != null ? s.distanceKm + ' km' : '里程待定') + (s.durationHours != null ? '，约 ' + s.durationHours + ' 小时' : '') + '）');
    lines.push('- 日期：' + s.arriveDate + ' 抵达，停留 ' + s.stayDays + ' 天' + (s.roads && s.roads.length ? ' ｜ 主要道路：' + s.roads.join('、') : ''));
    if (s.highlights && s.highlights.length) lines.push('- 沿途推荐：' + s.highlights.map(x => x.name + (x.note ? '（' + x.note + '）' : '')).join('；'));
    if (s.foodList && s.foodList.length) lines.push('- 特色美食：' + s.foodList.join('、'));
    if (s.lodging && s.lodging.hotel) lines.push('- 住宿：' + s.lodging.hotel);
    if (s.lodging && s.lodging.camp) lines.push('- 车宿/营地：' + s.lodging.camp);
    if (!s.isFinal) (s.camps || []).forEach(c => lines.push('- ⛺ 营地：' + c.name + (c.address ? '，' + c.address : '') + (c.tel ? '，电话 ' + c.tel : '')));
  });
  lines.push(''); lines.push('## 旅居地：' + (ds.city || p.destination) + '（' + (ds.days || p.stayDays) + ' 天）');
  if (ds.climate) lines.push('- 气候：' + ds.climate);
  if (ds.bestWindow) lines.push('- 适合窗口：' + ds.bestWindow);
  if (ds.highlights && ds.highlights.length) lines.push('- 推荐：' + ds.highlights.map(x => x.name).join('、'));
  if (ds.foodList && ds.foodList.length) lines.push('- 美食：' + ds.foodList.join('、'));
  if (ds.lodging) lines.push('- 月租住宿：' + ds.lodging);
  if (ds.lifeTips && ds.lifeTips.length) lines.push('- 长住提示：' + ds.lifeTips.join('；'));
  if (ds.camp) lines.push('- 车宿/露营：' + ds.camp);
  (ds.camps || []).forEach(c => lines.push('- ⛺ 营地：' + c.name + (c.address ? '，' + c.address : '') + (c.tel ? '，电话 ' + c.tel : '')));
  lines.push('');
  if (p.returnTrip && p.returnTrip.stages) {
    const rt = p.returnTrip;
    lines.push('## 返程（单独规划）');
    lines.push('- ' + rt.from + ' → ' + rt.to + ' · ' + rt.departDate + ' 出发 · 约 ' + rt.totalDays + ' 天 · ' + (rt.distanceKm ? '约 ' + rt.distanceKm + ' km' : '里程待定'));
    rt.stages.forEach(s => lines.push('- 段 ' + s.no + '：' + s.from + ' → ' + s.to + '（' + s.roadLabel + '，' + (s.distanceKm != null ? s.distanceKm + ' km' : '里程待定') + '）' + (s.highlights && s.highlights.length ? ' ｜ ' + s.highlights.map(x => x.name).join('、') : '')));
  } else {
    lines.push('## 返程'); lines.push('- 未规划');
  }
  lines.push(''); lines.push('## 水源与补给提示');
  (p.waterTips || []).forEach(t => lines.push('- ' + t));
  lines.push(''); lines.push('> ' + (p.disclaimer || ''));
  return lines.join('\n');
}

async function shareDrivePlan() {
  if (!S.drive || !S.drive.plan) return;
  const p = S.drive.plan;
  const md = driveToMarkdown(p);
  trackEvent('share_md', { origin: p.origin, cities: [p.destination], mode: 'drive' });
  try { await navigator.clipboard.writeText(md); alert('自驾行程 Markdown 已复制到剪贴板，可直接粘贴分享'); }
  catch (e) { download('自驾-' + p.destination + '-' + p.startDate + '.md', md, 'text/markdown'); }
}

async function exportDriveAsImage() {
  if (!S.drive || !S.drive.plan) return;
  if (typeof html2canvas !== 'function') { alert('html2canvas 未加载，请检查网络'); return; }
  const btn = document.getElementById('btnDriveExport');
  const old = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
  try {
    const p = S.drive.plan;
    const container = document.createElement('div');
    container.style.cssText = "position:fixed;left:-99999px;top:0;width:720px;padding:24px;background:#070B14;font-family:'PingFang SC','Microsoft YaHei',sans-serif;color:#F1F5FB;";
    const h = document.createElement('div');
    h.style.cssText = 'background:linear-gradient(135deg,#0F1A2E,#162744);border:1px solid rgba(100,181,255,.32);color:#F1F5FB;padding:22px 24px;border-radius:14px;margin-bottom:14px;';
    h.innerHTML = '<div style="font-size:11px;letter-spacing:.14em;color:#64B5FF;margin-bottom:6px;">OBSIDIAN ATLAS · SELF-DRIVE &amp; SLOW TRAVEL</div>' +
      '<div style="font-size:22px;font-weight:700;letter-spacing:-.01em;">' + dEsc(p.origin) + ' → ' + dEsc(p.destination) + ' 自驾旅居 ' + p.totalDays + ' 天</div>' +
      '<div style="font-size:13px;color:#9AA8BE;margin-top:8px;">' + dEsc(p.startDate) + ' 出发 ｜ 旅居 ' + p.stayDays + ' 天 ｜ ' + (p.totalKm ? '约 ' + p.totalKm.toLocaleString('zh-CN') + ' km' : '里程待定') + (p.returnTrip ? ' ｜ 含单独返程' : '') + '</div>';
    container.appendChild(h);
    const clone = document.getElementById('driveCards').cloneNode(true);
    clone.querySelectorAll('.drive-stage').forEach(c => { c.classList.remove('active'); c.style.cursor = 'default'; });
    clone.style.width = '100%';
    container.appendChild(clone);
    const f = document.createElement('div');
    f.style.cssText = 'margin-top:16px;background:linear-gradient(135deg,#0F1A2E,#13223B);border:1px solid rgba(100,181,255,.28);border-radius:14px;padding:18px 20px;display:flex;align-items:center;justify-content:space-between;gap:18px;';
    f.innerHTML = '<div style="min-width:0;flex:1;"><div style="font-size:10.5px;letter-spacing:.14em;color:#64B5FF;margin-bottom:5px;">TRAVEL ATLAS · 俯仰未来</div><div style="font-size:16px;font-weight:700;color:#F1F5FB;margin-bottom:5px;">扫码关注公众号「俯仰未来」</div><div style="font-size:12.5px;color:#9AA8BE;line-height:1.55;">回复「旅行」领免费解锁口令，一键规划自驾旅居分段路线</div><div style="font-size:11.5px;color:#647899;margin-top:8px;">由 travel.ist0neb0y.com 生成</div></div>' +
      '<div style="flex:0 0 96px;width:96px;height:96px;padding:6px;border-radius:10px;background:#EAF1FA;border:1px solid rgba(100,181,255,.35);box-sizing:border-box;"><img src="assets/wechat-qr.png" alt="俯仰未来公众号二维码" style="width:84px;height:84px;display:block;border-radius:4px;object-fit:contain;"></div>';
    container.appendChild(f);
    document.body.appendChild(container);
    if (typeof twemoji === 'object') {
      twemoji.parse(container, { base: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/', folder: '72x72', ext: '.png', className: 'twemoji' });
    }
    await new Promise(resolve => {
      const imgs = container.querySelectorAll('img');
      if (!imgs.length) return resolve();
      let pending = imgs.length;
      const done = () => { if (--pending === 0) resolve(); };
      imgs.forEach(img => { if (img.complete && img.naturalWidth > 0) done(); else { img.onload = img.onerror = done; } });
      setTimeout(resolve, 3000);
    });
    const canvas = await html2canvas(container, { backgroundColor: '#070B14', scale: 2, useCORS: true, logging: false, windowHeight: container.scrollHeight });
    canvas.toBlob(blob => {
      if (!blob) { alert('生成图片失败'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = '自驾-' + p.destination + '-' + p.startDate + '.png'; a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
    container.remove();
    trackEvent('export_image', { origin: p.origin, cities: [p.destination], mode: 'drive' });
    toast('图片已下载，可分享到公众号/朋友圈');
  } catch (e) {
    console.error('drive export failed:', e);
    alert('导出失败：' + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = old; }
  }
}

/* ============ 首页统一输入 → 自驾表单预填 ============ */
function parseDriveSentence(text) {
  const rawFull = String(text || '').trim();
  // 偏好短语（“喜欢人文景观”）不参与地点识别，避免被当成起点/终点
  const raw = rawFull.replace(/喜欢[^，,。；;、\s到至去]{1,8}/g, ' ');
  const preset = {
    origin: '', destination: '', waypoints: [],
    startDate: dAddDays(dYmd(new Date()), 7), stayDays: 30,
    roadPref: 'mixed', camping: false, notes: rawFull.slice(0, 200),
    returnTrip: { enabled: false, departDate: null, endCity: '', roadPref: 'mixed' }
  };
  if (!rawFull) { preset.notes = ''; return preset; }
  const cleanPlace = s => String(s || '')
    .replace(/^[\s:：,，。;；]+/, '')
    .replace(/[，。；;,.!！?？\s]+$/g, '')
    .replace(/^(?:去|到|至|往|前往)/, '')
    .trim().slice(0, 20);
  const cutTail = s => String(s || '')
    .replace(/(?:途经|经过|顺路|沿途玩|沿途去|中途|旅居|停留|住|呆|待|玩|含返程|返程|回程|露营|车宿|\d+\s*天).*$/, '')
    .trim();

  if (/(露营|车宿|房车|住车上)/.test(raw)) preset.camping = true;
  if (/(返程|回程|往返|来回|原路返回)/.test(raw)) preset.returnTrip.enabled = true;
  if (/(国道|不走高速|少走高速|省道)/.test(raw)) preset.roadPref = 'national';
  else if (/(高速优先|全程高速|尽量走高速|多走高速)/.test(raw)) preset.roadPref = 'highway';

  // 起止点简写：例如 “西安至北海 / 西安→北海 / 西安到北海”
  const pair = raw.match(/(?:从|由|自)?([\u4e00-\u9fa5A-Za-z·]{2,12})\s*(?:至|到|→|->|—|－)\s*([\u4e00-\u9fa5A-Za-z·]{2,12})/);
  if (pair) {
    preset.origin = cleanPlace(cutTail(pair[1]));
    preset.destination = cleanPlace(cutTail(pair[2]));
  } else {
    // 明确字段优先：起点/出发地、终点/目的地/旅居地
    const explicitOrigin = raw.match(/(?:起点|出发地|出发城市)\s*[:：为是]?\s*([\u4e00-\u9fa5A-Za-z·]{2,12})/);
    const explicitDest = raw.match(/(?:终点|目的地|旅居地|目的地城市)\s*[:：为是]?\s*([\u4e00-\u9fa5A-Za-z·]{2,12})/);
    // 出发地：优先匹配 “X出发”，否则匹配 “从X自驾/去/到”
    let m = explicitOrigin || raw.match(/(?:从)?([\u4e00-\u9fa5A-Za-z·]{2,12}?)(?:出发|启程|动身)/);
    if (!m) m = raw.match(/从([\u4e00-\u9fa5A-Za-z·]{2,12}?)(?:自驾|开车|走|去|到|前往)/);
    if (m) preset.origin = cleanPlace(cutTail(m[1]));

    // 目的地：明确字段优先，否则匹配 “去/到/至/前往 + 城市”
    m = explicitDest || raw.match(/(?:自驾|开车|出发)?(?:去|到|至|前往|目的地(?:是|为)?|终点(?:是|为)?)([\u4e00-\u9fa5A-Za-z·]{2,12})/);
    if (m) preset.destination = cleanPlace(cutTail(m[1]));
  }
  let m = null;

  // 途经城市：匹配 “途经/经过/顺路/中途 + 城市列表”
  m = raw.match(/(?:途经|经过|顺路|沿途玩|沿途去|中途(?:玩|去|停)?)[:：]?([^，。；;,.!！?？]+)/);
  if (m) {
    const seg = cutTail(m[1]);
    preset.waypoints = seg.split(/[、,，/和及与\s]+/).map(cleanPlace)
      .filter(x => x && x !== preset.origin && x !== preset.destination).slice(0, 6);
  }

  // 旅居天数：先识别“半个月/一周/中文数字”，再识别阿拉伯数字
  const cnStay = raw.match(/(?:旅居|停留|住|呆|待|玩)\s*(半个月|一周|[一二两三四五六七八九十]{1,3})\s*天?/);
  if (cnStay) {
    const token = cnStay[1];
    const cnMap = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
    const cnNumber = s => s === '十' ? 10 : s.length === 1 ? cnMap[s] : s.endsWith('十') ? cnMap[s[0]] * 10 : s.startsWith('十') ? 10 + (cnMap[s[1]] || 0) : null;
    const n = token === '半个月' ? 15 : token === '一周' ? 7 : cnNumber(token);
    if (n >= 1 && n <= 365) preset.stayDays = n;
  } else {
    m = raw.match(/旅居\s*(\d{1,3})\s*天/) || raw.match(/(?:停留|住|呆|待|玩)\s*(\d{1,3})\s*天/) || raw.match(/(\d{1,3})\s*天/);
    if (m) { const n = parseInt(m[1], 10); if (n >= 1 && n <= 365) preset.stayDays = n; }
  }

  // 出发日期
  const dm = raw.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (dm) {
    const sd = dm[1] + '-' + dPad2(dm[2]) + '-' + dPad2(dm[3]);
    if (!isNaN(new Date(sd + 'T00:00:00').getTime())) preset.startDate = sd;
  } else if (/明天/.test(raw)) preset.startDate = dAddDays(dYmd(new Date()), 1);
  else if (/后天/.test(raw)) preset.startDate = dAddDays(dYmd(new Date()), 2);
  else if (/今天/.test(raw)) preset.startDate = dYmd(new Date());
  else {
    const rm = raw.match(/(\d{1,2})\s*天后/);
    if (rm) preset.startDate = dAddDays(dYmd(new Date()), parseInt(rm[1], 10) || 0);
  }
  return preset;
}
/* AI 的 notes 可能漏掉偏好短语，补回本地原文里的“喜欢X” */
function mergeDriveNotes(base, rawText) {
  const notes = String(base || '');
  const extra = (String(rawText || '').match(/喜欢[^，,。；;、\s到至去]{1,8}/g) || [])
    .filter((p, i, arr) => arr.indexOf(p) === i)
    .filter(p => !notes.includes(p) && !notes.includes(p.slice(2)));
  if (!extra.length) return notes;
  return (notes ? notes + '；' : '') + extra.join('、');
}
function mergeDrivePreset(local, ai) {
  const has = v => v !== null && v !== undefined && v !== '';
  const pick = (a, b) => has(a) ? a : b;
  const road = v => ['highway', 'national', 'mixed'].includes(v) ? v : null;
  const ret = ai && ai.returnTrip && typeof ai.returnTrip === 'object' ? ai.returnTrip : {};
  const localRet = local.returnTrip || {};
  return {
    ...local,
    origin: pick(ai.origin, local.origin),
    destination: pick(ai.destination, local.destination),
    waypoints: Array.isArray(ai.waypoints) ? ai.waypoints : local.waypoints,
    startDate: pick(ai.startDate, local.startDate),
    stayDays: Number.isInteger(ai.stayDays) ? ai.stayDays : local.stayDays,
    roadPref: road(ai.roadPref) || local.roadPref,
    camping: typeof ai.camping === 'boolean' ? ai.camping : local.camping,
    notes: mergeDriveNotes(pick(ai.notes, local.notes), local.notes),
    returnTrip: {
      enabled: typeof ret.enabled === 'boolean' ? ret.enabled : !!localRet.enabled,
      departDate: pick(ret.departDate, localRet.departDate),
      endCity: pick(ret.endCity, localRet.endCity),
      roadPref: road(ret.roadPref) || localRet.roadPref || 'mixed'
    }
  };
}

async function parseDriveRemote(text) {
  if (typeof API_BASE === 'undefined' || !API_BASE || API_BASE.includes('xxxx')) return null;
  try {
    const headers = typeof aiHeaders === 'function'
      ? aiHeaders()
      : { 'Content-Type': 'application/json' };
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    let r;
    try {
      r = await fetch(API_BASE + '/api/parse-drive', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text }),
        signal: ctrl ? ctrl.signal : undefined
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (r.status === 429) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    return data && data.source === 'ai' ? data : null;
  } catch (e) {
    console.warn('drive parse api failed, fallback regex:', e);
    return null;
  }
}

function openDriveFromHome(text, preset) {
  openDriveForm(false, preset || parseDriveSentence(text));
}

/* ============ 初始化 ============ */
(function initDrive() {
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el[ev] = fn; };
  on('btnDriveSubmit', 'onclick', submitDrive);
  on('d_return', 'onchange', syncReturnBox);
  on('d_origin', 'oninput', syncReturnBox);
  const re = document.getElementById('d_return_end');
  if (re) re.addEventListener('input', () => { re.dataset.touched = '1'; });
  document.querySelectorAll('#exDrive .example-chip').forEach(c => {
    c.onclick = () => {
      const inp = document.getElementById('askInput');
      if (!inp) return;
      inp.value = c.dataset.t || '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));  // 只填入示例，给用户修改机会，不自动开始规划
      inp.focus();
      try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {}
    };
  });
  document.querySelectorAll('.drive-ex').forEach(c => {
    c.onclick = () => {
      const el = id => document.getElementById(id);
      el('d_origin').value = c.dataset.o || '';
      el('d_dest').value = c.dataset.d || '';
      el('d_waypoints').value = c.dataset.w || '';
      el('d_stay').value = c.dataset.s || 30;
      el('d_camping').checked = c.dataset.c === '1';
      el('d_return').checked = c.dataset.r === '1';
      el('d_return_end').value = c.dataset.r === '1' ? (c.dataset.o || '') : '';
      const sd = el('d_start').value || dAddDays(dYmd(new Date()), 7);
      el('d_start').value = sd;
      el('d_return_date').value = c.dataset.r === '1' ? dAddDays(sd, (parseInt(el('d_stay').value, 10) || 30) + 5) : '';
      el('d_return_pref').value = 'mixed';
      el('d_roadpref').value = 'mixed';
      syncReturnBox();
    };
  });
  // 恢复上次自驾方案（若同时存在普通行程的本地记录，则优先普通行程）
  try {
    const saved = loadDriveState();
    if (saved && !localStorage.getItem(LS_KEY)) {
      S.drive = { form: saved.form, plan: saved.plan, source: saved.source || 'cache' };
      renderDriveResult();
    }
  } catch (e) {}
})();
