// نظام إدارة الحضانة — الواجهة
const SUPABASE_URL = 'https://xkxxerugkhldumsqclwl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_gqeRdm0StWcSkyXCaYqQYQ_9moeD43_';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// v133 · small read cache so switching tabs does not refetch everything, cleared on any write
const _wbCache = new Map();
const WB_CACHE_MS = 30000;
// v138 · reports cache (own map, cleared on any write)
const _repCache = new Map();
const REP_TTL_MS = 60000;
function invalidateCache() { _wbCache.clear(); }
async function cached(key, fn, ttl) {
  const hit = _wbCache.get(key);
  const now = Date.now();
  if (hit && now - hit.t < (ttl || WB_CACHE_MS)) return hit.v;
  const v = await fn();
  _wbCache.set(key, { t: now, v });
  return v;
}
try {
  const _from = sb.from.bind(sb), _rpc = sb.rpc.bind(sb);
  sb.from = (t) => {
    const q = _from(t);
    ['insert', 'update', 'delete', 'upsert'].forEach(m => {
      if (typeof q[m] === 'function') {
        const orig = q[m].bind(q);
        q[m] = (...a) => { invalidateCache(); _repCache.clear(); return orig(...a); };
      }
    });
    return q;
  };
  sb.rpc = (...a) => { invalidateCache(); return _rpc(...a); };
} catch (e) {}
// v145 · never leave the boot splash on screen
function wbBootFail(msg) {
  try {
    const appEl = document.getElementById('app');
    if (!appEl) return;
    appEl.innerHTML = `<div class="card center" style="max-width:420px;margin:40px auto"><p class="err">${esc(msg || 'حصل خطأ أثناء التحميل')}</p>
      <div class="row"><button type="button" onclick="location.replace(location.pathname + '?fresh=' + Date.now())">إعادة التحميل</button></div></div>`;
  } catch (e) {}
}
window.addEventListener('error', () => { const a = document.getElementById('app'); if (a && a.querySelector('.loading')) wbBootFail('حصل خطأ أثناء التحميل'); });
window.addEventListener('unhandledrejection', () => { const a = document.getElementById('app'); if (a && a.querySelector('.loading')) wbBootFail('حصل خطأ أثناء التحميل'); });

function paintSkeleton() {
  const v = document.getElementById('view');
  if (!v) return;
  v.innerHTML = `<div class="card skel"><div class="skel-line w40"></div><div class="skel-line w70"></div><div class="skel-line w55"></div><div class="skel-line w70"></div></div>`;
}

// ---------- phone push notifications (opt-in, parents only) ----------
const VAPID_PUBLIC = 'BOIMlUy0ZnVaQAbsjCjCuJRH5pHvZHX7buyHPbAjWzdZTScNK19U2G9OORdMEV9g39vRzqLkOX09OMDsnz2nwjY';
function b64ToU8(s) { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function pushSupported() { return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window); }
function pushCardHtml() {
  if (!pushSupported()) return '';
  setTimeout(function tryInit(n){ n = n || 0; if (document.getElementById('pushCard')) initPushCard(); else if (n < 25) setTimeout(function(){ tryInit(n + 1); }, 200); }, 350);
  return `<div class="card" id="pushCard" style="display:none">
    <div class="row" style="align-items:center;gap:10px">
      <div style="flex:1">
        <strong id="pushTitle">إشعارات الموبايل</strong>
        <div class="meta" id="pushMeta">فعّل الإشعارات عشان يوصلك تنبيه أول ما يتم تسجيل متابعة يوم طفلك.</div>
      </div>
      <button type="button" class="small" id="pushBtn" data-nowork>تفعيل الإشعارات</button>
      <button type="button" class="small ghost" id="pushClose" data-nowork aria-label="إغلاق" title="إغلاق">✕</button>
    </div>
  </div>`;
}
async function initPushCard() {
  const card = document.getElementById('pushCard');
  const btn = document.getElementById('pushBtn');
  const meta = document.getElementById('pushMeta');
  const title = document.getElementById('pushTitle');
  if (!card || !btn) return;
  // v211: the banner can be closed for the session. Inside Settings it always shows,
  // so the state stays discoverable after it has been dismissed elsewhere.
  const inSettings = !!(card.closest && card.closest('#setPushSlot'));
  const closeBtn = document.getElementById('pushClose');
  if (closeBtn) closeBtn.style.display = inSettings ? 'none' : '';
  if (!inSettings && sessionStorage.getItem('wb_push_closed') === '1') { card.style.display = 'none'; return; }
  card.style.display = '';
  if (closeBtn && !inSettings) closeBtn.onclick = () => {
    try { sessionStorage.setItem('wb_push_closed', '1'); } catch (e) {}
    card.style.display = 'none';
  };
  let on = false;
  try { const reg = await navigator.serviceWorker.getRegistration(); const s = reg ? await reg.pushManager.getSubscription() : null; on = !!s; } catch (e) {}
  const perm = (typeof Notification !== 'undefined') ? Notification.permission : 'default';
  if (on) {
    if (title) title.textContent = L2('الإشعارات مفعّلة', 'Notifications are on');
    if (meta) meta.textContent = L2('هيوصلك تنبيه على الجهاز ده أول ما يتم تسجيل متابعة يوم طفلك.', "You'll get an alert on this device as soon as your child's daily record is saved.");
    btn.textContent = L2('إلغاء التفعيل', 'Turn off');
    btn.style.display = '';
    btn.onclick = window.disablePush;
  } else if (perm === 'denied') {
    if (title) title.textContent = L2('الإشعارات مقفولة', 'Notifications are blocked');
    if (meta) meta.textContent = L2('المتصفح قافل الإشعارات للموقع ده. افتح إعدادات الموقع في المتصفح وفعّل الإشعارات، وبعدها ارجع هنا.', 'Your browser is blocking notifications for this site. Allow them from the browser site settings, then come back here.');
    btn.style.display = 'none';
  } else {
    if (title) title.textContent = L2('فعّل إشعارات الموبايل', 'Turn on mobile notifications');
    if (meta) meta.textContent = L2('الإشعارات لسه مش مفعّلة على الجهاز ده. فعّلها عشان يوصلك تنبيه أول ما يتم تسجيل متابعة يوم طفلك.', "Notifications are still off on this device. Turn them on to get an alert as soon as your child's daily record is saved.");
    btn.textContent = L2('تفعيل الإشعارات', 'Turn on');
    btn.style.display = '';
    btn.onclick = window.enablePush;
  }
}
window.enablePush = async () => {
  try {
    if (!pushSupported()) { toast('المتصفح ده مش بيدعم الإشعارات'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('الإشعارات مرفوضة من إعدادات المتصفح'); return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(VAPID_PUBLIC) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subscriptions').upsert({ user_id: S.profile.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
    if (error) { toast(friendlyDbError(error)); return; }
    toast('تم تفعيل الإشعارات');
  } catch (e) { toast('تعذر تفعيل الإشعارات على الجهاز ده'); }
  initPushCard();
};
window.disablePush = async () => {
  await unbindPush();
  toast('تم إلغاء تفعيل الإشعارات');
  initPushCard();
};
async function unbindPush() {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const s = reg ? await reg.pushManager.getSubscription() : null;
    if (!s) return;
    const ep = s.endpoint;
    try { await sb.from('push_subscriptions').delete().eq('endpoint', ep); } catch (e) {}
    await s.unsubscribe();
  } catch (e) {}
}


const app = document.getElementById('app');
let S = { session: null, profile: null, tab: 'children', page: null, openChild: null, editId: null, editingChild: null, children: [], accounts: [], records: [], options: [] };

const ROLE_AR = { owner: 'صاحب الحضانة', employee: 'موظف', parent: 'ولي أمر' };
const ROLE_EN = { owner: 'Nursery owner', employee: 'Employee', parent: 'Parent' };
const roleLabel = r => L2(ROLE_AR[r] || r || '', ROLE_EN[r] || r || '');
const ATT_AR = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بإذن' };
const ATT_EN = { present: 'Present', absent: 'Absent', late: 'Late', excused: 'Excused' };
const isEN = () => !!(window.WB && window.WB.lang() === 'en');
const L2 = (ar, en) => (isEN() ? en : ar);
const T = s => (window.WB ? window.WB.tr(s) : s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isTodayCairo = ts => { if (!ts) return false; try { return new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }) === today(); } catch (e) { return false; } };
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const WB_BUILD = 'v218 · 2026-12-18';
try { window.WB_BUILD = WB_BUILD; } catch (e) {}
function paintBuild() {
  let el = document.getElementById('wbBuild');
  if (!el) {
    el = document.createElement('div');
    el.id = 'wbBuild';
    el.style.cssText = 'position:fixed;bottom:6px;inset-inline-start:8px;font-size:11px;color:#8a988f;opacity:.75;z-index:5;pointer-events:none';
    document.body.appendChild(el);
  }
  el.textContent = WB_BUILD;
}
const fmt = d => d ? new Date(d).toLocaleDateString((window.WB && window.WB.lang() === 'en') ? 'en-GB' : 'ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }) : '—';
const GRACE_DAYS = 5;
const payLocked = c => {
  if (!c || c.payment_status !== 'unpaid' || !c.payment_due_date) return false;
  const d = new Date(c.payment_due_date + 'T00:00:00');
  d.setDate(d.getDate() + GRACE_DAYS);
  return isoLocal(d) < today();
};
const arNum = n => (window.WB && window.WB.lang() === 'en') ? String(n) : Number(n).toLocaleString('ar-EG');
const fmtFull = d => d ? new Date(d + 'T00:00:00').toLocaleDateString((window.WB && window.WB.lang() === 'en') ? 'en-GB' : 'ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : '—';
function toast(m) { clearBusyAll(); const t = document.getElementById('toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); setTimeout(clearBusyAll, 0); }
// v217 · a toast belongs to the screen that raised it — never let it survive a screen change
function hideToast() { const t = document.getElementById('toast'); if (!t) return; t.classList.remove('show'); t.textContent = ''; }
const OPT_LABEL_MAX = 40;
// v217 · the message sits under the field that needs attention, not only next to the save button
function clearFieldErrors() {
  document.querySelectorAll('.fielderr').forEach(e => e.remove());
  document.querySelectorAll('.field-invalid').forEach(e => e.classList.remove('field-invalid'));
}
function markFieldError(id, msg) {
  const f = document.getElementById(id);
  if (!f) return;
  f.classList.add('field-invalid');
  const p = document.createElement('p');
  p.className = 'err fielderr';
  p.textContent = msg;
  f.insertAdjacentElement('afterend', p);
  const drop = () => { f.classList.remove('field-invalid'); if (p.parentNode) p.remove(); };
  f.addEventListener('change', drop, { once: true });
  f.addEventListener('input', drop, { once: true });
  try { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { try { f.focus(); } catch (e2) {} }
}
function err(e) { return e && (e.message || e.error_description || e.details || JSON.stringify(e)); }

// ---------- حالة التحميل على الأزرار ----------
function showOverlay(on, force) {
  if (!force) { const old = document.getElementById('wbOverlay'); if (old) old.remove(); return; }
  let ov = document.getElementById('wbOverlay');
  if (on) {
    if (ov) return;
    ov = document.createElement('div');
    ov.id = 'wbOverlay';
    ov.innerHTML = `<img src="logo.jpg" class="wb-logo" width="104" height="104" alt=""><div class="wb-overlay-text">${T('جارٍ التنفيذ…')}</div>`;
    document.body.appendChild(ov);
  } else if (ov) { ov.remove(); }
}
function setBusy(btn, on) {
  if (!btn) return;
  if (on) {
    if (btn.dataset.busy) return;
    btn.dataset.busy = '1';
    btn.disabled = true;
    btn.classList.add('is-busy');
    setTimeout(() => setBusy(btn, false), 10000);
  } else {
    if (!btn.dataset.busy) return;
    delete btn.dataset.busy;
    btn.disabled = false;
    btn.classList.remove('is-busy');
  }
}
function clearBusyAll() { document.querySelectorAll('[data-busy]').forEach(b => { delete b.dataset.busy; b.disabled = false; b.classList.remove('is-busy'); }); showOverlay(false); }
// أي رسالة خطأ أو نهاية حوار بتحرر كل الأزرار
new MutationObserver(muts => {
  for (const m of muts) {
    const t = m.target;
    if (t.nodeType === 1 && t.classList && t.classList.contains('err') && (t.textContent || '').trim()) clearBusyAll();
    if (m.type === 'childList' && t.querySelectorAll) t.querySelectorAll('.err').forEach(e => { if ((e.textContent || '').trim()) clearBusyAll(); });
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
document.addEventListener('click', ev => {
  const btn = ev.target.closest && ev.target.closest('button');
  if (!btn || btn.closest('.tabs') || btn.closest('#wbTools') || btn.dataset.busy) return;
  if (btn.hasAttribute('data-cancel') || btn.hasAttribute('data-nowork') || btn.closest('#wbOverlay')) return;
  const isWork = btn.type === 'submit' || Array.from(btn.attributes).some(a => a.name.indexOf('data-') === 0);
  const form = btn.form || (btn.closest && btn.closest('form'));
  if (btn.type === 'submit' && form && !form.checkValidity()) return; // سيب المتصفح يعرض رسالة الحقل الناقص
  if (isWork) setTimeout(() => setBusy(btn, true), 0);
}, true);
document.addEventListener('submit', ev => {
  const b = ev.target.querySelector && ev.target.querySelector('button[type=submit]');
  if (!b) return;
  // v216 · an incomplete form is rejected by the app's own validation, so the button must stay usable
  if (ev.target.checkValidity && !ev.target.checkValidity()) return;
  setTimeout(() => setBusy(b, true), 0);
}, true);

// ---------- boot ----------
let bootInFlight = null;
sb.auth.onAuthStateChange((_e, session) => { S.session = session; boot(); });
function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (bootInFlight) return bootInFlight;
  bootInFlight = bootRun().finally(() => { bootInFlight = null; });
  return bootInFlight;
}
async function bootRun() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  if (!S.session) { S.profile = null; return renderLogin(); }
  const { data: p, error } = await sb.from('profiles').select('*').eq('id', S.session.user.id).maybeSingle();
  if (error) { app.innerHTML = `<div class="card center"><p class="err">${esc(err(error))}</p></div>`; return; }
  S.profile = p;
  if (!p) return renderNoProfile();
  sb.rpc('touch_last_login').then(() => {}, () => {});
  if (p.must_change_password && !S.pwCleared) return renderChangePass();
  renderApp();
  window.__wbBooted = true;
  setTimeout(warmCaches, 30);
}

// v163 - fetch the next screens' data in the background so the first click is instant
function warmCaches() {
  try {
    const p = S.profile;
    if (!p) return;
    if (p.role === 'owner' || p.role === 'employee') {
      loadChildren().catch(() => {});
      loadProgress().catch(() => {});
      cached('todayRecs', () => sb.from('daily_records').select('child_id,attendance,attendance_locked_at').eq('record_date', today())).catch(() => {});
      if (p.role === 'owner') {
        cached('parents', () => sb.from('profiles').select('id,full_name,role,phone,national_id,birth_date,must_change_password,last_login_at').eq('role', 'parent')).catch(() => {});
      }
    }
  } catch (e) {}
}

window.addEventListener('popstate', () => {
  try {
    if (!S.profile) return;
    const h = String(location.hash || '').replace('#', '');
    const t = h || 'home';
    if (t === S.tab) return;
    S.tab = t;
    S.page = t === 'childadd' ? 'childAdd' : null;
    S.openChild = null; S.editingChild = null;
    renderApp();
  } catch (e) {}
});

window.__wbRerender = () => {
  if (S.profile) { renderApp(); } else { boot(); }
};

// ---------- login ----------
function renderLogin(msg = '') {
  paintBuild();
  app.innerHTML = `
  <div class="loginwrap">
    <div class="lgbrand">
      <img src="logo.jpg" alt="Wonder Bloom Nursery" class="lgbrand-logo">
    </div>
    <div class="lgpill"><span class="lgdot"></span>${L2('حضانة وندر بلوم · أكتوبر', 'Wonder Bloom Nursery · October')}</div>
    <h1 class="lgtitle">${L2('أهلاً بيك', 'Welcome')}<br><span class="lggrad">${L2('من تاني', 'back again')}</span></h1>
    <p class="lgsub">${L2('سجّل دخولك وتابع يوم طفلك أول بأول', "Sign in and follow your child's day")}</p>
    <div class="card lgcard">
      <form id="loginForm" novalidate>
        <label>${L2('البريد الإلكتروني أو رقم التليفون', 'Email or phone number')}</label>
        <input type="text" id="email" required autocomplete="username">
        <label>${L2('كلمة المرور', 'Password')}</label>
        <input type="password" id="password" required autocomplete="current-password">
        <div class="row" style="margin-top:14px"><button type="submit" class="grow">${L2('دخول', 'Sign in')}</button></div>
        <p class="err" id="loginErr">${esc(msg)}</p>
      </form>
      <p class="lghint">${L2('المعلّمين بيدخلوا من نفس الشاشة بنفس بيانات الحساب', 'Staff sign in from this same screen with their account')}</p>
      <div id="setupBox"></div>
    </div>
    <div class="lglinks">
      <button type="button" class="lglnk" id="lgForgot">${L2('نسيت كلمة المرور؟', 'Forgot password?')}</button>
      <button type="button" class="lglnk" id="lgAdmin">${L2('كلّم الإدارة', 'Contact admin')}</button>
    </div>
  </div>`;
  const adminPhone = async () => {
    try {
      const { data } = await sb.from('app_settings').select('value').eq('name', 'admin_phone').maybeSingle();
      return normPhone((data && data.value) || '');
    } catch (e) { return ''; }
  };
  // open the tab inside the click itself: a window.open that happens after an await is dropped,
  // which is what used to leave the parent staring at a blank tab
  const openAdminWa = kind => {
    const txt = kind === 'reset'
      ? L2('السلام عليكم، عايز أعيد تعيين كلمة المرور بتاعتي على نظام وندر بلوم. اسمي: ', 'Hello, I would like to reset my password on the Wonder Bloom system. My name: ')
      : L2('السلام عليكم، محتاج أكلّم الإدارة بخصوص نظام وندر بلوم.', 'Hello, I would like to contact the administration about the Wonder Bloom system.');
    let w = null;
    try { w = window.open('', '_blank'); } catch (e) {}
    adminPhone().then(ph => {
      if (!ph || ph.length < 8) {
        if (w) { try { w.close(); } catch (e) {} }
        toast(L2('لسه مفيش رقم إدارة متسجل — كلّم الحضانة على رقمها المعتاد', 'No admin number is set yet — please use the nursery usual number'));
        return;
      }
      const url = 'https://wa.me/' + ph + '?text=' + encodeURIComponent(txt);
      if (w) { try { w.location.href = url; return; } catch (e) {} }
      window.open(url, '_blank');
    }).catch(() => { if (w) { try { w.close(); } catch (e) {} } });
  };
  const lgf = document.getElementById('lgForgot');
  if (lgf) lgf.onclick = () => openAdminWa('reset');
  const lga = document.getElementById('lgAdmin');
  if (lga) lga.onclick = () => openAdminWa('admin');
  document.getElementById('loginForm').onsubmit = async ev => {
    ev.preventDefault();
    const raw = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const errEl = document.getElementById('loginErr');
    const btn = document.querySelector('#loginForm button[type=submit]');
    errEl.textContent = '';
    if (!raw || !password) { errEl.textContent = 'اكتب البريد الإلكتروني أو رقم التليفون وكلمة المرور'; return; }
    if (btn) setBusy(btn, true);
    try {
      const attempt = async e => (await sb.auth.signInWithPassword({ email: e, password })).error;
      let error;
      if (raw && !raw.includes('@')) {
        const ph = normPhone(raw);
        error = await attempt(ph + '@wonderbloom.app');
        if (error) {
          const { data: realEmail } = await sb.rpc('email_for_phone', { p_phone: ph });
          if (realEmail) error = await attempt(realEmail);
        }
      } else {
        error = await attempt(raw);
      }
      if (error) {
        const netErr = /fetch|network|timeout|load failed|failed to load/i.test(error.message || '');
        errEl.textContent = netErr ? 'تعذر الاتصال بالسيرفر — اتأكد من الإنترنت وجرب تاني' : 'بيانات الدخول غير صحيحة';
        if (btn) setBusy(btn, false);
        return;
      }
      // v211: a fresh sign-in brings the notifications banner back, even if it was closed earlier
      try { sessionStorage.removeItem('wb_push_closed'); } catch (e) {}
    } catch (e) {
      errEl.textContent = 'تعذر الاتصال، جرب تاني';
      if (btn) setBusy(btn, false);
      return;
    }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    S.navInit = false; S.tab = 'home'; S.page = null; S.openChild = null; S.editingChild = null;
    boot();
  };
  sb.rpc('owner_exists').then(({ data, error }) => {
    if (error) return;
    if (data === false) {
      document.getElementById('setupBox').innerHTML = `
        <hr style="border:none;border-top:1px solid var(--line);margin:18px 0">
        <h3>أول تشغيل: إنشاء حساب صاحب الحضانة</h3>
        <form id="ownerForm" novalidate>
          <label>الاسم</label><input id="oName" required>
          <label>${L2('البريد الإلكتروني', 'Email')}</label><input id="oEmail" type="email" required>
          <label>كلمة المرور</label><input id="oPass" type="password" minlength="6" required>
          <div class="row" style="margin-top:14px"><button type="submit" class="grow">إنشاء الحساب</button></div>
          <p class="err" id="oErr"></p>
        </form>`;
      document.getElementById('ownerForm').onsubmit = async ev => {
        ev.preventDefault();
        const el = document.getElementById('oErr'); el.textContent = '';
        const email = document.getElementById('oEmail').value.trim();
        const password = document.getElementById('oPass').value;
        const name = document.getElementById('oName').value.trim();
        if (!name) { el.textContent = 'اكتب الاسم'; return; }
        if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { el.textContent = 'اكتب بريد إلكتروني صح'; return; }
        if (!password || password.length < 6) { el.textContent = 'كلمة المرور ٦ حروف على الأقل'; return; }
        const { error: e1 } = await sb.auth.signUp({ email, password });
        if (e1) { el.textContent = err(e1); return; }
        const { error: e2 } = await sb.rpc('claim_owner', { p_full_name: name, p_phone: null });
        if (e2) { el.textContent = err(e2); return; }
        toast('تم إنشاء حساب صاحب الحضانة');
        boot();
      };
    }
  });
}

function renderChangePass() {
  app.innerHTML = `
  <div class="card center">
    <img class="logo-big" src="logo.jpg" width="130" height="130" decoding="async" alt="Wonder Bloom Nursery">
    <h2 style="text-align:center">تغيير كلمة المرور</h2>
    <p class="hint" style="text-align:center">دي أول مرة تدخل بحسابك. حدّد كلمة مرور جديدة قبل ما تكمل.</p>
    <form id="chgForm" novalidate>
      <label>كلمة المرور الجديدة (6 أحرف على الأقل)</label>
      <input type="password" id="np1" minlength="6" required autocomplete="new-password">
      <label>تأكيد كلمة المرور</label>
      <input type="password" id="np2" minlength="6" required autocomplete="new-password">
      <div class="row" style="margin-top:14px"><button type="submit" class="grow">حفظ كلمة المرور</button></div>
      <p class="err" id="chgErr"></p>
    </form>
  </div>`;
  document.getElementById('chgForm').onsubmit = async ev => {
    ev.preventDefault();
    const el = document.getElementById('chgErr'); el.textContent = '';
    const p1 = document.getElementById('np1').value, p2 = document.getElementById('np2').value;
    if (!p1 || p1.length < 6) { el.textContent = 'كلمة المرور ٦ حروف على الأقل'; return; }
    if (!p2) { el.textContent = 'أكد كلمة المرور'; return; }
    if (p1 !== p2) { el.textContent = L2('كلمتا المرور غير متطابقتين', 'The two passwords do not match'); return; }
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) { el.textContent = friendlyDbError(error); return; }
    const { error: e2 } = await sb.rpc('clear_must_change_password');
    if (e2) { el.textContent = err(e2); return; }
    S.profile.must_change_password = false;
    S.pwCleared = true;
    renderApp();
    toast('تم تغيير كلمة المرور');
  };
}
function renderNoProfile() {
  app.innerHTML = `<div class="card center">
    <h2>${L2('لا يوجد حساب مرتبط','No linked account')}</h2>
    <p class="hint">هذا الحساب غير مفعّل في النظام. تواصل مع صاحب الحضانة.</p>
    <button type="button" class="ghost" data-nowork onclick="logout()">${L2('خروج', 'Sign out')}</button></div>`;
}
window.logout = () => {
  clearBusyAll();
  window.__wbForceLight = false;
  try { document.body.classList.remove('theme-girls', 'theme-boys', 'is-parent'); } catch (e) {}
  try { if (window.WB && window.WB.apply) window.WB.apply(); } catch (e) {}
  try { unbindPush(); } catch (e) {}
  try { sessionStorage.removeItem('wb_push_closed'); } catch (e) {}
  S.profile = null; S.greeted = false; S.q = ''; S.page = null; S.openChild = null; S.editingChild = null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  S.navInit = false; S.tab = 'home';
  renderLogin();
  setTimeout(clearBusyAll, 50);
  const done = sb.auth.signOut().catch(() => {});
  Promise.race([done, new Promise(r => setTimeout(r, 2500))]).finally(() => clearBusyAll());
  return Promise.resolve();
};

// ---------- welcome animation ----------
function showWelcome(name) {
  const h = new Date().getHours();
  const greet = h < 12 ? 'صباح الخير' : 'مساء الخير';
  const first = (name || '').trim().split(/\s+/)[0] || '';
  const el = document.createElement('div');
  el.id = 'welcome';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="sunglow"></div><div class="sunrays"></div><div class="wrap">
      <img class="wlogo" src="logo.jpg" width="112" height="112" alt="">
      <div class="welcomename">${greet}${first ? '، ' + esc(first) : ''}</div>
      <div class="welcomesub">Wonder Bloom Nursery</div>
      <div class="wbar"></div>
    </div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 520);
}



// ---------- password confirmation ----------
function askPassword(title) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(24,28,45,.5);display:flex;align-items:center;justify-content:center;z-index:120;padding:16px';
    ov.innerHTML = `<div class="card" style="max-width:380px;width:100%;margin:0">
      <h3>${esc(title)}</h3>
      <p class="hint">${L2('السجلات كلها بتفضل محفوظة وتقدر ترجّعه في أي وقت. اكتب كلمة المرور بتاعتك للتأكيد.', 'All records are kept and you can restore it at any time. Enter your password to confirm.')}</p>
      <input type="password" id="pwConfirm" autocomplete="current-password">
      <div class="row" style="margin-top:12px"><button type="button" id="pwOk" class="danger">${L2('تأكيد الأرشفة', 'Confirm archive')}</button><button type="button" class="ghost" id="pwNo">${L2('إلغاء', 'Cancel')}</button></div></div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector('#pwConfirm'); inp.focus();
    const done = v => { ov.remove(); if (!v) clearBusyAll(); resolve(v); };
    ov.querySelector('#pwOk').onclick = () => done(inp.value || null);
    ov.querySelector('#pwNo').onclick = () => done(null);
    inp.onkeydown = e => { if (e.key === 'Enter') done(inp.value || null); };
  });
}
function confirmPaid(c) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(24,28,45,.5);display:flex;align-items:center;justify-content:center;z-index:120;padding:16px';
    ov.innerHTML = `<div class="card" style="max-width:380px;width:100%;margin:0">
      <h3>${L2('تأكيد تسجيل الدفع', 'Confirm payment')}</h3>
      <p><b>${esc(c.full_name || '')}</b><br>${L2('المبلغ', 'Amount')}: <b>${arNum(Number(c.monthly_fee || 0))} ${L2('ج.م', 'EGP')}</b><br>${L2('هيتسجل مدفوع بتاريخ', 'Will be recorded as paid on')}: <b>${fmt(today())}</b></p>
      <p class="err">${L2('بعد التأكيد الحالة بتتقفل ومينفعش ترجع غير مدفوع.', 'After confirming, the status is locked and cannot go back to unpaid.')}</p>
      <div class="row"><button type="button" id="cpOk">${L2('تأكيد الدفع', 'Confirm payment')}</button><button type="button" class="ghost" id="cpNo">${L2('إلغاء', 'Cancel')}</button></div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#cpOk').onclick = () => { ov.remove(); resolve(true); };
    ov.querySelector('#cpNo').onclick = () => { ov.remove(); clearBusyAll(); resolve(false); };
  });
}
const amtOf = c => Number(c.paid_amount != null ? c.paid_amount : (c.monthly_fee || 0));
function recBy(r, names) {
  const creator = r.author_name || names[r.created_by] || '';
  const editor = r.editor_name || '';
  let h = creator ? `<span class="badge">${L2('بواسطة ', 'by ')}${esc(creator)}</span>` : '';
  if (editor && r.edited_at) h += `<span class="badge">${L2('آخر تعديل: ', 'last edit: ')}${esc(editor)} · ${fmtDT(r.edited_at)}</span>`;
  return h;
}
function paidOnOf(c) { return c.paid_at ? String(c.paid_at).slice(0, 10) : (c.payment_status === 'paid' ? c.payment_due_date : null); }
function yearCardHtml(ledger) {
  const now = new Date().getFullYear();
  const yr = S.revYear || now;
  const cur = Array(12).fill(0), prev = Array(12).fill(0);
  ledger.forEach(c => {
    const d = c.paid_at ? String(c.paid_at).slice(0, 10) : null; if (!d) return;
    const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)) - 1, a = Number(c.amount || 0);
    if (y === yr) cur[m] += a; else if (y === yr - 1) prev[m] += a;
  });
  const sum = a => a.reduce((x, y) => x + y, 0);
  const max = Math.max(1, ...cur, ...prev);
  const W = 640, H = 210, pb = 26, bw = 18, gap = (W - 12 * bw * 2) / 13;
  let bars = '';
  for (let i = 0; i < 12; i++) {
    const x0 = gap + i * (bw * 2 + gap);
    const hp = Math.round((prev[i] / max) * (H - pb - 14)), hc = Math.round((cur[i] / max) * (H - pb - 14));
    bars += `<rect x="${x0}" y="${H - pb - hp}" width="${bw}" height="${hp}" rx="3" fill="#cfd8d2"><title>${prev[i]}</title></rect>
      <rect x="${x0 + bw}" y="${H - pb - hc}" width="${bw}" height="${hc}" rx="3" fill="#1e6b3a"><title>${cur[i]}</title></rect>
      <text x="${x0 + bw}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#5f6f64">${i + 1}</text>`;
  }
  const yrs = [now, now - 1, now - 2, now - 3].map(y => `<option value="${y}" ${y === yr ? 'selected' : ''}>${y}</option>`).join('');
  const diff = sum(cur) - sum(prev);
  return `<div class="card" id="yearCard">
    <h3 style="margin:0 0 8px">${L2('تقرير الإيراد السنوي', 'Yearly revenue report')}</h3>
    <div class="row" style="align-items:center;gap:10px"><label style="margin:0">${L2('السنة', 'Year')}</label><select id="revYear" style="max-width:120px">${yrs}</select></div>
    <p style="margin:10px 0 4px"><b>${yr}:</b> ${arNum(sum(cur))} ${L2('ج.م', 'EGP')} · <b>${yr - 1}:</b> ${arNum(sum(prev))} ${L2('ج.م', 'EGP')} · ${L2('الفرق', 'Difference')}: ${diff >= 0 ? '+' : '−'}${arNum(Math.abs(diff))} ${L2('ج.م', 'EGP')}</p>
    <div dir="ltr" style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="${L2('مقارنة الإيراد شهرًا بشهر', 'Month by month revenue comparison')}">${bars}</svg></div>
    <div class="meta"><span style="color:#1e6b3a">■</span> ${yr} &nbsp; <span style="color:#a9b8ae">■</span> ${yr - 1} &nbsp; · ${L2('الأعمدة = الأشهر 1 إلى 12', 'bars = months 1 to 12')}</div>
    <p class="hint">${L2('الحساب على كل دفعة شهرية اتسجلت.', 'Based on every recorded monthly payment.')}</p>
  </div>`;
}
function waBulkText(un) {
  if (isEN()) {
    return 'Hello,\nA friendly reminder that the monthly renewal for your child is due.\nIf you have already paid, please ignore this message.\nWonder Bloom Nursery';
  }
  return 'أهلاً بيكم،\nتذكير ودّي إن معاد تجديد المصاريف الشهرية قرب.\nلو الدفع تم خلاص، تجاهلوا الرسالة.\nWonder Bloom Nursery';
}
async function copyText(t) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}
function openBulkWa(un) {
  const withPhone = un.filter(c => primaryGuardian(c).phone);
  if (!withPhone.length) { toast(L2('مفيش ولي أمر عنده تليفون محفوظ', 'No unpaid guardian has a saved phone')); return; }
  const phones = [...new Set(withPhone.map(c => String(primaryGuardian(c).phone).replace(/[^\d+]/g, '')))];
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(24,28,45,.5);display:flex;align-items:center;justify-content:center;z-index:110;padding:16px';
  document.body.appendChild(ov);
  ov.innerHTML = `<div class="card" style="max-width:520px;width:100%;margin:0">
    <h3 style="margin:0 0 6px">${L2('رسالة للكل', 'Message everyone')}</h3>
    <p class="meta" style="margin:0 0 10px">${L2('ضغطة واحدة: النص بيتنسخ وواتساب بيفتح مرة واحدة، وانت تختار قايمة البث وتبعتها. الموقع مش بيبعت حاجة لوحده.', 'One press: the text is copied and WhatsApp opens once, you pick the broadcast list and send. The site never sends anything by itself.')}</p>
    <label>${L2('نص الرسالة', 'Message')}</label>
    <textarea id="bwText" rows="5" style="width:100%">${esc(waBulkText(un))}</textarea>
    <div class="row" style="margin-top:10px">
      <button type="button" id="bwSend">${L2('انسخ وافتح واتساب', 'Copy and open WhatsApp')}</button>
      <button type="button" class="ghost" id="bwPhones">${L2('انسخ أرقام الأسر', 'Copy family numbers')} (${arNum(phones.length)})</button>
      <button type="button" class="ghost" id="bwClose">${L2('إغلاق', 'Close')}</button>
    </div>
    <p class="hint" style="margin-top:8px">${L2('أول مرة بس: اعمل قايمة بث في واتساب اسمها «أولياء أمور Wonder Bloom» وحط فيها الأرقام دي، وبعد كده أي رسالة للكل بتبقى ضغطتين.', 'First time only: create a WhatsApp broadcast list named "Wonder Bloom parents" with these numbers; after that every message to everyone is two taps.')}</p>
  </div>`;
  const txt = ov.querySelector('#bwText');
  ov.querySelector('#bwSend').onclick = async () => {
    const t = txt.value;
    const ok = await copyText(t);
    try { window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); } catch (e) {}
    toast(ok ? L2('النص اتنسخ — اختار قايمة البث وابعت', 'Text copied — pick your broadcast list and send') : L2('انسخ النص من الخانة وابعته', 'Copy the text from the box and send it'));
    ov.remove();
  };
  ov.querySelector('#bwPhones').onclick = async () => {
    const ok = await copyText(phones.join('\n'));
    toast(ok ? L2('الأرقام اتنسخت', 'Numbers copied') : L2('مش قادر أنسخ', 'Could not copy'));
  };
  ov.querySelector('#bwClose').onclick = () => ov.remove();
}

// ---------- bell (in-site notifications, computed live) ----------
async function fetchBell() {
  const p = S.profile;
  if (!p || p.role === 'employee') return { items: [] };
  if (p.role === 'owner') {
    const { data } = await sb.rpc('late_children');
    return { items: (data || []).map(r => ({ id: r.child_id, name: r.full_name, code: r.child_code, days: r.days_late })) };
  }
  const { data } = await sb.rpc('my_new_records');
  return { items: (data || []).map(r => ({ id: r.child_id, rec: r.record_id, name: r.child_name, code: r.child_code, date: r.record_date })) };
}
function paintBell() {
  const n = document.getElementById('bellN'), box = document.getElementById('bellBox');
  if (!n || !box || !S.bell) return;
  const items = S.bell.items, owner = S.profile.role === 'owner';
  n.textContent = items.length > 99 ? '99+' : items.length;
  n.style.display = items.length ? '' : 'none';
  box.innerHTML = `<div class="bellhead">${owner ? L2('متأخرين في السداد', 'Overdue payments') : L2('سجلات جديدة', 'New records')}</div>` +
    (items.length ? items.map((i, k) => owner
      ? `<button type="button" class="bellrow" data-bi="${k}"><b>${esc(i.name)}</b> <span class="badge id">${esc(i.code || '')}</span><span class="meta">${L2('متأخر ' + i.days + ' يوم', i.days + ' days late')}</span></button>`
      : `<button type="button" class="bellrow" data-bi="${k}"><b>${esc(i.name)}</b><span class="meta">${L2('سجل جديد · ', 'New record · ')}${fmt(i.date)}</span></button>`).join('')
      : `<div class="bellempty">${L2('مفيش إشعارات', 'No notifications')}</div>`);
  box.querySelectorAll('[data-bi]').forEach(b => b.onclick = async () => {
    const it = items[Number(b.dataset.bi)];
    box.style.display = 'none';
    if (owner) { S.tab = 'children'; S.page = null; S.openChild = it.id; renderApp(); return; }
    S.bell = { items: [] }; paintBell();
    sb.rpc('mark_records_seen').then(() => {}, () => {});
    window.scrollTo(0, 0);
  });
}
async function refreshBell() {
  try { S.bell = await fetchBell(); S.bellTs = Date.now(); paintBell(); } catch (e) {}
}
function initBell() {
  const btn = document.getElementById('bellBtn'), box = document.getElementById('bellBox');
  if (!btn) return;
  btn.onclick = ev => {
    ev.stopPropagation();
    const open = box.style.display === 'none';
    box.style.display = open ? '' : 'none';
    if (open) refreshBell();
  };
  if (!window.__bellDoc) { window.__bellDoc = true; document.addEventListener('click', ev => { const b = document.getElementById('bellBox'); if (b && !ev.target.closest('.bellwrap')) b.style.display = 'none'; }); }
  if (S.bell) paintBell();
  if (!S.bellTs || Date.now() - S.bellTs > 20000) setTimeout(refreshBell, 0);
}

// ---------- shell ----------
function renderApp() {
  paintBuild();
  try {
    const sk = [S.profile && S.profile.role, S.tab, S.page, S.openChild].join('|');
    if (S._screenKey !== undefined && S._screenKey !== sk) hideToast();
    S._screenKey = sk;
  } catch (e) {}
  if (S.profile && !S.prefsLoaded) { loadPrefs().catch(() => {}); }
  const p = S.profile;
  const isParent = p.role === 'parent';
  try {
    document.body.classList.toggle('is-parent', isParent);
    // v118 · parent side: light only, and colours follow the children's genders
    window.__wbForceLight = isParent;
    const thb = document.getElementById('wbTheme');
    if (thb) thb.style.display = isParent ? 'none' : '';
    if (isParent) {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.body.classList.remove('theme-girls', 'theme-boys');
      if (window.WB && window.WB.apply) window.WB.apply();
    }
  } catch (e) {}
  if (p.role === 'owner' && !S.navInit) {
    S.navInit = true;
    const h = String(location.hash || '').replace('#', '');
    S.tab = h && h !== 'childadd' ? h : 'home';
    if (S.tab === 'childadd') S.page = 'childAdd';
  }
  try {
    const go = new URLSearchParams(location.search).get('go');
    if (go === 'unpaid' && p.role === 'owner' && !S.goDone) { S.goDone = true; S.tab = 'unpaid'; }
  } catch (e) {}
  const tabs = p.role === 'parent'
    ? `<button data-tab="mychild" class="${S.tab === 'mychild' ? 'active' : ''}">ملف طفلي</button>`
    : p.role === 'employee' ? ''
    : `${p.role === 'owner' ? `<button data-tab="childadd" class="${S.tab === 'childadd' ? 'active' : ''}">إضافة طفل</button>` : ''}
       <button data-tab="children" class="${S.tab === 'children' ? 'active' : ''}">الأطفال</button>
       ${p.role === 'owner' ? `<button data-tab="accounts" class="${S.tab === 'accounts' ? 'active' : ''}">الحسابات</button>` : ''}
       ${p.role === 'owner' ? `<button data-tab="unpaid" class="${S.tab === 'unpaid' ? 'active' : ''}">اللي مدفعوش</button>` : ''}
       ${p.role === 'owner' ? `<button data-tab="revenue" class="${S.tab === 'revenue' ? 'active' : ''}">الإيراد</button>` : ''}
       ${p.role === 'owner' ? `<button data-tab="reports" class="${S.tab === 'reports' ? 'active' : ''}">التقارير</button>` : ''}
       ${p.role === 'owner' ? `<button data-tab="options" class="${S.tab === 'options' ? 'active' : ''}">الخيارات</button>` : ''}`;
  app.innerHTML = `
    <div class="topbar">
      <div class="brand">
        <img src="logo.jpg" width="56" height="56" alt="Wonder Bloom Nursery">
        <div>
          <h1>Wonder Bloom Nursery</h1>
          <div class="meta">${esc(p.full_name)} · <span class="badge">${roleLabel(p.role)}</span></div>
        </div>
      </div>
      <div class="topright">
        ${p.role === 'parent' ? '' : `<button type="button" class="ghost small" id="sideToggle" data-nowork aria-label="${L2('القائمة', 'Menu')}">☰</button>`}
        ${p.role === 'employee' ? '' : `<div class="bellwrap"><button type="button" class="ghost small bellbtn" id="bellBtn" data-nowork aria-label="${L2('الإشعارات', 'Notifications')}">🔔<span class="bellN" id="bellN" style="display:none">0</span></button><div class="bellbox" id="bellBox" style="display:none"></div></div>`}
        <button type="button" class="ghost small" data-nowork onclick="logout()">${L2('خروج', 'Sign out')}</button>
      </div>
    </div>
    <div class="tabs">${tabs}</div>
    <div id="view"></div>${appNavHtml(p)}
    ${sideNavHtml(p)}
`;
  app.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; S.page = b.dataset.tab === 'childadd' ? 'childAdd' : null; S.openChild = null; S.editingChild = null; renderApp(); });
  const goTab = t => {
    S.page = t === 'childadd' ? 'childAdd' : null; S.openChild = null; S.editingChild = null;
    if (t === 'records' && !S.empChild) { S.tab = 'children'; } else { S.tab = t; }
    try { if (location.hash !== '#' + S.tab) history.pushState({ tab: S.tab }, '', '#' + S.tab); } catch (e) {}
    renderApp();
  };
  app.querySelectorAll('.appnav button[data-nav]').forEach(b => b.onclick = () => goTab(b.dataset.nav));
  const closeSide = () => { const sd = document.getElementById('wbSide'); if (sd) sd.classList.remove('open'); const bk = document.getElementById('sideBack'); if (bk) bk.remove(); };
  const openSide = () => { const sd = document.getElementById('wbSide'); if (!sd) return; sd.classList.add('open'); if (!document.getElementById('sideBack')) { const bk = document.createElement('div'); bk.id = 'sideBack'; bk.onclick = closeSide; document.body.appendChild(bk); } };
  const sideToggle = document.getElementById('sideToggle');
  if (sideToggle) sideToggle.onclick = () => { const sd = document.getElementById('wbSide'); if (sd && sd.classList.contains('open')) closeSide(); else openSide(); };
  app.querySelectorAll('#wbSide button[data-side]').forEach(b => b.onclick = () => { closeSide(); goTab(b.dataset.side); });

  if (!S.greeted) { S.greeted = true; showWelcome(p.full_name); }
  initBell();
  if (p.role === 'parent') return viewMyChild();
  if (p.role === 'employee') {
    // each employee tab must open its own screen: الحضور / الأطفال / التسجيل
    if (S.tab === 'records' && S.empChild) return viewRecords(S.empChild, true);
    if (S.tab === 'attendance') return viewAttendance();
    if (S.tab === 'settings') return viewSettings();
    return viewChildren();
  }
  if (S.tab === 'home' && p.role === 'owner') { prefetchReports(); return viewHome(); }
  if (S.tab === 'children' || S.tab === 'childadd') return viewChildren();
  if (S.tab === 'unpaid') return viewUnpaid();
  if (S.tab === 'revenue') return viewRevenue();
  if (S.tab === 'reports') return viewReports();
  if (S.tab === 'accounts') return viewAccounts();
  if (S.tab === 'attendance') return viewAttendance();
  if (S.tab === 'options') return viewOptions();
  if (S.tab === 'settings') return viewSettings();
}

// ---------- قوائم الحالات (يديرها صاحب الحضانة) ----------
const FIELD_AR = { academic: 'الحالة الدراسية', health: 'الحالة الصحية', food: 'الطعام', sleep: 'النوم' };
const FIELD_EN = { academic: 'Academic status', health: 'Health status', food: 'Food', sleep: 'Sleep' };
function optText(o) { return (isEN() && o && o.label_en) ? o.label_en : (o ? o.label : ''); }
async function loadOptions(force) {
  if (S.options.length && !force) return S.options;
  const { data, error } = await sb.from('status_options').select('*').order('field').order('sort_order');
  if (error) toast(friendlyDbError(error));
  S.options = data || [];
  return S.options;
}
function friendlyDbError(e) {
  const m = String((e && (e.message || e.details || e.hint)) || e || '');
  if (m.indexOf('status_options_field_label_key') >= 0 || (m.indexOf('duplicate key') >= 0 && m.indexOf('status_options') >= 0)) {
    return L2('الحالة دي موجودة بالفعل في نفس القائمة — اختار اسم تاني', 'That case is already in this list — pick another name');
  }
  if (m.indexOf('children_national_id_key') >= 0 || (m.indexOf('duplicate key') >= 0 && m.indexOf('national_id') >= 0)) {
    return L2('الرقم القومي ده مسجل لطفل تاني — كل طفل لازم رقم قومي مختلف', 'This national ID already belongs to another child — each child needs a different one');
  }
  if (/already registered|already been registered|user already exists/i.test(m)) {
    return L2('البريد الإلكتروني ده مسجل بالفعل — استخدم بريد تاني أو عدّل الحساب الموجود', 'That email is already registered — use another email or edit the existing account');
  }
  if (/Invalid login credentials/i.test(m)) return L2('بيانات الدخول غير صحيحة', 'Wrong email or password');
  if (/Password should be at least/i.test(m)) return L2('كلمة المرور قصيرة', 'Password too short');
  if (/Unable to validate email|invalid format/i.test(m)) return L2('البريد الإلكتروني مش صح', 'Email is not valid');
  return m;
}
function optSelect(field, id, cur) {
  const list = S.options.filter(o => o.field === field && o.active !== false);
  const has = !!(cur && list.some(o => o.label === cur));
  const extra = (cur && !has) ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : '';
  return `<select id="${id}" required><option value="" ${cur ? '' : 'selected'}>${L2('— اختر —', '— Select —')}</option>${extra}${list.map(o => `<option value="${esc(o.label)}" ${o.label === cur ? 'selected' : ''}>${esc(optText(o))}</option>`).join('')}</select>`;
}

// ---------- helpers: avatar / sparkline / photo ----------
// ---------- photos: private signed URLs + client-side compression ----------
const BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const PHOTO_URL_TTL = 900;          // seconds a signed link stays valid
const PHOTO_MAX_DIM = 512;          // longest side, in pixels
const PHOTO_QUALITY = 0.8;
const _photoCache = new Map();      // path -> { url, exp }

async function signedPhotoUrl(path) {
  if (!path) return null;
  const hit = _photoCache.get(path), now = Date.now();
  if (hit && hit.exp > now + 60000) return hit.url;
  const { data, error } = await sb.storage.from('avatars').createSignedUrl(path, PHOTO_URL_TTL);
  if (error || !data || !data.signedUrl) return null;
  _photoCache.set(path, { url: data.signedUrl, exp: now + PHOTO_URL_TTL * 1000 });
  return data.signedUrl;
}

function hydrateAvatars(root) {
  const scope = (root && root.querySelectorAll) ? root : document;
  scope.querySelectorAll('img.avatar[data-photo-path]:not([data-ph-done])').forEach(async el => {
    el.dataset.phDone = '1';
    const url = await signedPhotoUrl(el.dataset.photoPath);
    if (url) el.src = url; else delete el.dataset.phDone;
  });
}

function compressImage(file, maxDim, quality) {
  // keep the photo's own shape: the long edge is capped for storage size, nothing is cropped
  // and nothing is upscaled — a small picture stays small
  const max = maxDim || PHOTO_MAX_DIM, q = quality || PHOTO_QUALITY;
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) { reject(new Error('bad image')); return; }
      const scale = Math.min(1, max / Math.max(w, h));
      const dw = Math.max(1, Math.round(w * scale));
      const dh = Math.max(1, Math.round(h * scale));
      const cv = document.createElement('canvas');
      cv.width = dw; cv.height = dh;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, dw, dh);   // JPEG has no transparency
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, dw, dh);
      cv.toBlob(b => (b ? resolve(b) : reject(new Error('compress failed'))), 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

// Delete a replaced photo only once nothing points at it any more.
async function prunePhoto(path) {
  if (!path) return;
  try {
    const { count } = await sb.from('children').select('id', { count: 'exact', head: true }).eq('photo_path', path);
    if (count) return;
    await sb.storage.from('avatars').remove([path]);
  } catch (e) { /* an orphan is safer than a deleted live photo */ }
}

document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver(() => hydrateAvatars()).observe(document.body, { childList: true, subtree: true });
});

function avatarHtml(c) {
  const initial = (c.full_name || '?').trim().charAt(0);
  if (c.photo_path) return `<img class="avatar" src="${BLANK_IMG}" data-photo-path="${esc(c.photo_path)}" alt="${esc(c.full_name)}">`;
  if (c.photo_url) return `<img class="avatar" src="${esc(c.photo_url)}" alt="${esc(c.full_name)}">`;
  return `<div class="avatar">${esc(initial)}</div>`;
}
function sparkline(vals, big, wOverride) {
  if (!vals || !vals.length) return `<div class="hint" style="margin-top:6px">${L2('لا يوجد تقييم تقدم بعد', 'No progress ratings yet')}</div>`;
  const w = wOverride || (big ? 520 : 130), h = big ? 110 : 36, pad = big ? 10 : 4, min = 1, max = 5;
  const step = vals.length > 1 ? (w - pad * 2) / (vals.length - 1) : 0;
  const pts = vals.map((v, i) => {
    const x = pad + i * step;
    const y = h - pad - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const last = pts.split(' ').pop().split(',');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" style="stop-color:var(--brand,#1f6b3b)"/><stop offset="1" style="stop-color:var(--accent,#f5b81c)"/></linearGradient></defs>
    <polyline points="${pts}" fill="none" stroke="url(#sg)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="3.2" style="fill:var(--accent,#f5b81c)"/>
  </svg>`;
}
function gaugeRing(vals, size) {
  // v164 - loadProgress pads days without a rating with 0; only real ratings count
  const rated = (vals || []).map(x => Number(x) || 0).filter(x => x > 0);
  if (!rated.length) return `<div class="hint" style="margin-top:6px">${L2('لا يوجد تقييم تقدم بعد', 'No progress ratings yet')}</div>`;
  const v = Math.max(1, Math.min(5, Math.round(rated[rated.length - 1])));
  const prev = rated.length > 1 ? Math.max(1, Math.min(5, Math.round(rated[rated.length - 2]))) : null;
  const s = size || 118, sw = Math.max(9, Math.round(s * 0.088)), r = s / 2 - sw / 2 - 2, cx = s / 2, cy = s / 2;
  const C = 2 * Math.PI * r, fv = v / 5;
  const ring = (cls, dash, off) => `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke-width="${sw}"`
    + (dash === undefined ? '' : ` stroke-dasharray="${dash.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(off || 0).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"`)
    + ' stroke-linecap="round"/>';
  let delta = '';
  if (prev != null && prev !== v) {
    const lo = Math.min(prev, v), hi = Math.max(prev, v);
    delta = ring('g-delta', C * (hi - lo) / 5, -C * lo / 5);
  }
  const diff = prev == null ? null : v - prev;
  const label = diff == null ? L2('أول تقييم', 'First rating')
    : diff > 0 ? L2(`زاد ${arNum(diff)} عن آخر تقييم`, `Up ${diff} from the last rating`)
    : diff < 0 ? L2(`قل ${arNum(Math.abs(diff))} عن آخر تقييم`, `Down ${Math.abs(diff)} from the last rating`)
    : L2('زي آخر تقييم', 'Same as the last rating');
  return `<div class="gauge-wrap">
    <svg class="gauge" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" role="img" aria-label="${L2('آخر تقييم للتقدم', 'Latest progress rating')} ${v} ${L2('من ٥', 'out of 5')}">
      ${ring('g-track')}
      ${ring('g-arc', C * fv, 0)}
      ${delta}
      <text x="${cx}" y="${(cy - s * 0.015).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" class="g-num" font-size="${Math.round(s * 0.30)}">${arNum(v)}</text>
      <text x="${cx}" y="${(cy + s * 0.22).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" class="g-sub" font-size="${Math.round(s * 0.145)}">${L2('من 5', 'out of 5')}</text>
    </svg>
    <div class="gauge-cap">${L2('آخر تقييم للتقدم', 'Latest progress rating')}</div>
    <div class="gauge-delta">${label}</div>
  </div>`;
}
function trendOf(vals) {
  if (!vals || vals.length < 2) return '';
  const last = vals.slice(-3), prev = vals.slice(-6, -3);
  if (!prev.length) return '';
  const a = last.reduce((x, y) => x + y, 0) / last.length;
  const b = prev.reduce((x, y) => x + y, 0) / prev.length;
  if (a > b + 0.15) return '<span class="trend up">↑ ' + L2('في تحسن', 'Improving') + '</span>';
  if (a < b - 0.15) return '<span class="trend down">↓ ' + L2('محتاج متابعة', 'Needs follow-up') + '</span>';
  return '<span class="badge">' + L2('ثابت', 'Steady') + '</span>';
}
async function uploadPhoto(file, tag) {
  const blob = await compressImage(file);
  const path = `${tag || 'child'}-${Date.now()}.jpg`;
  const up = await sb.storage.from('avatars').upload(path, blob, { upsert: false, contentType: 'image/jpeg' });
  if (up.error) throw up.error;
  return path;   // the bare object name; display goes through a signed URL
}

// ---------- children ----------
async function loadChildren() {
  return cached('children', () => loadChildrenRaw());
}
async function loadChildrenRaw() {
  const isOwner = !!(S.profile && S.profile.role === 'owner');
  const [kidsRes, feeRes, payRes] = await Promise.all([
    sb.from('children').select('*').order('full_name'),
    isOwner ? sb.from('child_fee').select('*') : Promise.resolve({ data: [] }),
    isOwner ? sb.from('child_payment').select('*') : Promise.resolve({ data: [] })
  ]);
  if (kidsRes.error) { toast(friendlyDbError(kidsRes.error)); return []; }
  const kids = (kidsRes.data || []).filter(k => k.active !== false);
  if (isOwner && kids.length) {
    mergeFinance(kids, (feeRes && feeRes.data) || [], (payRes && payRes.data) || []);
    S.kidsCache = kids;
  }
  return kids;
}
async function loadArchivedChildren() {
  return cached('childrenArchived', async () => {
    const isOwner = !!(S.profile && S.profile.role === 'owner');
    const { data, error } = await sb.from('children').select('*').eq('active', false).order('full_name');
    if (error) return [];
    const kids = data || [];
    if (isOwner && kids.length) {
      const [feeRes, payRes] = await Promise.all([sb.from('child_fee').select('*'), sb.from('child_payment').select('*')]);
      mergeFinance(kids, (feeRes && feeRes.data) || [], (payRes && payRes.data) || []);
    }
    return kids;
  });
}
async function viewChildArchive() {
  clearBusyAll();
  const kids = await loadArchivedChildren();
  const q = String(S.archiveQ || '').trim().toLowerCase();
  const shown = !q ? kids : kids.filter(k => [k.full_name, k.child_code].map(x => String(x || '').toLowerCase()).some(x => x.includes(q)));
  document.getElementById('view').innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <h2 style="margin:0">${L2('الأرشيف', 'Archive')} (${arNum(shown.length)})</h2>
        <button type="button" class="small ghost" id="archBack">${L2('رجوع للأطفال', 'Back to children')}</button>
      </div>
      <p class="hint">${L2('الأطفال اللي في الأرشيف مش بيظهروا في أي قايمة ولا في أي حساب، وكل سجلاتهم محفوظة. تقدر ترجّعهم للحضانة في أي وقت.', 'Archived children appear in no list and in no count, and all their records are kept. You can bring them back at any time.')}</p>
      <div class="searchbar"><input id="archSearch" placeholder="${L2('ابحث بالاسم أو الكود', 'Search by name or code')}" value="${esc(S.archiveQ || '')}"></div>
    </div>
    <div class="grid">${shown.map(c => `<div class="card">
        <div class="row" style="justify-content:space-between;align-items:center"><b>${esc(c.full_name)}</b><span class="badge id">${esc(c.child_code || '')}</span></div>
        <div class="meta" style="margin:6px 0">${esc(c.classroom || '—')}${c.payment_status === 'paid' ? ' · ' + L2('مدفوع', 'Paid') : ''}</div>
        <button type="button" class="small" data-restore="${c.id}">${L2('رجوع للحضانة', 'Restore')}</button>
      </div>`).join('') || '<div class="card">' + L2('الأرشيف فاضي.', 'The archive is empty.') + '</div>'}</div>`;
  document.getElementById('archBack').onclick = () => { S.childArchive = false; S.archiveQ = ''; viewChildren(); };
  const si = document.getElementById('archSearch');
  if (si) si.oninput = () => { S.archiveQ = si.value; viewChildArchive(); };
  document.querySelectorAll('[data-restore]').forEach(b => b.onclick = async () => {
    setBusy(b, true);
    const { error } = await sb.from('children').update({ active: true }).eq('id', b.dataset.restore);
    if (error) { toast(friendlyDbError(error)); setBusy(b, false); return; }
    invalidateCache();
    toast(L2('رجع للحضانة', 'Restored'));
    viewChildArchive();
  });
}
function mergeFinance(kids, fees, pays) {
  const fm = {}, pm = {};
  (fees || []).forEach(r => { fm[r.child_id] = r; });
  (pays || []).forEach(r => { pm[r.child_id] = r; });
  kids.forEach(k => {
    const f = fm[k.id] || {}, p = pm[k.id] || {};
    k.monthly_fee = f.monthly_fee != null ? f.monthly_fee : 0;
    k.instapay_url = f.instapay_url || null;
    k.payment_status = p.payment_status || 'unpaid';
    k.payment_due_date = p.payment_due_date || null;
    k.paid_at = p.paid_at || null;
    k.paid_amount = p.paid_amount != null ? p.paid_amount : null;
  });
  return kids;
}
async function loadProgress() {
  return cached('progress', () => loadProgressRaw());
}
async function loadProgressRaw() {
  const { data } = await sb.from('daily_records')
    .select('child_id,record_date,progress')
    .not('progress', 'is', null)
    .order('record_date', { ascending: true })
    .limit(800);
  const byChild = {};
  (data || []).forEach(r => { (byChild[r.child_id] = byChild[r.child_id] || []).push(r); });
  const map = {};
  const t = today();
  Object.keys(byChild).forEach(cid => {
    const rows = byChild[cid];
    const dates = {};
    rows.forEach(r => { dates[r.record_date] = r.progress; });
    const first = rows[0].record_date;
    const out = [];
    const d = new Date(first + 'T00:00:00');
    const end = new Date(t + 'T00:00:00');
    while (d <= end) {
      const key = d.toISOString().slice(0, 10);
      out.push(dates[key] != null ? dates[key] : 0);
      d.setDate(d.getDate() + 1);
      if (out.length > 120) break;
    }
    map[cid] = out;
  });
  return map;
}
// ---------- guardian accounts (owner, from the child file) ----------
const normPhone = p => String(p || '').replace(/\D/g, '');
async function parentByPhone(phone) {
  const p = normPhone(phone);
  if (!p) return null;
  const { data } = await sb.from('profiles').select('id,full_name,phone,email,role').eq('role', 'parent');
  return (data || []).find(x => normPhone(x.phone) === p) || null;
}
async function autoLinkGuardians(child) {
  let linked = 0;
  for (const slot of [1, 2]) {
    const ph = slot === 1 ? child.guardian1_phone : child.guardian2_phone;
    const cur = slot === 1 ? child.guardian1_id : child.guardian2_id;
    if (!ph || cur) continue;
    const p = await parentByPhone(ph);
    if (!p) continue;
    const { error } = await sb.rpc('link_guardian', { p_child: child.id, p_slot: slot, p_profile: p.id });
    if (!error) linked++;
  }
  return linked;
}
function tempPass() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
  return 'WB' + s;
}
async function createParentAccount(childId, slot, name, phone) {
  const ph = normPhone(phone);
  if (ph.length < 8) throw new Error('رقم التليفون غير صحيح');
  const existing = await parentByPhone(ph);
  if (existing) {
    const { error } = await sb.rpc('link_guardian', { p_child: childId, p_slot: slot, p_profile: existing.id });
    if (error) throw error;
    return { linked: true, name: existing.full_name, phone: existing.phone };
  }
  const email = ph + '@wonderbloom.app';
  const password = tempPass();
  const tmp = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: 'tmp-' + Date.now() }
  });
  const { data: su, error: e1 } = await tmp.auth.signUp({ email, password });
  if (e1) throw e1;
  const uid = su && su.user && su.user.id;
  if (!uid) throw new Error('تعذر إنشاء الحساب');
  const { error: e2 } = await sb.from('profiles').insert({
    id: uid, role: 'parent', full_name: name, email, phone: ph,
    must_change_password: true, created_by: S.profile.id
  });
  if (e2) throw e2;
  const { error: e3 } = await sb.rpc('link_guardian', { p_child: childId, p_slot: slot, p_profile: uid });
  if (e3) throw e3;
  return { created: true, email, phone: ph, password, name };
}
function waParentMsg(r) {
  if (isEN()) {
    return 'Hello ' + r.name + ',\nYour account on the Wonder Bloom Nursery system has been created.\nLogin number: ' + r.phone
      + '\nTemporary password: ' + r.password
      + '\nYou will be asked to change it the first time you sign in.\nSystem link: https://wonderbloom-nursery.vercel.app';
  }
  return 'أهلاً ' + r.name + '،\nتم إنشاء حسابك على نظام Wonder Bloom Nursery.\nرقم الدخول: ' + r.phone
    + '\nكلمة المرور المؤقتة: ' + r.password
    + '\nهيُطلب منك تغييرها أول مرة تدخل.\nرابط النظام: https://wonderbloom-nursery.vercel.app';
}
function guardianSlotHtml(child, slot) {
  const pid = slot === 1 ? child.guardian1_id : child.guardian2_id;
  const linked = pid ? (S.parents || []).find(x => x.id === pid) : null;
  const phone = (slot === 1 ? child.guardian1_phone : child.guardian2_phone) || (linked && linked.phone) || '';
  const savedName = (slot === 1 ? child.guardian1_name : child.guardian2_name) || (linked && linked.full_name) || '';
  const title = slot === 1 ? 'ولي الأمر (الأب)' : 'ولي الأمر (الأم)';
  if (linked) return `<div class="card inner">
      <h3 style="margin:0 0 6px">${esc(T(title))}</h3>
      <div class="meta">${esc(savedName || linked.full_name)} · ${esc(phone || linked.phone || '—')}${linked.email ? ' · ' + esc(linked.email) : ''}</div>
      <div class="meta" style="margin-top:4px">الحالة: ${linked.must_change_password ? '<span class="badge bad">كلمة المرور مؤقتة — لم يغيّرها بعد</span>' : '<span class="badge ok">الحساب مفعّل</span>'} · آخر دخول: ${linked.last_login_at ? fmt(linked.last_login_at) : T('لم يدخل بعد')}</div>
      <div class="row" style="margin-top:8px">
        <button type="button" class="small" data-reset="${linked.id}" data-slot="${slot}" data-phone="${esc(linked.phone || '')}" data-name="${esc(linked.full_name || '')}">${L2('إعادة تعيين كلمة المرور', 'Reset password')}</button>
        <button type="button" class="small ghost" data-unlink="${child.id}" data-slot="${slot}">إلغاء الربط</button>
      </div>
      <div id="gOut${slot}"></div>
    </div>`;
  if (!phone) return `<div class="card inner">
      <h3 style="margin:0 0 6px">${esc(T(title))}</h3>
      <p class="hint">مفيش تليفون محفوظ لولي الأمر ده على ملف الطفل.</p>
      <div class="row"><button type="button" class="small ghost" data-edit="${child.id}">إضافة التليفون من تعديل بيانات الطفل</button></div>
    </div>`;
  return `<div class="card inner">
      <h3 style="margin:0 0 6px">${esc(T(title))}</h3>
      <div class="grid">
        <div><label>تليفون ولي الأمر (من ملف الطفل)</label><input value="${esc(phone)}" disabled style="background:var(--bg1);color:var(--ink)"></div>
        <div><label>${L2('اسم ولي الأمر', 'Guardian name')}</label><input id="gName${slot}" value="${esc(savedName)}" placeholder="${L2('اسم ولي الأمر', 'Guardian name')}"></div>
      </div>
      <div class="row" style="margin-top:8px"><button type="button" class="small" data-mkparent="${child.id}" data-slot="${slot}" data-phone="${esc(phone)}">إنشاء حساب ولي أمر</button></div>
      <p class="hint">لو الرقم ده متسجل قبل كده، النظام هيربط الحساب الموجود بدل ما يعمل حساب جديد.</p>
      <div id="gOut${slot}"></div>
    </div>`;
}

// ---------- v89: bottom app nav ----------
function navIcon(k, color, size) {
  const P = {
    home: '<path d="M3.8 11.2L12 4l8.2 7.2"/><path d="M6 10.4V20h12v-9.6"/>',
    users: '<circle cx="9" cy="8.5" r="3.1"/><circle cx="16.6" cy="9.6" r="2.4"/><path d="M3.4 19.4c0-3 2.5-5.2 5.6-5.2s5.6 2.2 5.6 5.2"/><path d="M15.2 19.4c0-2.1 1.4-3.7 3.4-3.7"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3.2"/><path d="M3 10h18"/><circle cx="17" cy="14.5" r="1.4"/>',
    chart: '<path d="M4 20V10.5M10 20V5M16 20v-6.5M21.5 20H2.5"/>',
    user: '<circle cx="12" cy="8.6" r="3.6"/><path d="M4.8 20c0-3.6 3.2-6 7.2-6s7.2 2.4 7.2 6"/>',
    edit: '<path d="M4.5 19.5h3.6L19 8.6a2.1 2.1 0 00-3-3L4.5 16.5z"/><path d="M14.6 7.1l2.9 2.9"/>',
    lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.2 10.5V8a3.8 3.8 0 017.6 0v2.5"/>',
    gear: '<circle cx="12" cy="12" r="3.1"/><path d="M12 3.6v2.1M12 18.3v2.1M4.7 7.9l1.8 1.1M17.5 15l1.8 1.1M4.7 16.1l1.8-1.1M17.5 9l1.8-1.1"/>',
    check: '<path d="M4 12.6l5 5L20 6.8"/>',
    trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.6h5V7"/><path d="M6.6 7l.9 12.4h9l.9-12.4"/>',
    archive: '<rect x="4.2" y="8.2" width="15.6" height="11.6" rx="2.2"/><path d="M3.4 5.2h17.2v3H3.4z"/><path d="M10 12h4"/>',
    chat: '<path d="M4 6.5h16v9.8H9.6L5 20z"/>',
    bell: '<path d="M6.5 16.5V11a5.5 5.5 0 1111 0v5.5l1.8 1.8H4.7z"/><path d="M10 20.5h4"/>',
    file: '<path d="M14 3.5H7.5A1.5 1.5 0 006 5v14a1.5 1.5 0 001.5 1.5h9A1.5 1.5 0 0018 19V8.5z"/><path d="M14 3.5V8.5h4"/>',
    book: '<path d="M4 5.5A1.5 1.5 0 015.5 4H11v16H5.5A1.5 1.5 0 014 18.5z"/><path d="M20 5.5A1.5 1.5 0 0018.5 4H13v16h5.5A1.5 1.5 0 0020 18.5z"/>',
    heart: '<path d="M12 20s-7.2-4.4-7.2-9.2A4.1 4.1 0 0112 8.1a4.1 4.1 0 017.2 2.7C19.2 15.6 12 20 12 20z"/>',
    bowl: '<path d="M3.6 11h16.8a8.4 8.4 0 01-8.4 8.2A8.4 8.4 0 013.6 11z"/><path d="M9 7.8c0-1.3 1.3-1.6 1.3-3.1M14 7.8c0-1.3 1.3-1.6 1.3-3.1"/>',
    moon: '<path d="M20.2 14.6A8.2 8.2 0 019.4 3.8 8.4 8.4 0 1020.2 14.6z"/>',
    class: '<path d="M4 9.4L12 5l8 4.4-8 4.4z"/><path d="M7.2 11.8v4c0 1.3 2.1 2.2 4.8 2.2s4.8-.9 4.8-2.2v-4"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="2.6"/><path d="M3 10.4h18"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.9"/>',
    down: '<path d="M6 9.6l6 6 6-6"/>'
  }[k] || '';
  const sz = size || 21;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="${color || 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P}</svg>`;
}
function sideNavHtml(p) {
  const items = p.role === 'owner'
    ? [['home', L2('الرئيسية', 'Home'), 'home'], ['attendance', L2('الحضور', 'Attendance'), 'check'], ['childadd', L2('إضافة طفل', 'Add child'), 'heart'], ['children', L2('الأطفال', 'Children'), 'users'], ['unpaid', L2('اللي مدفعوش', 'Unpaid'), 'wallet'], ['revenue', L2('الإيراد', 'Revenue'), 'chart'], ['reports', L2('التقارير', 'Reports'), 'file'], ['accounts', L2('الحسابات', 'Accounts'), 'user'], ['options', L2('الخيارات', 'Options'), 'edit'], ['settings', L2('الإعدادات', 'Settings'), 'gear']]
    : p.role === 'employee'
      ? [['attendance', L2('الحضور', 'Attendance'), 'check'], ['children', L2('الأطفال', 'Children'), 'users'], ['records', L2('التسجيل', 'Records'), 'edit'], ['settings', L2('الإعدادات', 'Settings'), 'gear']]
      : [['mychild', L2('ملف طفلي', 'My child'), 'user']];
  const active = (p.role === 'employee' && S.empChild && S.tab !== 'home') ? 'records' : S.tab;
  return `<aside id="wbSide" aria-label="${L2('القائمة', 'Menu')}">
    <div class="side-brand">
      <img src="logo.jpg" alt="" width="40" height="40">
      <div><div class="sb-n">Wonder Bloom</div><div class="sb-m">${L2('نظام إدارة الحضانة', 'Nursery system')}</div></div>
    </div>
    <div class="side-user"><span class="badge">${roleLabel(p.role)}</span><div class="su-n">${esc(p.full_name)}</div></div>
    <nav class="side-nav">
      ${items.map(([k, label, ic]) => `<button type="button" data-side="${k}" class="${active === k ? 'on' : ''}">${navIcon(ic, 'currentColor', 19)}<span>${label}</span></button>`).join('')}
    </nav>
    <div class="side-foot">
      <button type="button" class="side-out" data-nowork onclick="logout()">${navIcon('user', 'currentColor', 18)}<span>${L2('خروج', 'Sign out')}</span></button>
      <div class="side-build">${WB_BUILD}</div>
    </div>
  </aside>`;
}
function appNavHtml(p) {
  const items = p.role === 'owner'
    ? [['home', L2('الرئيسية', 'Home'), 'home'], ['attendance', L2('الحضور', 'Attendance'), 'check'], ['children', L2('الأطفال', 'Children'), 'users'], ['unpaid', L2('اللي مدفعوش', 'Unpaid'), 'wallet'], ['reports', L2('التقارير', 'Reports'), 'chart'], ['accounts', L2('الحسابات', 'Accounts'), 'user']]
    : p.role === 'employee'
      ? [['attendance', L2('الحضور', 'Attendance'), 'check'], ['children', L2('الأطفال', 'Children'), 'users'], ['records', L2('التسجيل', 'Records'), 'edit']]
      : [['mychild', L2('ملف طفلي', 'My child'), 'user']];
  const active = (p.role === 'employee' && S.empChild && S.tab !== 'home') ? 'records' : S.tab;
  return `<nav class="appnav" role="navigation" aria-label="${L2('التنقل', 'Navigation')}">` +
    items.map(([k, label, ic]) =>
      `<button type="button" data-nav="${k}" class="${active === k ? 'on' : ''}">${navIcon(ic)}<span>${label}</span></button>`).join('') +
    `</nav>`;
}

// ---------- v89: owner home ----------
async function viewHome() {
  clearBusyAll();
  if (S.profile.role !== 'owner') return;
  const kids = await loadChildren();
  // v213: the dashboard tile counts records that carry content, so the query has to fetch those columns
  const { data: tRecs } = await sb.from('daily_records').select('child_id,attendance,attendance_locked_at,academic_status,health_status,food,sleep,progress,notes').eq('record_date', today());
  const att = {}; (tRecs || []).forEach(r => { att[r.child_id] = r.attendance; });
  S.todayRecs = S.todayRecs || {};
  (tRecs || []).forEach(r => { S.todayRecs[r.child_id] = r; });
  const num = n => (window.WB && window.WB.lang() === 'en') ? String(n) : Number(n).toLocaleString('ar-EG');
  const present = kids.filter(k => att[k.id] === 'present' || att[k.id] === 'late').length;
  const away = kids.filter(k => att[k.id] === 'absent' || att[k.id] === 'excused').length;
  const notRecorded = kids.length - present - away;
  const unpaid = kids.filter(k => k.payment_status !== 'paid');
  const due = unpaid.reduce((a, c) => a + Number(c.monthly_fee || 0), 0);
  const paidKids = kids.filter(k => k.payment_status === 'paid');
  const paidSum = paidKids.reduce((a, c) => a + Number(c.monthly_fee || 0), 0);
  const recordsToday = (tRecs || []).filter(r => ['academic_status','health_status','food','sleep','progress','notes'].some(k => r[k] !== null && r[k] !== undefined && String(r[k]).trim() !== '')).length;
  const WEEK = 7 * 24 * 3600 * 1000;
  const needMsg = unpaid.filter(c => {
    if (!c.reminder_sent_at) return true;
    return (Date.now() - new Date(c.reminder_sent_at).getTime()) > WEEK;
  });
  const firstName = String(S.profile.full_name || '').trim().split(/\s+/)[0] || '';
  const statusOf = id => {
    const a = att[id];
    if (a === 'present') return '<span class="badge ok">' + L2('حاضر', 'Present') + '</span>';
    if (a === 'late') return '<span class="badge warn">' + L2('متأخر', 'Late') + '</span>';
    if (a === 'absent') return '<span class="badge bad">' + L2('غائب', 'Absent') + '</span>';
    if (a === 'excused') return '<span class="badge warn">' + L2('بإذن', 'Excused') + '</span>';
    return '<span class="badge">' + L2('لسه', 'Not yet') + '</span>';
  };
  const rows = kids.slice(0, 5);
  const goKids = msg => { S.tab = 'children'; S.page = null; S.openChild = null; S.childFilter = null; S.q = ''; renderApp(); if (msg) toast(msg); };
  document.getElementById('view').innerHTML = `
    <div class="hhome">
      ${pushCardHtml()}
      <div class="hhead">
        <div class="hhead-txt">
          <div class="hhi">${L2('صباح الخير', 'Good morning')}${firstName ? ' ' + L2('يا', '') + ' ' + esc(firstName) : ''}</div>
          <div class="hsub">${fmtFull(today())} · ${num(kids.length)} ${L2('طفل على النظام', 'children')}</div>
        </div>
        <button type="button" class="hbell" id="homeBell" aria-label="${L2('الإشعارات', 'Notifications')}">${navIcon('bell')}</button>
      </div>

      <div class="kgrid">
        <button type="button" class="kcard kpi" data-kpi="present">
          <div class="ktop">${kTile('check', '#dbf4e8', '#1e7a52')}<span class="kbadge ok">${L2('من ','of ')}${num(kids.length)}</span></div>
          <div class="knum">${num(present)}</div><div class="klabel">${L2('حضروا النهاردة', 'Present today')}</div>
        </button>
        <button type="button" class="kcard kpi" data-kpi="unpaid">
          <div class="ktop">${kTile('wallet', '#ffe1d3', '#c6461e')}<span class="kbadge bad">${L2('من ','of ')}${num(kids.length)}</span></div>
          <div class="knum">${num(unpaid.length)}</div><div class="klabel">${L2('اللي مدفعوش', 'Unpaid')}</div>
        </button>
        <button type="button" class="kcard kpi" data-kpi="paid">
          <div class="ktop">${kTile('check', '#fff0c2', '#8a6010')}<span class="kbadge warn">${L2('من ','of ')}${num(kids.length)}</span></div>
          <div class="knum">${num(paidKids.length)}</div><div class="klabel">${L2('مدفوع الشهر', 'Paid this month')}</div>
        </button>
        <button type="button" class="kcard kpi" data-kpi="records">
          <div class="ktop">${kTile('chat', '#dbf0fb', '#2a5fa8')}<span class="kbadge info">${L2('من ','of ')}${num(kids.length)}</span></div>
          <div class="knum">${num(recordsToday)}</div><div class="klabel">${L2('سجلات النهاردة', "Today's records")}</div>
        </button>
      </div>

      <div class="needmsg">
        <div class="nm-l">
          <div class="nm-t">${L2('محتاجين رسالة', 'Need a message')}</div>
          <div class="nm-s">${L2('أسرة لسه محتاجة تذكير بالسداد', 'families still need a payment reminder')}</div>
        </div>
        <div class="nm-r">
          <div class="nm-n">${num(needMsg.length)}</div>
          <button type="button" class="nm-go" id="nmGo">${L2('افتح اللي مدفعوش', 'Open unpaid')}</button>
        </div>
      </div>

      <div class="acts">
        <button type="button" class="act" data-act="edit">${kTile('edit', '#fff0c2', '#8a6010', 38, 13, 19)}<span>${L2('تعديل', 'Edit')}</span></button>
        <button type="button" class="act" data-act="pay">${kTile('check', '#dbf4e8', '#1e7a52', 38, 13, 19)}<span>${L2('تسجيل كمُدفوع', 'Mark paid')}</span></button>
        <button type="button" class="act" data-act="del">${kTile('archive', '#eef0f6', '#4b5675', 38, 13, 19)}<span>${L2('أرشفة', 'Archive')}</span></button>
      </div>

      <div class="hsec">
        <div class="hsec-t">${L2('أطفال النهاردة', "Today's children")}</div>
        <button type="button" class="hmore" id="homeAllKids">${L2('عرض الكل', 'See all')}</button>
      </div>
      <div class="klist">
        ${rows.map(c => `
          <div class="krow" data-openkid="${c.id}">
            <div class="kav">${esc((c.full_name || '?').trim().charAt(0))}</div>
            <div class="krow-t">
              <div class="krow-n">${esc(c.full_name)}</div>
              <div class="krow-s">${esc(c.classroom || '—')} · ${esc(c.child_code || '—')}</div>
            </div>
            ${statusOf(c.id)}
          </div>`).join('') || '<div class="krow"><div class="krow-t"><div class="krow-s">' + L2('لا يوجد أطفال بعد', 'No children yet') + '</div></div></div>'}
      </div>
      <div class="hfoot">
        <button type="button" id="homeAdd">${L2('إضافة طفل', 'Add child')}</button>
        <span>·</span>
        <button type="button" id="homeRev">${L2('الإيراد', 'Revenue')}</button>
        <span>·</span>
        <button type="button" id="homeOpt">${L2('الخيارات', 'Options')}</button>
      </div>
    </div>`;
  const nmGo = document.getElementById('nmGo');
  if (nmGo) nmGo.onclick = () => { S.tab = 'unpaid'; S.page = null; renderApp(); };
  const bell = document.getElementById('homeBell');
  if (bell) bell.onclick = () => { const b = document.getElementById('bellBtn'); if (b) b.click(); };
  document.querySelectorAll('[data-openkid]').forEach(el => el.onclick = () => {
    S.tab = 'children'; S.page = null; S.openChild = el.dataset.openkid; renderApp();
  });
  document.querySelectorAll('[data-kpi]').forEach(el => el.onclick = () => {
    const k = el.dataset.kpi;
    if (k === 'unpaid') { S.tab = 'unpaid'; S.page = null; renderApp(); return; }
    if (k === 'paid') { S.tab = 'revenue'; S.page = null; renderApp(); return; }
    S.tab = 'children'; S.page = null; S.openChild = null;
    S.childFilter = (k === 'present') ? 'present' : 'recorded';
    renderApp();
  });
  document.querySelectorAll('.act').forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    const msg = a === 'edit' ? L2('اختار الطفل اللي عايز تعدله من القائمة', 'Pick the child to edit')
      : a === 'pay' ? L2('اختار الطفل اللي عايز تسجل له الدفع', 'Pick the child to mark as paid')
      : L2('اختار الطفل اللي عايز تأرشفه', 'Pick the child to archive');
    goKids(msg);
  });
  const ak = document.getElementById('homeAllKids'); if (ak) ak.onclick = () => goKids();
  const ad = document.getElementById('homeAdd'); if (ad) ad.onclick = () => { S.tab = 'childadd'; S.page = 'childAdd'; S.openChild = null; renderApp(); };
  const rv = document.getElementById('homeRev'); if (rv) rv.onclick = () => { S.tab = 'revenue'; S.page = null; renderApp(); };
  const op = document.getElementById('homeOpt'); if (op) op.onclick = () => { S.tab = 'options'; S.page = null; renderApp(); };
}
function kTile(kind, bg, fg, size, rad, isize) {
  size = size || 38; rad = rad || 13; isize = isize || 19;
  return `<span class="ktile" style="width:${size}px;height:${size}px;border-radius:${rad}px;background:${bg}">${navIcon(kind, fg, isize)}</span>`;
}

async function viewChildren() {
  clearBusyAll();
  // v215 · opening a child's file paints the loading skeleton straight away, not after the queries
  if (!S.viewTab || S.viewTab !== 'children' || S.openChild) paintSkeleton();
  const needParents = S.profile.role === 'owner' || S.profile.role === 'employee';
  const [kids, progress, tRecsRes, parentsRes] = await Promise.all([
    loadChildren(),
    loadProgress(),
    cached('todayRecs', () => sb.from('daily_records').select('child_id,attendance,attendance_locked_at').eq('record_date', today())),
    needParents
      ? cached('parents', () => sb.from('profiles').select('id,full_name,role,phone,national_id,birth_date,must_change_password,last_login_at').eq('role', 'parent'))
      : Promise.resolve({ data: [] })
  ]);
  const tRecs = (tRecsRes || {}).data;
  S.todayRecs = {};
  (tRecs || []).forEach(r => { S.todayRecs[r.child_id] = r; });
  const parents = ((parentsRes || {}).data) || [];
  S.viewTab = 'children';
  const phoneOf = id => (parents.find(p => p.id === id) || {}).phone || '';
  const parentOf = id => parents.find(p => p.id === id) || {};
  S.parents = parents;
  if (S.profile.role === 'owner' && S.page === 'childAdd') return childAddView();
  const open = S.openChild ? kids.find(k => k.id === S.openChild) : null;
  if (open && S.profile.role !== 'parent') {
    if (S.profile.role === 'owner' && S.page === 'childEdit') return childEditView(open);
    return childFileView(open, progress);
  }
  const opts = parents.map(p => `<option value="${p.id}">${esc(p.full_name)}</option>`).join('');
  const q = (S.q || '').trim().toLowerCase();
  const matchKid = (c, val) => {
    const p1 = parentOf(c.guardian1_id), p2 = parentOf(c.guardian2_id);
    const hay = [c.child_code, c.full_name, c.national_id, c.guardian1_phone, c.guardian2_phone,
      p1.phone, p2.phone, p1.full_name, p2.full_name, p1.national_id, p2.national_id]
      .map(x => String(x || '').toLowerCase());
    return hay.some(h => h.includes(val));
  };
  const f = S.childFilter || null;
  const base = !f ? kids : f === 'present'
    ? kids.filter(k => { const a = (S.todayRecs[k.id] || {}).attendance; return a === 'present' || a === 'late'; })
    : kids.filter(k => !!S.todayRecs[k.id]);
  const shown = !q ? base : base.filter(c => matchKid(c, q));
  const isOwnerRole = S.profile.role === 'owner';
  document.getElementById('view').innerHTML = `
    <div class="card">
      <h2>${L2('الأطفال','Children')} (${shown.length})</h2>
      ${f ? `<div class="fchip"><span class="badge ok">${f === 'present' ? L2('حضروا النهاردة','Present today') : L2('مسجلين النهاردة','Recorded today')}</span><button type="button" class="small ghost" id="clearFilter">${L2('إلغاء الفلتر','Clear filter')}</button></div>` : ''}
      <div class="searchbar">
        <input id="childSearch" placeholder="${L2('ابحث بالكود أو الاسم أو الرقم القومي أو تليفون ولي الأمر','Search by ID, name, national ID or guardian phone')}" value="${esc(S.q || '')}">
      </div>
      ${isOwnerRole ? `<div class="row" style="margin-top:8px"><button type="button" class="small ghost" id="openArchive">${L2('الأرشيف', 'Archive')}</button></div>` : ''}
    </div>
    <div class="grid" id="kidsGrid">${shown.map(c => childCard(c, progress[c.id] || [], phoneOf)).join('') || '<div class="card">' + L2('لا يوجد أطفال مطابقون.', 'No matching children.') + '</div>'}</div>`;
  const oa = document.getElementById('openArchive');
  if (oa) oa.onclick = () => { S.childArchive = true; S.archiveQ = ''; viewChildArchive(); };
  const cf = document.getElementById('clearFilter');
  if (cf) cf.onclick = () => { S.childFilter = null; viewChildren(); };
  const searchEl = document.getElementById('childSearch');
  searchEl.oninput = () => {
    S.q = searchEl.value;
    const val = S.q.trim().toLowerCase();
    const list = !val ? base : base.filter(c => matchKid(c, val));
    document.getElementById('kidsGrid').innerHTML = list.map(c => childCard(c, progress[c.id] || [], phoneOf)).join('') || '<div class="card">' + L2('لا يوجد أطفال مطابقون.', 'No matching children.') + '</div>';
    wireChildActions();
  };

  wireChildActions();
}
function splitName(full) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  return [parts[0] || '', parts[1] || '', parts[2] || '', parts.slice(3).join(' ') || ''];
}
function dobRange() {
  const t0 = new Date();
  const min = new Date(t0.getFullYear() - 6, t0.getMonth(), t0.getDate());
  const max = new Date(t0.getFullYear(), t0.getMonth() - 3, t0.getDate());
  const iso = d => d.toISOString().slice(0, 10);
  return { min: iso(min), max: iso(max) };
}
function guardianMode(c) {
  const p1 = !!(c.guardian1_phone || c.guardian1_id), p2 = !!(c.guardian2_phone || c.guardian2_id);
  if (p1 && !p2) return 'father';
  if (p2 && !p1) return 'mother';
  return 'both';
}
function primaryGuardian(c) {
  const p1 = c.guardian1_phone, p2 = c.guardian2_phone;
  if (p1) return { name: c.guardian1_name || L2('ولي الأمر', 'Guardian'), phone: p1 };
  if (p2) return { name: c.guardian2_name || L2('ولي الأمر', 'Guardian'), phone: p2 };
  return { name: '', phone: '' };
}
function childFormFields(c) {
  const v = c || {};
  const n = splitName(v.full_name);
  const dr = dobRange();
  const mode = (v.guardian1_phone && !v.guardian2_phone) ? 'father'
    : (v.guardian2_phone && !v.guardian1_phone) ? 'mother' : 'both';
  return `<div class="grid">
      <div><label>الاسم الأول للطفل *</label><input id="cN1" value="${esc(n[0])}" placeholder="محمد" required data-letters="1" maxlength="25"><p class="hint">اسم الطفل الأول بس، من غير اسم الأب.</p></div>
      <div><label>اسم الأب *</label><input id="cN2" value="${esc(n[1])}" placeholder="أحمد" required data-letters="1" maxlength="25"><p class="hint">اسم والد الطفل.</p></div>
      <div><label>اسم الجد *</label><input id="cN3" value="${esc(n[2])}" placeholder="علي" required data-letters="1" maxlength="25"><p class="hint">اسم جد الطفل (أبو الأب).</p></div>
      <div><label>اسم العائلة *</label><input id="cN4" value="${esc(n[3])}" placeholder="حسن" required data-letters="1" maxlength="25"><p class="hint">اسم العائلة أو اللقب.</p></div>
      <div><label>${L2('تاريخ الميلاد *', 'Date of birth *')}</label><input id="cBirth" type="date" value="${v.birth_date || ''}" min="${dr.min}" max="${dr.max}" required><p class="hint">الحضانة بتقبل من ٣ شهور لحد ٦ سنين، فالتاريخ محدود بالمدى ده.</p></div>
      <div><label>النوع *</label><select id="cGender" required>
        <option value="" ${v.gender ? '' : 'selected'}>— اختر —</option>
        <option value="male" ${v.gender === 'male' ? 'selected' : ''}>${L2('ذكر', 'Male')}</option>
        <option value="female" ${v.gender === 'female' ? 'selected' : ''}>${L2('أنثى', 'Female')}</option>
      </select><p class="hint">مطلوب — بيظهر في ملف الطفل وقايمة الأطفال.</p></div>
      <div><label>${L2('الفصل *', 'Class *')}</label><input id="cClass" value="${esc(v.classroom || '')}" placeholder="KG1" required><p class="hint">اسم الفصل زي KG1 أو KG2 أو حضانة صغرى.</p></div>
      <div><label>${L2('الرقم القومي للطفل', 'Child national ID')}</label><input id="cNid" inputmode="numeric" maxlength="14" ${v.id ? '' : 'required'} pattern="[0-9]{14}" value="${esc(v.national_id || '')}" placeholder="14 رقم" ${v.id ? 'data-existing="1"' : ''}><p class="hint">${L2('مطلوب: ١٤ رقم بالظبط، أرقام بس، ومينفعش يتكرر لطفل تاني.', 'Required: exactly 14 digits, numbers only, and it cannot repeat for another child.')}</p></div>
      <div><label>الاشتراك الشهري *</label><input id="cFee" type="number" step="0.01" min="0" value="${v.monthly_fee != null ? v.monthly_fee : 1500}" required><p class="hint">المبلغ بالجنيه اللي بيتحصّل كل شهر.</p></div>
      <div><label>حالة أولياء الأمور *</label><select id="cMode">
        <option value="both" ${mode === 'both' ? 'selected' : ''}>${L2('الأب والأم', 'Both parents')}</option>
        <option value="father" ${mode === 'father' ? 'selected' : ''}>الأب بس</option>
        <option value="mother" ${mode === 'mother' ? 'selected' : ''}>الأم بس</option>
      </select><p class="hint">اختار "الأب بس" أو "الأم بس" لو واحد بس هو المسؤول.</p></div>
      <div><label>اسم الأب (ولي الأمر)</label><input id="cG1Name" value="${esc(v.guardian1_name || '')}" data-letters="1" placeholder="محمد أحمد علي حسن" maxlength="60"><p class="hint">بيتعبى أوتوماتيك من الاسم الرباعي، وتقدر تعدله.</p></div>
      <div><label>تليفون الأب</label><input id="cPh1" inputmode="tel" maxlength="15" value="${esc(v.guardian1_phone || '')}" placeholder="01012345678"><p class="hint">رقم موبايل الأب، أرقام بس (٨ لـ ١٥ رقم).</p></div>
      <div><label>اسم الأم (ولي الأمر)</label><input id="cG2Name" value="${esc(v.guardian2_name || '')}" data-letters="1" placeholder="سارة إبراهيم محمد" maxlength="60"><p class="hint">اسم الأم زي ما تحب يظهر في الملف.</p></div>
      <div><label>تليفون الأم</label><input id="cPh2" inputmode="tel" maxlength="15" value="${esc(v.guardian2_phone || '')}" placeholder="01112345678"><p class="hint">رقم موبايل الأم، أرقام بس (٨ لـ ١٥ رقم).</p></div>
      <div><label>العنوان *</label><input id="cAddr" value="${esc(v.address || '')}" placeholder="المدينة، الشارع، رقم العمارة" required maxlength="120"><p class="hint">عنوان سكن الطفل مطلوب: المدينة والشارع ورقم العمارة.</p></div>
      <div><label>الإيميل</label><input id="cEmail" type="email" value="${esc(v.email || '')}" placeholder="name@example.com" maxlength="80"><p class="hint">اختياري — لو كتبته لازم يكون إيميل صح (مثال: name@example.com).</p></div>
      <div><label>ملاحظات (حساسية/تنبيهات)</label><input id="cNotes" value="${esc(v.notes || '')}" placeholder="حساسية من الألبان، تنبيهات صحية" maxlength="500"><p class="hint">أي حاجة مهمة عن صحة الطفل (اختياري).</p></div>
      <div><label>صورة الطفل</label><input id="cPhoto" type="file" accept="image/*"><p class="hint">صورة واضحة للوجه (اختياري).</p></div>
    </div>`;
}
function readChildForm() {
  const parts = [1,2,3,4].map(i => ((document.getElementById('cN' + i) || {}).value || '').trim());
  const mode = (document.getElementById('cMode') || {}).value || 'both';
  const val = id => ((document.getElementById(id) || {}).value || '').trim();
  return {
    full_name: parts.filter(Boolean).join(' '),
    birth_date: val('cBirth') || null,
    national_id: val('cNid') || null,
    classroom: val('cClass') || null,
    gender: val('cGender') || null,
    address: val('cAddr') || null,
    email: val('cEmail') || null,
    notes: val('cNotes') || null,
    guardian1_phone: mode === 'mother' ? null : (normPhone(val('cPh1')) || null),
    guardian2_phone: mode === 'father' ? null : (normPhone(val('cPh2')) || null),
    guardian1_name: mode === 'mother' ? null : (val('cG1Name') || null),
    guardian2_name: mode === 'father' ? null : (val('cG2Name') || null),
    monthly_fee: Number(val('cFee') || 0),
    _mode: mode
  };
}
function validateChildForm() {
  const hasDigit = s => /[0-9\u0660-\u0669]/.test(s);
  const parts = [1,2,3,4].map(i => ((document.getElementById('cN' + i) || {}).value || '').trim());
  const labels = ['الاسم الأول', 'اسم الأب', 'اسم الجد', 'اسم العائلة'];
  for (let i = 0; i < 4; i++) {
    if (!parts[i]) return labels[i] + ' مطلوب';
    if (hasDigit(parts[i])) return labels[i] + ' لازم حروف بس من غير أرقام';
  }
  const birth = (document.getElementById('cBirth') || {}).value || '';
  if (!birth) return 'تاريخ الميلاد مطلوب';
  const dr = dobRange();
  if (birth < dr.min || birth > dr.max) return 'تاريخ الميلاد لازم يكون بين ٣ شهور و٦ سنين';
  if (!((document.getElementById('cClass') || {}).value || '').trim()) return 'الفصل مطلوب';
  if (!((document.getElementById('cGender') || {}).value || '').trim()) return 'النوع مطلوب — اختر ذكر أو أنثى';
  if (!((document.getElementById('cAddr') || {}).value || '').trim()) return 'العنوان مطلوب';
  const em = ((document.getElementById('cEmail') || {}).value || '').trim();
  if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return 'الإيميل مش مظبوط — اكتبه بالشكل name@example.com';
  const nid = ((document.getElementById('cNid') || {}).value || '').trim();
  if (nid && !/^[0-9]{14}$/.test(nid)) return 'الرقم القومي لازم ١٤ رقم بالظبط';
  const mode = (document.getElementById('cMode') || {}).value || 'both';
  const g1p = normPhone((document.getElementById('cPh1') || {}).value || '');
  const g2p = normPhone((document.getElementById('cPh2') || {}).value || '');
  if (mode !== 'mother' && !g1p) return 'تليفون الأب مطلوب (أو اختار "الأم بس")';
  if (mode !== 'father' && !g2p) return 'تليفون الأم مطلوب (أو اختار "الأب بس")';
  if (g1p && !/^[0-9]{8,15}$/.test(g1p)) return 'تليفون الأب أرقام بس (٨ لـ ١٥ رقم)';
  if (g2p && !/^[0-9]{8,15}$/.test(g2p)) return 'تليفون الأم أرقام بس (٨ لـ ١٥ رقم)';
  if (mode !== 'mother' && hasDigit(((document.getElementById('cG1Name') || {}).value || ''))) return 'اسم الأب لازم حروف بس';
  if (mode !== 'father' && hasDigit(((document.getElementById('cG2Name') || {}).value || ''))) return 'اسم الأم لازم حروف بس';
  const fee = Number(((document.getElementById('cFee') || {}).value || 0));
  if (!(fee > 0)) return 'الاشتراك الشهري لازم يكون أكبر من صفر';
  return '';
}
function wireChildFormExtras() {
  const g1 = document.getElementById('cG1Name');
  const parts = [1,2,3,4].map(i => document.getElementById('cN' + i));
  let touched = !!(g1 && g1.value.trim());
  if (g1) g1.addEventListener('input', () => { touched = true; });
  const fill = () => {
    if (!g1 || touched) return;
    const p = parts.map(el => el ? el.value.trim() : '').filter(Boolean);
    if (p.length > 1) g1.value = p.slice(1).join(' ');
  };
  parts.forEach(el => { if (el) el.addEventListener('input', fill); });
  const modeEl = document.getElementById('cMode');
  const applyMode = clear => {
    const m = modeEl ? modeEl.value : 'both';
    const ph1 = document.getElementById('cPh1'), ph2 = document.getElementById('cPh2');
    const n1 = document.getElementById('cG1Name'), n2 = document.getElementById('cG2Name');
    if (ph1) ph1.disabled = (m === 'mother');
    if (n1) n1.disabled = (m === 'mother');
    if (ph2) ph2.disabled = (m === 'father');
    if (n2) n2.disabled = (m === 'father');
    if (clear) {
      if (m === 'father') { if (ph2) ph2.value = ''; if (n2) n2.value = ''; }
      if (m === 'mother') { if (ph1) ph1.value = ''; if (n1) n1.value = ''; }
    }
  };
  if (modeEl) modeEl.addEventListener('change', () => applyMode(true));
  applyMode(false);
}
function childAddView() {
  clearBusyAll();
  document.getElementById('view').innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:flex-start;align-items:center">
        <button class="small ghost" id="backToKids">رجوع للأطفال</button>
      </div>
      <form id="addChild" novalidate style="margin-top:12px">
        ${childFormFields(null)}
        <div class="row" style="margin-top:12px"><button type="submit">إضافة</button><button type="button" class="ghost" id="cancelAdd">${L2('إلغاء', 'Cancel')}</button></div>
        <p class="err" id="cErr"></p>
      </form>
    </div>`;
  wireChildFormExtras();
  document.getElementById('backToKids').onclick = () => { S.page = null; S.tab = 'children'; renderApp(); };
  document.getElementById('cancelAdd').onclick = () => { S.page = null; S.tab = 'children'; renderApp(); };
  document.getElementById('addChild').onsubmit = async ev => {
    if (S.addBusy) return;
    ev.preventDefault();
    const el = document.getElementById('cErr');
    el.textContent = '';
    const row = readChildForm();
    // field errors first, in the order the fields appear, then the national ID requirement
    const vErr = validateChildForm();
    if (vErr) { el.textContent = vErr; return; }
    const _nidEl = document.getElementById('cNid');
    if (_nidEl && !/^[0-9]{14}$/.test(String(_nidEl.value || '').trim())) {
      toast(L2('الرقم القومي للطفل مطلوب ولازم ١٤ رقم بالظبط', "The child's national ID is required and must be exactly 14 digits"));
      _nidEl.focus();
      return;
    }
    const _over = [...document.querySelectorAll('#addChild input[maxlength]')].filter(el2 => el2.value.length > Number(el2.maxLength));
    if (_over.length) { toast(L2('فيه حقول أطول من المسموح — قصّرها الأول', 'Some fields are longer than allowed — shorten them first')); return; }
    const gm = row._mode; delete row._mode;
    S.addBusy = true;
    const _ab = document.querySelector('#addChild button[type="submit"]');
    if (_ab) { _ab.disabled = true; setBusy(_ab, true); }
    try {
      const file = document.getElementById('cPhoto').files[0];
      if (file) { row.photo_path = await uploadPhoto(file, 'child'); row.photo_url = null; }
      const feeVal = Number(row.monthly_fee || 0);
      delete row.monthly_fee;
      const { data: ins, error } = await sb.from('children').insert(row).select().single();
      if (error) { el.textContent = friendlyDbError(error); return; }
      if (ins) {
        await sb.from('child_fee').insert({ child_id: ins.id, monthly_fee: feeVal });
        await sb.from('child_payment').insert({ child_id: ins.id, payment_status: 'unpaid', payment_due_date: isoLocal(new Date(Date.now() + 5 * 86400000)) });
      }
      const linked = ins ? await autoLinkGuardians(ins) : 0;
      S.page = null; S.tab = 'children';
      if (ins) S.openChild = ins.id;
      toast(linked ? 'تمت إضافة الطفل وربط حساب ولي أمر موجود' : 'تمت إضافة الطفل');
      viewChildren();
    } catch (e) { el.textContent = friendlyDbError(e); }
    finally {
      // a failed save must leave the form usable straight away
      S.addBusy = false;
      if (_ab) { _ab.disabled = false; setBusy(_ab, false); }
    }
  };
}
function childEditView(c) {
  clearBusyAll();
  const ph = slot => {
    const p = (S.parents || []).find(x => x.id === (slot === 1 ? c.guardian1_id : c.guardian2_id));
    return (slot === 1 ? c.guardian1_phone : c.guardian2_phone) || (p && p.phone) || '';
  };
  const cc = { ...c, guardian1_phone: ph(1), guardian2_phone: ph(2) };
  document.getElementById('view').innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <button class="small ghost" id="backToChild">رجوع لملف الطفل</button>
        <h2 style="margin:0">تعديل بيانات ${esc(c.full_name)}</h2>
      </div>
      <form id="editChild" novalidate style="margin-top:12px">
        ${childFormFields(cc)}
        <div class="row" style="margin-top:12px"><button type="submit">${L2('حفظ التعديلات', 'Save changes')}</button><button type="button" class="ghost" id="cancelEdit">${L2('إلغاء', 'Cancel')}</button></div>
        <p class="err" id="eErr"></p>
      </form>
    </div>`;
  wireChildFormExtras();
  document.getElementById('backToChild').onclick = () => { S.page = null; viewChildren(); };
  document.getElementById('cancelEdit').onclick = () => { S.page = null; viewChildren(); };
  document.getElementById('editChild').onsubmit = async ev => {
    ev.preventDefault();
    const el = document.getElementById('eErr');
    el.textContent = '';
    const row = readChildForm();
    const vErr = validateChildForm();
    if (vErr) { el.textContent = vErr; return; }
    const gm = row._mode; delete row._mode;
    if (gm === 'father') { row.guardian2_id = null; row.guardian2_name = null; row.guardian2_phone = null; }
    if (gm === 'mother') { row.guardian1_id = null; row.guardian1_name = null; row.guardian1_phone = null; }
    try {
      const file = document.getElementById('cPhoto').files[0];
      let _newPhoto = null;
      if (file) { _newPhoto = await uploadPhoto(file, c.child_code || 'child'); row.photo_path = _newPhoto; row.photo_url = null; }
      // delete the replaced photo while the row still points at it: once the row moves on, the
      // storage read policy hides the old object and it can never be removed again
      if (_newPhoto && c.photo_path && c.photo_path !== _newPhoto) {
        try { await sb.storage.from('avatars').remove([c.photo_path]); } catch (e) {}
      }
      // only send the fields that actually changed, so a second tab cannot wipe the other tab's edits
      const feeVal = row.monthly_fee;
      delete row.monthly_fee;
      const patch = {};
      const norm = v => (v === '' || v === undefined ? null : v);
      Object.keys(row).forEach(k => {
        if (String(norm(row[k])) !== String(norm(c[k]))) patch[k] = row[k];
      });
      if (Object.keys(patch).length) {
        const { error } = await sb.from('children').update(patch).eq('id', c.id);
        if (error) { el.textContent = friendlyDbError(error); return; }
      }
      if (file && c.photo_path && c.photo_path !== row.photo_path) await prunePhoto(c.photo_path);
      if (String(Number(feeVal || 0)) !== String(Number(c.monthly_fee || 0))) {
        const { error: fErr } = await sb.from('child_fee').upsert({ child_id: c.id, monthly_fee: Number(feeVal || 0) }, { onConflict: 'child_id' });
        if (fErr) { el.textContent = friendlyDbError(fErr); return; }
      }
      await autoLinkGuardians({ ...c, ...row });
      S.page = null; S.openChild = c.id;
      toast('تم حفظ التعديلات');
      viewChildren();
    } catch (e) { el.textContent = friendlyDbError(e); }
  };
}
// v214 · 500-character cap on the daily-record note, with a live counter
function wireNoteCap(taId, countId) {
  const ta = document.getElementById(taId), box = document.getElementById(countId);
  if (!ta || !box) return;
  const CAP = 500;
  const upd = () => {
    const n = ta.value.length;
    const over = n >= CAP;
    box.textContent = arNum(n) + ' / ' + arNum(CAP) + (over ? ' · ' + L2('وصلت للحد الأقصى ٥٠٠ حرف', '500-character limit reached') : '');
    box.classList.toggle('over', over);
  };
  ta.addEventListener('input', upd);
  upd();
}
function recFormHtml(c, cur) {
  const c0 = cur || {};
  return `<div class="attstandalone"><div class="attlabel">${L2('حضور النهاردة', "Today's attendance")}</div>${attBarHtml(c.id, c0.attendance || '', false)}<div class="hint">${L2('الحضور بيتسجل لوحده من غير سجل الحالة.', 'Attendance is recorded on its own, without the status record.')}</div></div>
  <form id="frForm" novalidate style="margin-top:10px">
    <div class="grid">
      <div><label>الحالة الدراسية</label>${optSelect('academic', 'frAca', c0.academic_status)}<input class="fnote" id="frAcaNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(c0.note_academic || '')}"></div>
      <div><label>الحالة الصحية</label>${optSelect('health', 'frHea', c0.health_status)}<input class="fnote" id="frHeaNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(c0.note_health || '')}"></div>
      <div><label>الطعام</label>${optSelect('food', 'frFoo', c0.food)}<input class="fnote" id="frFooNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(c0.note_food || '')}"></div>
      <div><label>النوم</label>${optSelect('sleep', 'frSle', c0.sleep)}<input class="fnote" id="frSleNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(c0.note_sleep || '')}"></div>
      <div><label>تقييم التقدم (١ ضعيف - ٥ ممتاز)</label><select id="frProg" required>
        <option value="" ${c0.progress ? '' : 'selected'}>— اختر —</option>
        ${[1,2,3,4,5].map(n => `<option value="${n}" ${Number(c0.progress) === n ? 'selected' : ''}>${n}</option>`).join('')}
      </select></div>
    </div>
    <label>ملاحظات (اختياري)</label><textarea id="frNote" maxlength="500">${esc(c0.notes || '')}</textarea>
    <p class="hint notecap" id="frNoteCount"></p>
    <div class="row" style="margin-top:12px"><button type="submit" id="frSave">حفظ سجل اليوم</button></div>
    <p class="err" id="frErr"></p>
  </form>`;
}
async function childFileView(c, progress) {
  clearBusyAll();
  // v214 · the file used to stay blank (header + nav only) until every query came back
  paintSkeleton();
  await loadOptions(true);
  const isOwner = S.profile.role === 'owner';
  const parents = S.parents || [];
  const g1p = parents.find(p => p.id === c.guardian1_id) || {};
  const g2p = parents.find(p => p.id === c.guardian2_id) || {};
  const { data: recs } = await sb.from('daily_records').select('*').eq('child_id', c.id)
    .order('record_date', { ascending: false }).limit(5);
  const names = await staffNameMap();
  const locked = payLocked(c);
  document.getElementById('view').innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <button class="small ghost" id="backKids">رجوع للأطفال</button>
        <h2 style="margin:0">${esc(c.full_name)} <span class="badge id">${esc(c.child_code || '—')}</span></h2>
      </div>
      <div class="childhead" style="margin-top:12px">
        ${avatarHtml(c)}
        <div class="meta" style="margin:0">
          ${S.profile.role !== 'owner' ? '' : (c.payment_status === 'paid' ? '<span class="badge ok">مدفوع</span>' : `<span class="badge bad">غير مدفوع${locked ? ' — مقفل' : ''}</span>`)}
          <span id="todayBadge">${todayBadgeHtml(c.id)}</span>
        </div>
      </div>
      <div class="attwrap" style="margin-top:12px">${attBarHtml(c.id)}</div>
      <div class="meta" style="margin-top:10px">
        الفصل: ${esc(c.classroom || '—')}${c.gender ? ` · ${L2('النوع', 'Gender')}: ${c.gender === 'female' ? L2('أنثى', 'Female') : L2('ذكر', 'Male')}` : ''}<br>
        تاريخ الميلاد: ${fmt(c.birth_date)}<br>
        الرقم القومي: ${esc(c.national_id || '—')}<br>
        العنوان: ${esc(c.address || '—')}<br>
        الإيميل: ${esc(c.email || '—')}<br>
        ملاحظات: ${esc(c.notes || '—')}<br>
        ${S.profile.role === 'owner' ? `الاشتراك الشهري: ${arNum(Number(c.monthly_fee || 0))} ج.م · آخر موعد للسداد: ${fmt(c.payment_due_date)}<br>` : ''}
        ${[['الأب', c.guardian1_phone || g1p.phone], ['الأم', c.guardian2_phone || g2p.phone]].filter(([, ph]) => !!ph).map(([lbl, ph]) => `تليفون ${lbl}: ${esc(ph)}`).join(' · ') || 'مفيش تليفون مسجل'}
      </div>
      ${gaugeRing((progress || [])[c.id] || [], 124)}
      <div class="row" style="margin-top:14px;flex-wrap:wrap">
        ${isOwner ? `<button class="small ghost" data-edit="${c.id}">تعديل البيانات</button>` : ''}
        ${isOwner ? `${c.payment_status === 'paid' ? `<span class="badge ok">🔒 ${L2('مدفوع — الحالة مقفولة', 'Paid — status locked')}</span>` : `<button class="small ghost" data-pay="${c.id}" data-status="paid">تسجيل كمُدفوع</button>`}
        <button class="small danger" data-del="${c.id}">${L2('أرشفة','Archive')}</button>` : ''}
        <span id="pickupSlot">${isTodayCairo(c.pickup_ready_at)
          ? `<span class="badge ok">${L2('جاهز للاستلام ✓', 'Ready for pickup ✓')}</span>`
          : `<button class="small" id="pickupBtn">${L2('جاهز للاستلام', 'Ready for pickup')}</button>`}</span>
      </div>
    </div>
    <div class="card">
      <div class="row" id="recToggle" style="justify-content:space-between;align-items:center;cursor:pointer">
        <h3 style="margin:0">السجل اليومي</h3>
        <span class="badge" id="recArrow">▼</span>
      </div>
      <p class="hint" id="recHint" style="margin:8px 0 0">${(recs || []).some(r => r.record_date === today()) ? 'متسجل النهارده — اضغط للتعديل' : 'لسه متملوش — اضغط لتسجيل متابعة النهارده'}</p>
      <div id="recBox" style="display:none">${recFormHtml(c, (recs || []).find(r => r.record_date === today()) || {})}</div>
    </div>
    ${isOwner ? `<div class="card">
      <h3 style="margin:0 0 4px">حسابات أولياء الأمور</h3>
      <p class="hint">اختر ولي الأمر (الأب أو الأم) وأنشئ له حساب دخول، أو اربط حساب موجود بنفس التليفون.</p>
      <div class="grid">${guardianMode(c) !== 'mother' ? guardianSlotHtml(c, 1) : ''}${guardianMode(c) !== 'father' ? guardianSlotHtml(c, 2) : ''}</div>
    </div>` : ''}
    <div class="card"><h3>آخر السجلات — ${esc(c.full_name)} <span class="badge id">${esc(c.child_code || '—')}</span></h3>
      ${(recs || []).map(r => `<div class="record">
        <div class="row" style="justify-content:space-between">
          <div><span class="badge id">${esc(c.full_name)} · ${esc(c.child_code || '')}</span>
            <strong>${fmt(r.record_date)}</strong> — ${ATT_AR[r.attendance] || '—'}
            ${r.progress ? `<span class="badge">تقدم ${r.progress}/5</span>` : ''}
            ${recBy(r, names)}</div>
          <div class="row" style="gap:6px">
            <button class="small ghost" data-pdf="${r.id}" data-child="${c.id}">PDF</button>
            <button class="small ghost" data-wa="${r.id}" data-child="${c.id}">واتساب</button>
          </div>
        </div>
        <div class="meta">دراسي: ${esc(r.academic_status || '—')} · صحي: ${esc(r.health_status || '—')} · أكل: ${esc(r.food || '—')} · نوم: ${esc(r.sleep || '—')}</div>
        ${r.notes ? `<div class="recnote1" title="${esc(String(r.notes))}"><span class="rnl">${L2('ملاحظات', 'Notes')}:</span> ${esc(String(r.notes).length > 160 ? String(r.notes).slice(0, 160).trim() + '…' : String(r.notes))}</div>` : ''}
      </div>`).join('') || '<p class="hint">لا سجلات بعد.</p>'}
    </div>`;

  document.getElementById('backKids').onclick = () => { S.openChild = null; S.editingChild = null; S.recOpenChild = null; viewChildren(); };
  const recToggle = document.getElementById('recToggle');
  if (recToggle) recToggle.onclick = () => {
    const box = document.getElementById('recBox');
    const arrow = document.getElementById('recArrow');
    if (!box) return;
    const open = box.style.display === 'none';
    box.style.display = open ? '' : 'none';
    if (arrow) arrow.textContent = open ? '▲' : '▼';
  };
  const pickupBtn = document.getElementById('pickupBtn');
  if (pickupBtn) pickupBtn.onclick = async () => {
    setBusy(pickupBtn, true);
    const { error } = await sb.from('children').update({ pickup_ready_at: new Date().toISOString() }).eq('id', c.id);
    setBusy(pickupBtn, false);
    if (error) { toast(friendlyDbError(error)); return; }
    const slot = document.getElementById('pickupSlot');
    if (slot) slot.innerHTML = `<span class="badge ok">${L2('جاهز للاستلام ✓', 'Ready for pickup ✓')}</span>`;
    toast(L2('تم إرسال إشعار لولي الأمر', 'Parent notified'));
  };
  const frForm = document.getElementById('frForm');
  wireNoteCap('frNote', 'frNoteCount');
  if (frForm) frForm.onsubmit = async ev => {
    ev.preventDefault();
    const el = document.getElementById('frErr'); el.textContent = '';
    clearFieldErrors();
    const need = [['frAca', 'الحالة الدراسية'], ['frHea', 'الحالة الصحية'], ['frFoo', 'الطعام'], ['frSle', 'النوم'], ['frProg', 'تقييم التقدم']];
    const miss = need.find(([id]) => !(((document.getElementById(id) || {}).value) || ''));
    if (miss) { const m = 'لازم تختار ' + miss[1]; el.textContent = m + ' قبل الحفظ'; markFieldError(miss[0], m); return; }
    const noteEl = document.getElementById('frNote');
    if (noteEl && noteEl.value.trim().length > 500) { el.textContent = 'الملاحظات أطول من ٥٠٠ حرف — قصّرها الأول قبل الحفظ'; markFieldError('frNote', 'الملاحظات أطول من ٥٠٠ حرف'); setTimeout(clearBusyAll, 0); return; }
    const row = {
      child_id: c.id, record_date: today(),
      academic_status: document.getElementById('frAca').value.trim() || null,
      health_status: document.getElementById('frHea').value.trim() || null,
      food: document.getElementById('frFoo').value.trim() || null,
      sleep: document.getElementById('frSle').value.trim() || null,
      progress: Number(document.getElementById('frProg').value || 3),
      note_academic: (document.getElementById('frAcaNote').value || '').trim() || null,
      note_health: (document.getElementById('frHeaNote').value || '').trim() || null,
      note_food: (document.getElementById('frFooNote').value || '').trim() || null,
      note_sleep: (document.getElementById('frSleNote').value || '').trim() || null,
      notes: document.getElementById('frNote').value.trim() || null,
      created_by: S.profile.id,
      author_name: S.profile.full_name || null
    };
    const btn = document.getElementById('frSave');
    if (btn) setBusy(btn, true);
    const { error } = await sb.from('daily_records').upsert(row, { onConflict: 'child_id,record_date' });
    if (btn) setBusy(btn, false);
    if (error) { el.textContent = friendlyDbError(error); return; }
    S.todayRecs = S.todayRecs || {};
    S.todayRecs[c.id] = Object.assign({}, S.todayRecs[c.id] || {}, row);
    S.recOpenChild = null;
    const box = document.getElementById('recBox');
    if (box) box.style.display = 'none';
    const arrow = document.getElementById('recArrow');
    if (arrow) arrow.textContent = '▼';
    const hint = document.getElementById('recHint');
    if (hint) hint.textContent = 'متسجل النهارده — اضغط للتعديل';
    const badge = document.getElementById('todayBadge');
    const attNow = (S.todayRecs[c.id] || {}).attendance;
    if (badge) badge.innerHTML = attNow ? `<span class="badge ok">${ATT_AR[attNow] || 'حاضر'} اليوم</span>` : `<span class="badge warn">${L2('الحضور لسه متسجلش', 'Attendance not recorded yet')}</span>`;
    toast('تم حفظ السجل');
  };
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { S.editId = b.dataset.edit; S.page = 'childEdit'; viewChildren(); });
  document.querySelectorAll('[data-pay]').forEach(b => b.onclick = async () => {
    if (b.dataset.status === 'paid') {
      const kid = (S.kidsCache || []).find(k => k.id === b.dataset.pay) || {};
      const ok = await confirmPaid(kid);
      if (!ok) return;
    }
    const { error } = await sb.rpc('admin_set_payment', { p_child: b.dataset.pay, p_status: b.dataset.status });
    if (error) { toast(friendlyDbError(error)); return; }
    toast('تم تحديث حالة الدفع'); S.bellTs = 0; refreshBell(); viewChildren();
  });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const pw = await askPassword(T('أرشفة الطفل؟'));
    if (!pw) return;
    const a = await sb.rpc('admin_archive_child', { p_child: b.dataset.del, p_password: pw });
    if (a.error) { toast(err(a.error)); return; }
    invalidateCache();
    S.openChild = null; toast(L2('تمت الأرشفة — السجلات محفوظة وتقدر ترجّعه من الأرشيف', 'Archived — records kept, and you can restore it from the archive')); viewChildren();
  });
  wireRecordsPdfWa();

  document.querySelectorAll('[data-mkparent]').forEach(b => b.onclick = async () => {
    const slot = Number(b.dataset.slot), cid = b.dataset.mkparent;
    const name = (document.getElementById('gName' + slot).value || '').trim();
    const phone = b.dataset.phone || '';
    const out = document.getElementById('gOut' + slot);
    out.innerHTML = '';
    if (!name) { out.innerHTML = '<p class="err">اكتب اسم ولي الأمر</p>'; return; }
    setBusy(b, true);
    try {
      const r = await createParentAccount(cid, slot, name, phone);
      setBusy(b, false);
      if (r.linked) { toast('تم ربط حساب ولي أمر موجود'); viewChildren(); return; }
      out.innerHTML = '<div class="credbox"><div class="meta">تم إنشاء الحساب. ابعت البيانات دي لولي الأمر:</div>'
        + '<div class="cred">رقم الدخول: <b>' + esc(r.phone) + '</b> · كلمة مرور مؤقتة: <b>' + esc(r.password) + '</b></div>'
        + '<div class="row" style="margin-top:8px"><button type="button" class="small" id="waCred' + slot + '">إرسال على واتساب</button></div></div>';
      document.getElementById('waCred' + slot).onclick = () => openWa(r.phone, waParentMsg(r));
    } catch (e) {
      setBusy(b, false);
      out.innerHTML = '<p class="err">' + esc(err(e)) + '</p>';
    }
  });
  document.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => {
    const slot = Number(b.dataset.slot);
    const out = document.getElementById('gOut' + slot);
    out.innerHTML = '';
    setBusy(b, true);
    try {
      const pw = tempPass();
      const { error } = await sb.rpc('admin_set_password', { p_user: b.dataset.reset, p_password: pw });
      if (error) throw error;
      const { error: e2 } = await sb.from('profiles').update({ must_change_password: true }).eq('id', b.dataset.reset);
      if (e2) throw e2;
      setBusy(b, false);
      out.innerHTML = '<div class="credbox"><div class="meta">كلمة مرور مؤقتة جديدة — تظهر مرة واحدة، والولي هيتطلب تغييرها أول دخول:</div>'
        + '<div class="cred">رقم الدخول: <b>' + esc(b.dataset.phone) + '</b> · كلمة المرور: <b>' + esc(pw) + '</b></div>'
        + '<div class="row" style="margin-top:8px"><button type="button" class="small ghost" id="cp' + slot + '">نسخ</button>'
        + '<button type="button" class="small" id="waR' + slot + '">إرسال على واتساب</button></div></div>';
      document.getElementById('cp' + slot).onclick = async () => {
        try { await navigator.clipboard.writeText('رقم الدخول: ' + b.dataset.phone + ' · كلمة المرور: ' + pw); toast('تم النسخ'); }
        catch (e) { toast('تعذر النسخ'); }
      };
      document.getElementById('waR' + slot).onclick = () => openWa(b.dataset.phone, waParentMsg({ name: b.dataset.name, phone: b.dataset.phone, password: pw }));
    } catch (e) {
      setBusy(b, false);
      out.innerHTML = '<p class="err">' + esc(err(e)) + '</p>';
    }
  });
  document.querySelectorAll('[data-unlink]').forEach(b => b.onclick = async () => {
    const slot = Number(b.dataset.slot);
    const patch = slot === 1 ? { guardian1_id: null } : { guardian2_id: null };
    const { error } = await sb.from('children').update(patch).eq('id', b.dataset.unlink);
    if (error) { toast(friendlyDbError(error)); return; }
    toast('تم إلغاء الربط'); viewChildren();
  });
}
function wireRecordsPdfWa() {
  document.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => sendPdf(b.dataset.child, b.dataset.pdf));
  document.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => sendWhatsApp(b.dataset.child, b.dataset.wa));
  wireChildActions();
}
async function sendPdf(childId, recId) {
  const kids = await loadChildren();
  const c = kids.find(k => k.id === childId);
  if (!c) return;
  const { data: r } = await sb.from('daily_records').select('*').eq('id', recId).single();
  if (!r) { toast('السجل غير موجود'); return; }
  setBusy(document.body, true);
  try {
    await buildReportPdf(c, r);
    toast('تم تحميل PDF');
  } catch (e) { toast('تعذر إنشاء PDF: ' + err(e)); }
  finally { clearBusyAll(); }
}
// ---------- v165 · attendance is its own quick action, separate from the daily record ----------
function attState(childId) {
  const r = (S.todayRecs || {})[childId] || {};
  return (r.attendance === 'present' || r.attendance === 'late') ? 'present' : 'absent';
}
function attRowOf(childId) { return (S.todayRecs || {})[childId] || {}; }
function attLocked(childId) { return !!attRowOf(childId).attendance_locked_at; }
// v199: no mark is not the same as a recorded absence
function attRaw(childId) { return attRowOf(childId).attendance || null; }
function todayBadgeHtml(childId) {
  const a = attRaw(childId);
  if (a === 'present') return `<span class="badge ok">${L2('حاضر اليوم', 'Present today')}</span>`;
  if (a === 'late') return `<span class="badge warn">${L2('متأخر اليوم', 'Late today')}</span>`;
  if (a === 'excused') return `<span class="badge warn">${L2('بإذن اليوم', 'Excused today')}</span>`;
  if (a === 'absent') return `<span class="badge bad">${L2('غائب اليوم', 'Absent today')}</span>`;
  return `<span class="badge">${L2('لسه متسجلش النهاردة', 'Not marked yet today')}</span>`;
}

// absent is the default: no record for the day means the child is absent
function attBarHtml(childId) {
  const state = attState(childId);
  const locked = attLocked(childId);
  const owner = S.profile && S.profile.role === 'owner';
  if (state === 'present') {
    const note = locked
      ? `<span class="attlock">${owner ? L2('متأكد — تقدر ترجّعه غائب', 'Confirmed — you can revert it') : L2('متأكد ومقفول — صاحب الحضانة بس اللي يغيّره', 'Confirmed and locked — only the owner can change it')}</span>`
      : '';
    const undo = owner ? `<button type="button" class="attbtn revert" data-att="${childId}" data-val="absent">${L2('إرجاع لغائب', 'Back to absent')}</button>` : '';
    return `<div class="attbar" data-attbar="${childId}"><span class="badge ok">${L2('حاضر', 'Present')}</span>${undo}${note}</div>`;
  }
  const btn = locked && !owner ? '' : `<button type="button" class="attbtn present" data-att="${childId}" data-val="present">${L2('تسجيل حاضر', 'Mark present')}</button>`;
  const raw = attRaw(childId);
  const badge = raw === 'absent'
    ? `<span class="badge bad">${L2('غائب', 'Absent')}</span>`
    : raw === 'excused'
      ? `<span class="badge warn">${L2('بإذن', 'Excused')}</span>`
      : `<span class="badge">${L2('لسه متسجلش', 'Not marked')}</span>`;
  return `<div class="attbar" data-attbar="${childId}">${badge}${btn}</div>`;
}

async function saveAttendance(childId, val) {
  const now = new Date().toISOString();
  // reverting a mark must undo it, not record an absence: drop an attendance-only row,
  // and only clear the mark when the row holds a real daily record
  if (val === 'absent') {
    const { data: cur } = await sb.from('daily_records').select('*').eq('child_id', childId).eq('record_date', today()).maybeSingle();
    if (!cur) { invalidateCache(); return true; }
    const hasContent = ['academic_status','health_status','food','sleep','progress','notes','note_academic','note_health','note_food','note_sleep']
      .some(k => cur[k] !== null && cur[k] !== undefined && String(cur[k]).trim() !== '');
    const q = hasContent
      ? sb.from('daily_records').update({ attendance: null, attendance_locked_at: null, attendance_locked_by: null }).eq('id', cur.id)
      : sb.from('daily_records').delete().eq('id', cur.id);
    const { error: e2 } = await q;
    if (e2) { toast(friendlyDbError(e2)); return false; }
    invalidateCache();
    S.todayRecs = S.todayRecs || {};
    if (hasContent) S.todayRecs[childId] = Object.assign({}, S.todayRecs[childId] || {}, { attendance: null, attendance_locked_at: null });
    else delete S.todayRecs[childId];
    toast(L2('رجع غائب', 'Back to absent'));
    return true;
  }
  const row = { child_id: childId, record_date: today(), attendance: val };
  if (val === 'present') {
    row.attendance_locked_at = now;
    row.attendance_locked_by = S.profile.id;
    row.created_by = S.profile.id;
    row.author_name = S.profile.full_name || null;
  } else {
    row.attendance_locked_at = null;
    row.attendance_locked_by = null;
  }
  const { error } = await sb.from('daily_records').upsert(row, { onConflict: 'child_id,record_date' });
  if (error) {
    const msg = String((error && (error.message || error.details || error.hint)) || '');
    if (msg.indexOf('attendance_locked') >= 0) toast(L2('الحضور متأكد ومقفول — صاحب الحضانة بس اللي يقدر يغيّره', 'Attendance is confirmed and locked — only the owner can change it'));
    else toast(friendlyDbError(error));
    return false;
  }
  invalidateCache();
  S.todayRecs = S.todayRecs || {};
  S.todayRecs[childId] = Object.assign({}, S.todayRecs[childId] || {}, row);
  toast(val === 'present' ? L2('اتسجل حاضر — ومقفول', 'Recorded present — and locked') : L2('رجع غائب', 'Back to absent'));
  return true;
}

function childCard(c, prog, phoneOf) {
  const pOf = id => ((S.parents || []).find(p => p.id === id) || {});
  const todayRec = (S.todayRecs || {})[c.id];
  const dayBadge = todayRec
    ? `<span class="badge ok">${ATT_AR[todayRec.attendance] || 'حاضر'} اليوم</span>`
    : `<span class="badge warn">لسه متملوش</span>`;
  const attCur = (todayRec && todayRec.attendance) || '';
  const locked = payLocked(c);
  const showMoney = S.profile.role === 'owner';
  const badge = !showMoney ? ''
    : c.payment_status === 'paid'
    ? '<span class="badge ok">مدفوع</span>'
    : `<span class="badge bad">غير مدفوع${locked ? ' — مقفل' : ''}</span>`;
  const g1 = c.guardian1_phone || (phoneOf ? phoneOf(c.guardian1_id) : '');
  const g2 = c.guardian2_phone || (phoneOf ? phoneOf(c.guardian2_id) : '');
  const nid1 = pOf(c.guardian1_id).national_id, nid2 = pOf(c.guardian2_id).national_id;
  const cell = (label, val, ltr) => `<div><span>${label}</span><b${ltr ? ' dir="ltr"' : ''}>${esc(val)}</b></div>`;
  const cells = [
    showMoney ? cell(L2('الاشتراك الشهري','Monthly fee'), arNum(Number(c.monthly_fee || 0)) + ' ج.م') : '',
    showMoney ? cell(L2('آخر موعد للسداد','Due date'), fmt(c.payment_due_date)) : '',
    cell(L2('الفصل','Class'), c.classroom || '—'),
    g1 ? cell(L2('تليفون الأب','Father phone'), g1, true) : '',
    g2 ? cell(L2('تليفون الأم','Mother phone'), g2, true) : '',
    nid1 ? cell(L2('الرقم القومي (الأب)','Father national ID'), nid1, true) : '',
    nid2 ? cell(L2('الرقم القومي (الأم)','Mother national ID'), nid2, true) : ''
  ].filter(Boolean).join('');
  const paidNow = c.payment_status === 'paid';
  const attRow = `<div class="attwrap">${attBarHtml(c.id)}</div>`;
  const acts = showMoney
    ? `<div class="kidacts">
         <button type="button" class="small ghost" data-edit="${c.id}">${L2('تعديل','Edit')}</button>
         <button type="button" class="small" data-pay="${c.id}" data-status="${paidNow ? 'unpaid' : 'paid'}">${paidNow ? L2('تسجيل كغير مدفوع','Mark unpaid') : L2('تسجيل كمُدفوع','Mark paid')}</button>
         <button type="button" class="small danger" data-del="${c.id}">${L2('أرشفة', 'Archive')}</button>
       </div>`
    : `<div class="kidacts"><button type="button" class="small ghost" data-open="${c.id}">${L2('فتح الملف','Open file')}</button></div>`;
  const actsWithAtt = attRow + acts;
  return `<div class="child kidcard" data-open="${c.id}">
    <div class="kidtop">
      ${avatarHtml(c)}
      <div class="kidid">
        <h3 class="kidname">${esc(c.full_name)}</h3>
        <div class="kidline">${esc(c.classroom || '—')} · ${esc(c.child_code || '—')}${c.gender ? ' · ' + (c.gender === 'female' ? L2('أنثى', 'Female') : L2('ذكر', 'Male')) : ''}</div>
      </div>
    </div>
    <div class="kidchips">${c.national_id && String(c.national_id).trim() ? '' : `<span class="badge warn">${L2('الرقم القومي ناقص', 'National ID missing')}</span>`}${badge}${dayBadge}${trendOf(prog)}</div>
    <div class="kidgrid">${cells}</div>
    ${(prog && prog.length) ? `<div class="kidprog">${gaugeRing(prog, 74)}</div>` : ''}
    ${actsWithAtt}
  </div>`;
}
function wireChildActions() {
  document.querySelectorAll('[data-open]').forEach(el => el.onclick = ev => {
    if (ev.target.closest('button') && !ev.target.closest('button[data-open]')) return;
    if (S.profile.role === 'employee') { S.empChild = el.dataset.open; S.recChild = el.dataset.open; S.openChild = el.dataset.open; }
    else { S.tab = 'children'; S.page = null; S.openChild = el.dataset.open; }
    renderApp();
  });
  document.querySelectorAll('[data-att]').forEach(b => b.onclick = async ev => {
    ev.stopPropagation();
    if (b.disabled) return;
    const val = b.dataset.val;
    const isOwner = S.profile && S.profile.role === 'owner';
    if (val === 'present' && !isOwner) {
      const ok = window.confirm(L2('تأكيد إن الطفل حاضر النهاردة؟\nبعد التأكيد مش هتقدر تغيّره — صاحب الحضانة بس اللي يقدر يعدّله.', 'Confirm the child is present today?\nAfter confirming you cannot change it — only the owner can.'));
      if (!ok) return;
    }
    b.disabled = true;
    const done = await saveAttendance(b.dataset.att, val);
    b.disabled = false;
    if (done) renderApp();
  });
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { S.openChild = b.dataset.edit; S.editId = b.dataset.edit; S.page = 'childEdit'; viewChildren(); });
  document.querySelectorAll('[data-pay]').forEach(b => b.onclick = async () => {
    if (b.dataset.status === 'paid') {
      const kid = (S.kidsCache || []).find(k => k.id === b.dataset.pay) || {};
      const ok = await confirmPaid(kid);
      if (!ok) return;
    }
    const { error } = await sb.rpc('admin_set_payment', { p_child: b.dataset.pay, p_status: b.dataset.status });
    if (error) { toast(friendlyDbError(error)); return; }
    toast('تم تحديث حالة الدفع'); S.bellTs = 0; refreshBell(); viewChildren();
  });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const pw = await askPassword(T('أرشفة الطفل؟'));
    if (!pw) return;
    const { error } = await sb.rpc('admin_archive_child', { p_child: b.dataset.del, p_password: pw });
    if (error) {
      const msg = String((error && (error.message || error.details)) || '');
      if (msg.indexOf('سجلات دفع') >= 0 || msg.indexOf('payment') >= 0) {
        if (window.confirm(L2('الطفل ده عليه سجلات دفع، فمينفعش يتمسح عشان الفلوس متضيعش.\nتحب نأرشفه بدل الحذف؟ هيتشال من القوايم وكل بياناته المالية بتفضل.', 'This child has payment records, so it cannot be deleted — money records must never disappear.\nArchive it instead? It leaves the lists and all its money records stay.'))) {
          const a = await sb.rpc('admin_archive_child', { p_child: b.dataset.del, p_password: pw });
          if (a.error) { toast(err(a.error)); return; }
          S.openChild = null; toast(L2('تمت الأرشفة', 'Archived')); viewChildren(); return;
        }
        return;
      }
      toast(friendlyDbError(error)); return;
    }
    invalidateCache();
    toast(L2('تمت الأرشفة — السجلات محفوظة وتقدر ترجّعه من الأرشيف', 'Archived — records kept, and you can restore it from the archive')); viewChildren();
  });
}

// ---------- whatsapp report ----------
function waNumber(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '20' + d.slice(1);
  return d;
}
function buildReport(c, r) {
  const lines = [
    `تقرير ${c.full_name} (${c.child_code || ''}) — ${fmt(r.record_date)}`,
    `الحضور: ${ATT_AR[r.attendance] || '—'}`,
    `الحالة الدراسية: ${r.academic_status || '—'}`,
    `الحالة الصحية: ${r.health_status || '—'}`,
    `الطعام: ${r.food || '—'}`,
    `النوم: ${r.sleep || '—'}`
  ];
  if (r.progress) lines.push(`تقييم التقدم: ${arNum(r.progress)} من ٥`);
  if (r.notes) lines.push(`ملاحظات: ${r.notes}`);
  lines.push('', '— نظام إدارة الحضانة');
  return lines.join('\n');
}
// v130 · the PDF report carries the site look: themed background, toys, floating white cards
function reportPalette(c) {
  const bs = (document.body && document.body.classList) || { contains: () => false };
  const t = bs.contains('theme-girls') ? 'girls' : bs.contains('theme-boys') ? 'boys' : 'orig';
  if (t === 'girls') return { t, ink: '#2C2622', brand: '#D9502A', accent: '#FF8A5B', soft: '#FFF1E9',
    bg1: '#FDEEF1', bg2: '#FBDDE4', line: '#F6DCE2', muted: '#8A7A70', foot: '#B39C93' };
  if (t === 'boys') return { t, ink: '#17233A', brand: '#2F6FED', accent: '#1D4ED8', soft: '#E7F0FF',
    bg1: '#EDF3FC', bg2: '#DDE9FA', line: '#D7E4F7', muted: '#6B7C93', foot: '#9BAAC0' };
  return { t: 'orig', ink: '#14261b', brand: '#1e6b3a', accent: '#f5b81c', soft: '#f2f8ef',
    bg1: '#f2f8ef', bg2: '#fdf7e6', line: '#e3ecdf', muted: '#5f6f64', foot: '#8a988f' };
}
function reportToys(pal) {
  const o = 0.8;
  return `<div style="position:absolute;inset:0;z-index:0;pointer-events:none">
    <svg style="position:absolute;left:2px;top:6px;width:120px;height:120px;opacity:${o}" viewBox="0 0 120 120" fill="none">
      <rect x="10" y="58" width="44" height="44" rx="10" fill="${pal.soft}"/>
      <rect x="58" y="58" width="44" height="44" rx="10" fill="${pal.line}"/>
      <rect x="34" y="12" width="44" height="44" rx="10" fill="${pal.accent}" opacity=".5"/>
    </svg>
    <svg style="position:absolute;right:88px;top:4px;width:96px;height:96px;opacity:${o}" viewBox="0 0 100 100" fill="none">
      <circle cx="50" cy="50" r="40" fill="${pal.soft}"/>
      <path d="M12 44c26 12 50 12 76 0" stroke="${pal.accent}" stroke-width="7" fill="none" opacity=".55"/>
      <path d="M50 10c-8 26-8 54 0 80" stroke="${pal.line}" stroke-width="7" fill="none"/>
    </svg>
    <svg style="position:absolute;left:-26px;top:46%;width:118px;height:118px;opacity:${o}" viewBox="0 0 120 120" fill="none">
      <circle cx="34" cy="30" r="15" fill="${pal.line}"/><circle cx="86" cy="30" r="15" fill="${pal.line}"/>
      <circle cx="60" cy="46" r="26" fill="${pal.soft}"/>
      <ellipse cx="60" cy="90" rx="28" ry="24" fill="${pal.line}"/>
      <circle cx="51" cy="42" r="3.2" fill="${pal.muted}" opacity=".6"/><circle cx="69" cy="42" r="3.2" fill="${pal.muted}" opacity=".6"/>
    </svg>
    <svg style="position:absolute;left:8px;bottom:6px;width:124px;height:88px;opacity:${o}" viewBox="0 0 140 100" fill="none">
      <rect x="8" y="42" width="124" height="30" rx="15" fill="${pal.soft}"/>
      <path d="M40 42l12-18h36l12 18z" fill="${pal.line}"/>
      <circle cx="38" cy="74" r="11" fill="${pal.accent}" opacity=".45"/><circle cx="102" cy="74" r="11" fill="${pal.accent}" opacity=".45"/>
    </svg>
    <svg style="position:absolute;right:8px;bottom:2px;width:84px;height:84px;opacity:${o * 0.75}" viewBox="0 0 100 100" fill="none">
      <path d="M50 8l32 34-32 40-32-40z" fill="${pal.soft}"/>
      <path d="M50 8v74M18 42h64" stroke="${pal.accent}" stroke-width="4" opacity=".5"/>
    </svg>
  </div>`;
}
function reportGauge(vals, size, pal) {
  const s = size || 150, sw = Math.max(9, Math.round(s * 0.088)), r = s / 2 - sw / 2 - 2, cx = s / 2, cy = s / 2;
  const C = 2 * Math.PI * r;
  const v = Math.max(1, Math.min(5, Math.round((vals || [])[vals.length - 1] || 0)));
  return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="display:block">
    <circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="${pal.line}" stroke-width="${sw}"/>
    <circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="${pal.brand}" stroke-width="${sw}"
      stroke-dasharray="${(C * v / 5).toFixed(1)} ${C.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"/>
    <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" font-size="${Math.round(s * 0.30)}"
      font-weight="800" fill="${pal.brand}" font-family="Segoe UI,Tahoma,Arial,sans-serif">${arNum(v)}</text>
    <text x="${cx}" y="${(cy + s * 0.19).toFixed(1)}" text-anchor="middle" dominant-baseline="middle"
      font-size="${Math.round(s * 0.105)}" fill="${pal.muted}" font-family="Segoe UI,Tahoma,Arial,sans-serif">${L2('من ٥', 'out of 5')}</text>
  </svg>`;
}
function reportSpark(vals, w, h, pal) {
  w = w || 330; h = h || 80; const pad = 8, min = 1, max = 5;
  const step = vals.length > 1 ? (w - pad * 2) / (vals.length - 1) : 0;
  const pts = vals.map((v, i) => {
    const x = pad + i * step;
    const y = h - pad - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lastPt = (pts[pts.length - 1] || '0,0').split(',');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <polyline points="${pts.join(' ')}" fill="none" stroke="${pal.brand}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="3.6" fill="${pal.accent}"/>
  </svg>`;
}
function reportHtml(c, r, prog, palIn) {
  prog = prog || [];
  const pal = palIn || reportPalette(c);
  const en = isEN();
  const att = en ? ATT_EN : ATT_AR;
  const CARD = `background:#fff;border-radius:18px;padding:14px 16px;margin-bottom:12px;box-shadow:0 6px 18px rgba(76,52,38,.12)`;
  const row = (label, val, note) => `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid ${pal.line};color:${pal.muted};font-size:13.5px;width:165px">${label}</td>
      <td style="padding:8px 12px;border-bottom:1px solid ${pal.line};font-size:14.5px;font-weight:600;color:${pal.ink}">${esc(val || '—')}${
        note ? `<div style="font-size:12.5px;font-weight:400;color:${pal.muted};margin-top:3px">${esc(note)}</div>` : ''}</td></tr>`;
  return `<div style="position:relative;overflow:hidden;border-radius:20px;padding:24px 30px 26px;direction:${en ? 'ltr' : 'rtl'};color:${pal.ink};font-family:'Segoe UI',Tahoma,Arial,sans-serif;background:linear-gradient(180deg,${pal.bg1} 0%,${pal.bg2} 100%)">
    ${reportToys(pal)}
    <div style="position:relative;z-index:1">
      <div style="display:flex;align-items:center;gap:14px;padding:2px 4px 16px">
        <img src="logo.jpg" style="width:74px;height:74px;object-fit:contain;background:#fff;border-radius:16px;padding:5px;box-shadow:0 4px 12px rgba(76,52,38,.10)">
        <div>
          <div style="font-size:22px;font-weight:800;color:${pal.brand}">Wonder Bloom Nursery</div>
          <div style="font-size:13px;color:${pal.muted};margin-top:2px">${en ? 'Daily status report' : 'تقرير الحالة اليومية'}</div>
        </div>
      </div>
      <div style="${CARD}">
        <div style="font-size:19px;font-weight:800;color:${pal.ink}">${esc(c.full_name)}</div>
        <div style="font-size:13.5px;color:${pal.muted};margin-top:5px">${en ? 'Child code' : 'كود الطفل'}: <b style="color:${pal.ink}">${esc(c.child_code || '—')}</b> · ${en ? 'Date' : 'التاريخ'}: <b style="color:${pal.ink}">${fmt(r.record_date)}</b></div>
      </div>
      <div style="${CARD}padding:6px 4px 2px">
        <table style="width:100%;border-collapse:collapse">
          ${row(en ? 'Attendance' : 'الحضور', att[r.attendance])}
          ${row(en ? 'Academic status' : 'الحالة الدراسية', r.academic_status, r.note_academic)}
          ${row(en ? 'Health status' : 'الحالة الصحية', r.health_status, r.note_health)}
          ${row(en ? 'Food' : 'الطعام', r.food, r.note_food)}
          ${row(en ? 'Sleep' : 'النوم', r.sleep, r.note_sleep)}
          ${row(en ? 'Progress rating' : 'تقييم التقدم', r.progress ? (en ? r.progress + ' / 5' : arNum(r.progress) + ' من ' + arNum(5)) : '—')}
          ${row(en ? 'Notes' : 'ملاحظات', r.notes)}
          ${row(en ? 'Created by' : 'سجّله', r.author_name || ((window.__staffNames || {})[r.created_by] || '—'))}
          ${r.editor_name && r.edited_at ? row(en ? 'Last edited by' : 'آخر تعديل بواسطة', r.editor_name + ' · ' + fmtDT(r.edited_at)) : ''}
        </table>
      </div>
      <div style="${CARD}margin-bottom:4px">
        <div style="font-size:15px;font-weight:800;color:${pal.brand};margin-bottom:8px">${en ? 'Progress trend' : 'تطور التقدم'}</div>
        ${(prog.filter(x => Number(x) > 0)).length ? `<div style="display:flex;align-items:center;gap:16px">
          <div style="flex:0 0 auto">${reportGauge(prog, 132, pal)}</div>
          <div style="flex:1;min-width:0">
            ${reportSpark(prog, 300, 74, pal)}
            <div style="font-size:12.5px;color:${pal.muted};margin-top:4px">${en ? 'Ratings' : 'عدد التقييمات'}: <b style="color:${pal.ink}">${en ? prog.filter(x => Number(x) > 0).length : arNum(prog.filter(x => Number(x) > 0).length)}</b> · ${en ? 'Latest' : 'آخر تقييم'}: <b style="color:${pal.ink}">${en ? prog.filter(x => Number(x) > 0).slice(-1)[0] + '/5' : arNum(prog.filter(x => Number(x) > 0).slice(-1)[0]) + '/' + arNum(5)}</b> · ${en ? 'First' : 'أول تقييم'}: <b style="color:${pal.ink}">${en ? prog.filter(x => Number(x) > 0)[0] + '/5' : arNum(prog.filter(x => Number(x) > 0)[0]) + '/' + arNum(5)}</b></div>
          </div>
        </div>`
        : `<div style="font-size:13px;color:${pal.muted}">${en ? 'No progress ratings yet' : 'لا يوجد تقييم تقدم بعد'}</div>`}
      </div>
      <div style="font-size:12px;color:${pal.foot};text-align:center;padding-top:6px">Wonder Bloom Nursery · ${en ? 'Nursery management system' : 'نظام إدارة الحضانة'}</div>
    </div>
  </div>`;
}
function loadScriptOnce(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => res(true); s.onerror = () => rej(new Error('failed to load ' + src));
    document.head.appendChild(s);
  });
}
async function ensurePdfLibs() {
  if (!window.html2canvas) await loadScriptOnce('html2canvas.min.js');
  if (!window.jspdf) await loadScriptOnce('jspdf.umd.min.js');
}
async function buildReportPdf(c, r, save = true) {
  await ensurePdfLibs();
  let prog = [];
  try {
    const { data: pr } = await sb.from('daily_records').select('progress,record_date')
      .eq('child_id', c.id).not('progress', 'is', null).order('record_date', { ascending: true }).limit(60);
    prog = (pr || []).map(x => x.progress);
  } catch (e) { prog = []; }
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-9999px;top:0;width:780px;background:transparent;box-sizing:border-box';
  holder.innerHTML = reportHtml(c, r, prog);
  document.body.appendChild(holder);
  try {
    const canvas = await html2canvas(holder, { scale: 2, backgroundColor: null, useCORS: true });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const fit = Math.min(pw / canvas.width, ph / canvas.height);
    const iw = canvas.width * fit, ih = canvas.height * fit;
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (pw - iw) / 2, (ph - ih) / 2, iw, ih);
    const fname = `${(c.full_name || 'child').trim()} - ${(c.child_code || '').trim()}.pdf`;
    if (save) pdf.save(fname);
    const blob = pdf.output('blob');
    return { bytes: blob.size, name: fname };
  } finally { holder.remove(); }
}
window.__pdfTest = async (childId, recId) => {
  const kids = await loadChildren();
  const c = kids.find(k => k.id === childId);
  const { data: r } = await sb.from('daily_records').select('*').eq('id', recId).single();
  return await buildReportPdf(c, r, false);
};

function openWa(phone, text) {
  clearBusyAll();
  const n = waNumber(phone);
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank');
}
function chooseRecipient(opts, text) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(24,28,45,.45);display:flex;align-items:center;justify-content:center;z-index:90;padding:16px';
  ov.innerHTML = `<div class="card" style="max-width:420px;width:100%;margin:0">
      <h3>${L2('إرسال التقرير على واتساب', 'Send the report on WhatsApp')}</h3>
      <p class="hint">${L2('اختر الرقم اللي هيتبعت عليه:', 'Choose the number to send it to:')}</p>
      <div class="row" style="flex-direction:column;align-items:stretch;gap:8px">
        ${opts.map((o, i) => `<button data-pick="${i}">${esc(o.label)}</button>`).join('')}
        <button class="ghost" data-cancel="1">${L2('إلغاء', 'Cancel')}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  clearBusyAll();
  ov.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    openWa(opts[Number(b.dataset.pick)].phone, text);
    ov.remove();
    clearBusyAll();
    if (window.__pendingPdf) { const p = window.__pendingPdf; window.__pendingPdf = null; buildReportPdf(p.c, p.r).catch(e => toast('تعذر إنشاء PDF: ' + err(e))); }
  });
  ov.querySelector('[data-cancel]').onclick = () => { ov.remove(); clearBusyAll(); };
}
async function sendWhatsApp(childId, recId) {
  const kids = await loadChildren();
  const c = kids.find(k => k.id === childId);
  if (!c) return;
  const { data: r } = await sb.from('daily_records').select('*').eq('id', recId).single();
  if (!r) { toast('السجل غير موجود'); return; }
  const { data: parents } = await sb.from('profiles').select('id,full_name,phone').eq('role', 'parent');
  const g1 = (parents || []).find(p => p.id === c.guardian1_id);
  const g2 = (parents || []).find(p => p.id === c.guardian2_id);
  const opts = [];
  const seen = new Set();
  const push = (role, phone, name) => {
    const ph = normPhone(phone || '');
    if (!ph || seen.has(ph)) return;
    seen.add(ph);
    opts.push({ label: `${role}${name ? ' — ' + name : ''} (${ph})`, phone: ph });
  };
  push('الأب', c.guardian1_phone, c.guardian1_name || (g1 && g1.full_name));
  push('الأم', c.guardian2_phone, c.guardian2_name || (g2 && g2.full_name));
  if (!opts.length) {
    if (g1 && g1.phone) push('الأب', g1.phone, g1.full_name);
    if (g2 && g2.phone) push('الأم', g2.phone, g2.full_name);
  }
  if (!opts.length) { toast('مفيش رقم تليفون محفوظ لولي الأمر على الملف'); return; }
  const text = buildReport(c, r);
  window.__pendingPdf = { c, r };
  if (opts.length === 1) {
    openWa(opts[0].phone, text);
    window.__pendingPdf = null;
    buildReportPdf(c, r).catch(e => toast('تعذر إنشاء PDF: ' + err(e)));
    return;
  }
  chooseRecipient(opts, text);
}

// ---------- records ----------
async function viewRecords(forcedChild, fromEmployee) {
  clearBusyAll();
  paintSkeleton();
  const kids = await loadChildren();
  await loadOptions(true);
  const sel = forcedChild || S.recChild || (kids[0] && kids[0].id) || '';
  const kidNow = kids.find(k => k.id === sel) || {};
  const { data: recs } = sel
    ? await sb.from('daily_records').select('*').eq('child_id', sel).order('record_date', { ascending: false }).limit(30)
    : { data: [] };
  const todays = (recs || []).find(r => r.record_date === today());
  const cur = todays || (recs || [])[0] || {};
  const names = await staffNameMap();
  document.getElementById('view').innerHTML = `
    <div class="card">
      ${fromEmployee ? `<div class="row" style="justify-content:space-between;margin-bottom:10px">
        <button class="small ghost" id="backKids">رجوع للأطفال</button>
        <h2 style="margin:0">${esc(kidNow.full_name || '')} <span class="badge id">${esc(kidNow.child_code || '')}</span></h2>
      </div>` : `<h2>${L2('السجل اليومي','Daily record')}</h2>`}
      <div class="grid">
        ${fromEmployee ? '' : `<div><label>الطفل</label><select id="recChild">${kids.map(k => `<option value="${k.id}" ${k.id === sel ? 'selected' : ''}>${esc(k.full_name)}</option>`).join('')}</select></div>`}
        <div><label>التاريخ</label><input type="text" value="${fmt(today())}" disabled style="background:var(--bg1);color:var(--ink)"></div>
      </div>
      <form id="recForm" novalidate style="margin-top:10px">
        <div class="grid">
          <div><label>الحضور</label><select id="rAtt" required>
            <option value="" selected>— اختر —</option>
            <option value="present">حاضر</option><option value="absent">غائب</option>
            <option value="late">متأخر</option><option value="excused">بإذن</option></select></div>
          <div><label>الحالة الدراسية</label>${optSelect('academic', 'rAca', cur.academic_status)}<input class="fnote" id="rAcaNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(cur.note_academic || '')}"></div>
          <div><label>الحالة الصحية</label>${optSelect('health', 'rHea', cur.health_status)}<input class="fnote" id="rHeaNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(cur.note_health || '')}"></div>
          <div><label>الطعام</label>${optSelect('food', 'rFoo', cur.food)}<input class="fnote" id="rFooNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(cur.note_food || '')}"></div>
          <div><label>النوم</label>${optSelect('sleep', 'rSle', cur.sleep)}<input class="fnote" id="rSleNote" maxlength="60" placeholder="${L2('ملاحظة قصيرة (اختياري)', 'Short note (optional)')}" value="${esc(cur.note_sleep || '')}"></div>
          <div><label>تقييم التقدم (١ ضعيف - ٥ ممتاز)</label><select id="rProg" required>
            <option value="" selected>— اختر —</option>
            ${[1,2,3,4,5].map(n => `<option value="${n}">${n}</option>`).join('')}
          </select></div>
        </div>
        ${todays ? '<p class="hint">فيه سجل محفوظ للنهارده — الحفظ هيستبدله.</p>' : ''}
        <label>ملاحظات (اختياري)</label><textarea id="rNote" maxlength="500">${esc(cur.notes || '')}</textarea>
        <p class="hint notecap" id="rNoteCount"></p>
        <div class="row" style="margin-top:12px"><button type="submit">حفظ سجل اليوم</button></div>
        <p class="err" id="rErr"></p>
      </form>
    </div>
    <div class="card"><h3>آخر السجلات — ${esc(kidNow.full_name || '')} <span class="badge id">${esc(kidNow.child_code || '—')}</span></h3>
      <div class="record" style="border-top:none"><strong>${fmt(today())}</strong> — ${todays ? (ATT_AR[todays.attendance] || '—') : 'لسه متملوش (مفيش متابعة النهارده)'}
        <span class="badge id">${esc(kidNow.full_name || '')} · ${esc(kidNow.child_code || '')}</span></div>
      ${(recs || []).map(r => `<div class="record">
        <div class="row" style="justify-content:space-between">
          <div><span class="badge id">${esc(kidNow.full_name || '')} · ${esc(kidNow.child_code || '')}</span>
            <strong>${fmt(r.record_date)}</strong> — ${ATT_AR[r.attendance] || '—'}
            ${r.progress ? `<span class="badge">تقدم ${r.progress}/5</span>` : ''}
            ${recBy(r, names)}</div>
          <div class="row" style="gap:6px">
            <button class="small ghost" data-pdf="${r.id}" data-child="${sel}">PDF</button>
            <button class="small ghost" data-wa="${r.id}" data-child="${sel}">واتساب</button>
          </div>
        </div>
        <div class="meta">دراسي: ${esc(r.academic_status || '—')} · صحي: ${esc(r.health_status || '—')} · أكل: ${esc(r.food || '—')} · نوم: ${esc(r.sleep || '—')}</div>
      </div>`).join('') || '<p class="hint">لا سجلات بعد.</p>'}
    </div>`;
  const backEl = document.getElementById('backKids');
  if (backEl) backEl.onclick = () => { S.empChild = null; renderApp(); };
  const selEl = document.getElementById('recChild');
  if (selEl) selEl.onchange = () => { S.recChild = selEl.value; viewRecords(); };
  wireNoteCap('rNote', 'rNoteCount');
  document.getElementById('recForm').onsubmit = async ev => {
    ev.preventDefault();
    if (!sel) { document.getElementById('rErr').textContent = 'أضف طفلاً أولاً'; return; }
    clearFieldErrors();
    const need = [['rAtt', 'الحضور'], ['rAca', 'الحالة الدراسية'], ['rHea', 'الحالة الصحية'], ['rFoo', 'الطعام'], ['rSle', 'النوم'], ['rProg', 'تقييم التقدم']];
    const miss = need.find(([id]) => !(((document.getElementById(id) || {}).value) || ''));
    if (miss) {
      const m = 'لازم تختار ' + miss[1];
      document.getElementById('rErr').textContent = m + ' قبل الحفظ';
      markFieldError(miss[0], m);
      return;
    }
    const noteEl = document.getElementById('rNote');
    if (noteEl && noteEl.value.trim().length > 500) {
      document.getElementById('rErr').textContent = 'الملاحظات أطول من ٥٠٠ حرف — قصّرها الأول قبل الحفظ';
      markFieldError('rNote', 'الملاحظات أطول من ٥٠٠ حرف');
      setTimeout(clearBusyAll, 0);
      return;
    }
    const row = {
      child_id: sel,
      record_date: today(),
      attendance: document.getElementById('rAtt').value,
      academic_status: document.getElementById('rAca').value.trim() || null,
      health_status: document.getElementById('rHea').value.trim() || null,
      food: document.getElementById('rFoo').value.trim() || null,
      sleep: document.getElementById('rSle').value.trim() || null,
      progress: Number(document.getElementById('rProg').value || 3),
      note_academic: (document.getElementById('rAcaNote').value || '').trim() || null,
      note_health: (document.getElementById('rHeaNote').value || '').trim() || null,
      note_food: (document.getElementById('rFooNote').value || '').trim() || null,
      note_sleep: (document.getElementById('rSleNote').value || '').trim() || null,
      notes: document.getElementById('rNote').value.trim() || null,
      created_by: S.profile.id,
      author_name: S.profile.full_name || null
    };
    const { error } = await sb.from('daily_records').upsert(row, { onConflict: 'child_id,record_date' });
    if (error) { document.getElementById('rErr').textContent = err(error); return; }
    toast('تم حفظ السجل'); viewRecords(fromEmployee ? sel : undefined, fromEmployee);
  };
  document.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => sendWhatsApp(b.dataset.child, b.dataset.wa));
  document.querySelectorAll('[data-pdf]').forEach(b => b.onclick = async () => {
    const kids = await loadChildren();
    const c = kids.find(k => k.id === b.dataset.child);
    const { data: r } = await sb.from('daily_records').select('*').eq('id', b.dataset.pdf).single();
    try { const out = await buildReportPdf(c, r); toast('تم تحميل ' + out.name); }
    catch (e) { toast('تعذر إنشاء PDF: ' + err(e)); }
  });
}

// ---------- الحضور: شاشة لوحدها، بحث وضغطة واحدة ----------
async function viewAttendance() {
  clearBusyAll();
  const [kids, trRes] = await Promise.all([
    loadChildren(),
    cached('todayRecs', () => sb.from('daily_records').select('child_id,attendance,attendance_locked_at').eq('record_date', today()))
  ]);
  const map = {}, lockMap = {};
  (((trRes || {}).data) || []).forEach(r => { map[r.child_id] = r.attendance; lockMap[r.child_id] = r.attendance_locked_at || null; });
  S.todayRecs = S.todayRecs || {};
  Object.keys(map).forEach(id => { S.todayRecs[id] = Object.assign({}, S.todayRecs[id] || {}, { attendance: map[id], attendance_locked_at: lockMap[id] || null }); });
  const q = String(S.attQ || '').trim().toLowerCase();
  const all = kids || [];
  const shown = !q ? all : all.filter(k => [k.full_name, k.child_code, k.classroom]
    .map(x => String(x || '').toLowerCase()).some(x => x.includes(q)));
  const present = all.filter(k => map[k.id] === 'present' || map[k.id] === 'late').length;
  const absent = all.filter(k => map[k.id] === 'absent' || map[k.id] === 'excused').length;
  const unmarked = all.length - present - absent;
  const rows = shown.map(k => {
    const state = (map[k.id] === 'present' || map[k.id] === 'late') ? 'present' : 'absent';
    return `<div class="attrow2${state === 'present' ? ' done' : ''}" data-row="${k.id}">
      <div class="attwho">
        <b>${esc(k.full_name)}</b>
        <span class="meta">${esc(k.child_code || '—')} · ${esc(k.classroom || '—')}</span>
      </div>
      ${attBarHtml(k.id)}
    </div>`;
  }).join('') || `<div class="card">${L2('مفيش أطفال مطابقين للبحث.', 'No children match the search.')}</div>`;
  document.getElementById('view').innerHTML = `
    <div class="card">
      <h2>${L2('حضور النهاردة', "Today's attendance")} <span class="meta">${fmt(today())}</span></h2>
      <div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <span class="badge ok">${L2('حاضر', 'Present')}: ${arNum(present)}</span>
        <span class="badge bad">${L2('غائب', 'Absent')}: ${arNum(absent)}</span>
        <span class="badge">${L2('لسه متسجلش', 'Not marked')}: ${arNum(unmarked)}</span>
      </div>
      <div class="searchbar"><input id="attSearch" placeholder="${L2('ابحث بالاسم أو الكود أو الفصل', 'Search by name, code or class')}" value="${esc(S.attQ || '')}"></div>
      <p class="hint">${L2('الطفل اللي لسه محدش سجله بيظهر «لسه متسجلش»، و«غائب» بتظهر بس لما حد يسجله غائب. الموظفة بتسجل حاضر مرة واحدة وبعد التأكيد بيتقفل ومش بتقدر تغيّره — صاحب الحضانة بس اللي يقدر يرجّعه.', 'A child nobody has marked reads “Not marked”; “Absent” appears only when someone records an absence. Staff mark present once; after confirming it locks and they cannot change it — only the owner can revert it.')}</p>
    </div>
    <div class="card attlist">${rows}</div>`;
  wireChildActions();
  const inp = document.getElementById('attSearch');
  if (inp) inp.oninput = () => { S.attQ = inp.value; const pos = inp.selectionStart; viewAttendance().then(() => { const el = document.getElementById('attSearch'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }); };
}

// ---------- الخيارات (صاحب الحضانة فقط) ----------
async function viewOptions() {
  if (!S.profile || S.profile.role !== 'owner') {
    toast(L2('الشاشة دي لصاحب الحضانة بس', 'This screen is for the owner only'));
    S.page = null;
    S.tab = (S.profile && S.profile.role === 'employee') ? 'attendance' : 'mychild';
    return renderApp();
  }

  clearBusyAll();
  let usage = {};
  const [, usageRes] = await Promise.all([
    loadOptions(true),
    sb.rpc('status_option_usage').then(r => r, () => ({ data: [] }))
  ]);
  try {
    ((usageRes && usageRes.data) || []).forEach(r => { usage[r.field + '|' + r.label] = Number(r.used || 0); });
  } catch (e) {}
  const usedOf = (f, label) => usage[f + '|' + label] || 0;
  const fields = ['academic', 'health', 'food', 'sleep'];
  document.getElementById('view').innerHTML = `
    <div class="card">
      <h2>${L2('حالات السجل اليومي', 'Daily record cases')}</h2>
      <p class="hint">${L2('دي الخيارات اللي الموظف بيختار منها في سجل اليوم. تقدر تضيف حالة بكلامك، تعدّل اسم أي حالة، ترتّبهم، أو توقف حالة من غير ما تتأثر السجلات القديمة.',
        'These are the choices staff pick from in the daily record. Add a case in your own words, rename any case, reorder them, or disable one without touching existing records.')}</p>
    </div>
    ${fields.map(f => {
      const list = S.options.filter(o => o.field === f).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      const known = new Set(list.map(o => o.label));
      const orphans = Object.keys(usage).map(k => k.split('|')).filter(p => p[0] === f).map(p => p.slice(1).join('|')).filter(l => l && !known.has(l));
      const rows = list.map((o, i) => {
        const n = usedOf(f, o.label);
        return `<div class="optrow${o.active === false ? ' off' : ''}" data-opt="${o.id}">
          <button class="small ghost optmv" data-up="${o.id}" ${i === 0 ? 'disabled' : ''} title="${L2('فوق', 'Move up')}">▲</button>
          <button class="small ghost optmv" data-down="${o.id}" ${i === list.length - 1 ? 'disabled' : ''} title="${L2('تحت', 'Move down')}">▼</button>
          <input class="optlabel" data-label="${o.id}" value="${esc(o.label)}" maxlength="40">
          <input class="optlabel opten" data-labelen="${o.id}" value="${esc(o.label_en || '')}" placeholder="${L2('الاسم بالإنجليزي (اختياري)', 'English name (optional)')}" maxlength="40">
          <button class="small" data-save="${o.id}">${L2('حفظ', 'Save')}</button>
          <button class="small ghost" data-toggle="${o.id}">${o.active === false ? L2('تشغيل', 'Enable') : L2('إيقاف', 'Disable')}</button>
          <button class="small ghost optdel" data-del-opt="${o.id}" ${n ? 'disabled' : ''} title="${n ? L2('مستخدمة في سجلات — أوقفها بدل ما تحذفها', 'Used in records — disable it instead of deleting') : L2('حذف', 'Delete')}">✕</button>
          <span class="opthint">${n ? L2('مستخدمة في ' + n + ' سجل', 'Used in ' + n + ' records') : L2('مش مستخدمة', 'Not used yet')}${o.active === false ? ' · ' + L2('موقوفة', 'disabled') : ''}</span>
        </div>`;
      }).join('') || `<p class="hint">${L2('لا خيارات بعد', 'No options yet')}</p>`;
      return `<div class="card">
        <h3>${L2(FIELD_AR[f], FIELD_EN[f])}</h3>
        ${rows}
        ${orphans.length ? `<div class="orphanbox"><div class="hint">${L2('حالات موجودة في سجلات قديمة بس مش في القائمة:', 'Cases that appear in old records but are not in the list:')}</div>
          <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">${orphans.map(l => `<span class="badge">${esc(l)} <button class="small ghost" data-adopt="${f}" data-labeltxt="${esc(l)}">${L2('ضيفها للقائمة', 'Add to list')}</button></span>`).join('')}</div></div>` : ''}
        <form data-add-opt="${f}" class="row" novalidate style="gap:8px;margin-top:12px">
          <input name="label" placeholder="${L2('حالة جديدة بكلامك', 'New case in your own words')}" required maxlength="40" style="flex:1;min-width:180px">
          <input name="label_en" placeholder="${L2('الاسم بالإنجليزي (اختياري)', 'English name (optional)')}" maxlength="40" style="flex:1;min-width:160px">
          <button type="submit" class="small">${L2('إضافة', 'Add')}</button>
        </form>
      </div>`;
    }).join('')}`;

  const byId = id => S.options.find(o => o.id === id);
  const refresh = async msg => { if (msg) toast(msg); await loadOptions(true); viewOptions(); };
  const run = async p => { const { error } = await p; if (error) { toast(friendlyDbError(error)); return false; } return true; };

  document.querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const id = b.dataset.save, o = byId(id); if (!o) return;
    const inp = document.querySelector('[data-label="' + id + '"]');
    const inpEn = document.querySelector('[data-labelen="' + id + '"]');
    const label = (inp.value || '').trim();
    const labelEn = ((inpEn && inpEn.value) || '').trim();
    if (!label) return toast(L2('اكتب اسم الحالة', 'Type the case name'));
    if (label.length > OPT_LABEL_MAX) return toast(L2('اسم الحالة أطول من ٤٠ حرف — قصّره', 'The case name is longer than 40 characters — shorten it'));
    if (label === o.label && labelEn === (o.label_en || '')) return toast(L2('مفيش تغيير', 'No change'));
    if (label !== o.label && S.options.some(x => x.field === o.field && x.label === label && x.id !== id)) return toast(L2('الاسم ده موجود بالفعل في نفس القائمة', 'That name is already in this list'));
    if (await run(sb.from('status_options').update({ label, label_en: labelEn || null }).eq('id', id)))
      refresh(L2('اتعدّل الاسم — السجلات القديمة فضلت بنصها', 'Renamed — old records keep their text'));
  });

  document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
    const o = byId(b.dataset.toggle); if (!o) return;
    const on = o.active === false;
    if (await run(sb.from('status_options').update({ active: on }).eq('id', o.id)))
      refresh(on ? L2('اشتغلت تاني — هتظهر للموظفين', 'Enabled again — staff will see it')
                 : L2('اتوقفت — مش هتظهر للموظفين، والسجلات القديمة زي ما هي', 'Disabled — hidden from staff, old records unchanged'));
  });

  document.querySelectorAll('[data-up],[data-down]').forEach(b => b.onclick = async () => {
    const id = b.dataset.up || b.dataset.down;
    const dir = b.dataset.up ? -1 : 1;
    const o = byId(id); if (!o) return;
    const list = S.options.filter(x => x.field === o.field).slice().sort((a, c) => (a.sort_order || 0) - (c.sort_order || 0));
    const i = list.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const a = list[i], c = list[j];
    const sa = a.sort_order || 0, sc = c.sort_order || 0;
    const oa = sa === sc ? j + 1 : sc, oc = sa === sc ? i + 1 : sa;
    if (!await run(sb.from('status_options').update({ sort_order: oa }).eq('id', a.id))) return;
    if (!await run(sb.from('status_options').update({ sort_order: oc }).eq('id', c.id))) return;
    refresh();
  });

  document.querySelectorAll('[data-del-opt]').forEach(b => b.onclick = async () => {
    if (b.disabled) return;
    if (!confirm(L2('تحذف الحالة دي نهائي؟', 'Delete this case for good?'))) return;
    if (await run(sb.from('status_options').delete().eq('id', b.dataset.delOpt))) refresh(L2('اتحذفت', 'Deleted'));
  });

  document.querySelectorAll('[data-add-opt]').forEach(fm => fm.onsubmit = async ev => {
    ev.preventDefault();
    // v217 · a second tap while the first insert is still in flight used to fire a duplicate insert
    if (fm.dataset.busy) return;
    const field = fm.dataset.addOpt;
    const label = fm.querySelector('input[name=label]').value.trim();
    if (!label) return toast(L2('اكتب اسم الحالة الأول', 'Type the case name first'));
    if (label.length > OPT_LABEL_MAX) return toast(L2('اسم الحالة أطول من ٤٠ حرف — قصّره', 'The case name is longer than 40 characters — shorten it'));
    if (S.options.some(o => o.field === field && o.label === label)) return toast(L2('الحالة دي موجودة بالفعل', 'That case already exists'));
    const enEl = fm.querySelector('input[name=label_en]');
    const labelEn = ((enEl && enEl.value) || '').trim();
    const maxSort = Math.max(0, ...S.options.filter(o => o.field === field).map(o => o.sort_order || 0));
    const addBtn = fm.querySelector('button[type=submit]');
    fm.dataset.busy = '1';
    if (addBtn) { addBtn.disabled = true; setBusy(addBtn, true); }
    try {
      if (await run(sb.from('status_options').insert({ field, label, label_en: labelEn || null, sort_order: maxSort + 1, active: true })))
        refresh(L2('اتضافت — هتظهر للموظفين في سجل اليوم', 'Added — staff will see it in the daily record'));
    } finally {
      delete fm.dataset.busy;
      if (addBtn) setBusy(addBtn, false);
    }
  });

  document.querySelectorAll('[data-adopt]').forEach(b => b.onclick = async () => {
    if (b.dataset.busy) return;
    const field = b.dataset.adopt, label = b.dataset.labeltxt;
    if (label && label.length > OPT_LABEL_MAX) return toast(L2('اسم الحالة أطول من ٤٠ حرف — قصّره', 'The case name is longer than 40 characters — shorten it'));
    const maxSort = Math.max(0, ...S.options.filter(o => o.field === field).map(o => o.sort_order || 0));
    b.dataset.busy = '1'; b.disabled = true;
    try {
      if (await run(sb.from('status_options').insert({ field, label, sort_order: maxSort + 1, active: true })))
        refresh(L2('اتضافت للقائمة', 'Added to the list'));
    } finally { delete b.dataset.busy; b.disabled = false; }
  });
}

// ---------- unpaid ----------
function daysLate(due) {
  if (!due) return 0;
  const d1 = new Date(due + 'T00:00:00'), d2 = new Date(today() + 'T00:00:00');
  return Math.max(0, Math.round((d2 - d1) / 86400000));
}
function waRenewalText(c) {
  const g = c.guardian1_name || (isEN() ? 'Parent' : 'ولي الأمر');
  if (isEN()) {
    return 'Hello ' + g + ',\nThis is a reminder that the monthly renewal for ' + c.full_name + ' is due soon.\nAmount: ' + arNum(Number(c.monthly_fee || 0)) + ' EGP\nLast day to pay: ' + fmt(c.payment_due_date) + '\nIf you have already paid, please ignore this message.\nWonder Bloom Nursery';
  }
  return 'أهلاً ' + g + '،\nبنفكرك إن معاد تجديد المصاريف الشهرية لـ ' + c.full_name + ' قرب.\nالمبلغ: ' + arNum(Number(c.monthly_fee || 0)) + ' ج.م\nآخر موعد للسداد: ' + fmt(c.payment_due_date) + '\nلو الدفع تم خلاص، تجاهل الرسالة.\nWonder Bloom Nursery';
}
function armMarkSent(childId) {
  const done = async () => {
    document.removeEventListener('visibilitychange', onBack);
    window.removeEventListener('focus', onBack);
    const { error } = await sb.from('children').update({ reminder_sent_at: new Date().toISOString() }).eq('id', childId);
    if (error) { toast(friendlyDbError(error)); return; }
    toast('اتسجل إن الرسالة اتبعتت');
    if (S.tab === 'unpaid') viewUnpaid(); else if (S.tab === 'home') viewHome();
  };
  const onBack = () => { if (document.visibilityState === 'visible') done(); };
  document.addEventListener('visibilitychange', onBack);
  window.addEventListener('focus', onBack);
  setTimeout(() => { document.removeEventListener('visibilitychange', onBack); window.removeEventListener('focus', onBack); }, 15 * 60 * 1000);
}
async function viewUnpaid() {
  if (!S.profile || S.profile.role !== 'owner') {
    toast(L2('الشاشة دي لصاحب الحضانة بس', 'This screen is for the owner only'));
    S.page = null;
    S.tab = (S.profile && S.profile.role === 'employee') ? 'attendance' : 'mychild';
    return renderApp();
  }

  clearBusyAll();
  const kids = await loadChildren();
  const un = kids.filter(c => c.payment_status !== 'paid');
  const total = un.reduce((s, c) => s + Number(c.monthly_fee || 0), 0);
  document.getElementById('view').innerHTML = `
    <div class="card">
      <h2>${L2('اللي مدفعوش','Unpaid')} (${arNum(un.length)})</h2>
      <p class="hint" style="margin:6px 0 0">${L2('إجمالي المتأخرات', 'Total outstanding')}: ${arNum(total)} ${L2('ج.م', 'EGP')} · ${L2('اضغط على الكارت تشوف باقي بيانات الطفل.', 'Tap a card to see the rest of the child record.')}</p>
      ${un.length ? `<div class="row" style="margin-top:10px"><button type="button" id="waAll">${L2('رسالة للكل', 'Message everyone')}</button></div>
      <p class="hint" style="margin:8px 0 0">${L2('ضغطة واحدة تنسخ الرسالة وتفتح واتساب مرة واحدة — مش رسالة لكل أسرة على حدة.', 'One press copies the message and opens WhatsApp once, not one message per family.')}</p>` : ''}
    </div>
    <div class="grid" id="unpaidGrid">
      ${un.map(c => {
        const late = daysLate(c.payment_due_date);
        const pg = primaryGuardian(c);
        return `<div class="card kidcard" data-open="${c.id}" style="cursor:pointer">
        <div class="kidtop">
          ${avatarHtml(c)}
          <div class="kidid">
            <h3 class="kidname">${esc(c.full_name)}</h3>
            <div class="kidline">${esc(c.classroom || '—')} · ${esc(c.child_code || '—')}${c.gender ? ' · ' + (c.gender === 'female' ? L2('أنثى', 'Female') : L2('ذكر', 'Male')) : ''}</div>
          </div>
        </div>
        <div class="kidchips">${c.national_id && String(c.national_id).trim() ? '' : `<span class="badge warn">${L2('الرقم القومي ناقص', 'National ID missing')}</span>`}<span class="badge bad">${L2('غير مدفوع','Unpaid')}</span>${late ? `<span class="badge warn">${isEN() ? arNum(late) + ' days late' : 'متأخر ' + arNum(late) + ' يوم'}</span>` : ''}</div>
        <div class="remline ${c.reminder_sent_at ? 'sent' : ''}">${c.reminder_sent_at ? L2('اتبعتله رسالة','Reminder sent') + ' · ' + fmt(String(c.reminder_sent_at).slice(0, 10)) : L2('لسه متراسلتش','No reminder yet')}</div>
        <div class="kidgrid">
          <div><span>${L2('ولي الأمر','Guardian')}</span><b>${esc(pg.name || '—')}</b></div>
          <div><span>${L2('التليفون','Phone')}</span><b dir="ltr">${esc(pg.phone || '—')}</b></div>
          <div><span>${L2('المبلغ','Amount')}</span><b>${arNum(Number(c.monthly_fee || 0))} ج.م</b></div>
          <div><span>${L2('آخر موعد للسداد','Due date')}</span><b>${fmt(c.payment_due_date)}</b></div>
        </div>
        <div class="kidacts">
          <button class="small" data-renewwa="${c.id}">${L2('واتساب','WhatsApp')}</button>
          <button class="small ghost" data-open="${c.id}">${L2('فتح الملف','Open file')}</button>
        </div>
      </div>`;
      }).join('') || '<div class="card">' + L2('كل الأطفال مدفوعين.', 'All children are paid.') + '</div>'}
    </div>`;
  wireChildActions();
  document.querySelectorAll('#unpaidGrid button[data-open]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    S.tab = 'children'; S.page = null; S.openChild = b.dataset.open; S.recOpenChild = null; renderApp();
  });
  const waAll = document.getElementById('waAll'); if (waAll) waAll.onclick = () => openBulkWa(un);
  document.querySelectorAll('[data-renewwa]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    const c = un.find(x => x.id === b.dataset.renewwa);
    if (!c) return;
    const pg = primaryGuardian(c);
    if (!pg.phone) { toast(L2('مفيش تليفون محفوظ لولي الأمر على الملف', 'No guardian phone saved on this file')); return; }
    openWa(waNumber(pg.phone), waRenewalText(c));
    armMarkSent(c.id);
  });
}

// ---------- revenue ----------
async function staffNameMap() {
  if (!S.staffNames) {
    const { data } = await sb.rpc('staff_names');
    S.staffNames = {};
    (data || []).forEach(r => { S.staffNames[r.id] = r.full_name; });
    window.__staffNames = S.staffNames;
  }
  return S.staffNames;
}
const isoLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const lastOfMonth = () => {
  const d = new Date();
  return isoLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
};
const fmtDT = v => {
  if (!v) return '—';
  const d = new Date(v);
  const loc = (window.WB && window.WB.lang() === 'en') ? 'en-GB' : 'ar-EG';
  return d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' +
    d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
};
function daysBetween(from, to) {
  const out = [];
  const a = new Date(from + 'T00:00:00'), b = new Date(to + 'T00:00:00');
  for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) out.push(isoLocal(d));
  return out;
}
function firstOfMonth() {
  const d = new Date();
  return isoLocal(new Date(d.getFullYear(), d.getMonth(), 1));
}
async function viewRevenue() {
  if (!S.profile || S.profile.role !== 'owner') {
    toast(L2('الشاشة دي لصاحب الحضانة بس', 'This screen is for the owner only'));
    S.page = null;
    S.tab = (S.profile && S.profile.role === 'employee') ? 'attendance' : 'mychild';
    return renderApp();
  }

  clearBusyAll();
  // v164 - the ledger query no longer waits for the children wave, and the rollover
  // RPC runs once per session instead of on every visit to the screen
  const from = S.revFrom || firstOfMonth();
  const to = S.revTo || today();
  const badRange = !!from && !!to && from > to;
  if (!S.revRolled) { S.revRolled = true; sb.rpc('rollover_payments').then(() => {}, () => {}); }
  const [kids, led] = await Promise.all([
    loadChildren(),
    sb.from('payment_ledger').select('*').order('paid_at', { ascending: false })
  ]);
  if (led.error) toast(err(led.error));
  const ledger = led.data || [];
  const nameOf = {}; kids.forEach(k => { nameOf[k.id] = k.full_name; });
  const rows = ledger.filter(r => r.paid_at >= from && r.paid_at <= to).map(r => ({
    full_name: r.child_id ? (nameOf[r.child_id] || '—') : L2('طفل محذوف', 'Deleted child'),
    child_code: r.child_code, paid_amount: r.amount, paid_at: r.paid_at }));
  const total = rows.reduce((s, c) => s + Number(c.paid_amount || 0), 0);
  const byMonth = {};
  rows.forEach(c => {
    const k = String(c.paid_at).slice(0, 7);
    if (!byMonth[k]) byMonth[k] = { total: 0, n: 0 };
    byMonth[k].total += Number(c.paid_amount || 0);
    byMonth[k].n += 1;
  });
  const monthKeys = Object.keys(byMonth).sort();
  const monthLabel = k => new Date(k + '-01T00:00:00').toLocaleDateString(isEN() ? 'en-GB' : 'ar-EG', { month: 'long', year: 'numeric' });
  document.getElementById('view').innerHTML = `
    <div class="card">
      <h2>${L2('الإيراد','Revenue')}</h2>
      <div class="grid">
        <div><label>من تاريخ</label><input id="revFrom" type="date" value="${from}"><p class="hint">أول يوم في الفترة اللي عايز تحسبها.</p></div>
        <div><label>لتاريخ</label><input id="revTo" type="date" value="${to}"><p class="hint">آخر يوم في الفترة.</p></div>
      </div>
      <div class="row" style="margin-top:10px"><button id="revGo">اعرض الإيراد</button></div>
      <p class="hint">الإيراد محسوب من كل دفعة شهرية اتسجلت في الفترة دي (تاريخ السداد)، وبيفضل محفوظ حتى لو الطفل اتمسح.</p>
    </div>
    <div class="card">
      ${badRange ? `<p class="err" style="margin:0 0 8px">الفترة غلط: تاريخ البداية بعد تاريخ النهاية — اختار الفترة من جديد.</p>` : ''}
      <h3 style="margin:0 0 8px">الإجمالي: ${arNum(total)} ج.م · عدد الدفعات: ${arNum(rows.length)}</h3>
      <table><tr><th>الطفل</th><th>الكود</th><th>المبلغ</th><th>تاريخ السداد</th></tr>
      ${rows.map(c => `<tr><td>${esc(c.full_name)}</td><td>${esc(c.child_code || '—')}</td><td>${arNum(Number(c.paid_amount || 0))} ج.م</td><td>${fmt(c.paid_at)}</td></tr>`).join('') || '<tr><td colspan="4">مفيش مدفوعات في الفترة دي</td></tr>'}
      </table>
    </div>
    ${monthKeys.length > 1 ? `<div class="card">
      <h3 style="margin:0 0 8px">${L2('الإيراد بالشهر', 'Revenue by month')}</h3>
      <table><tr><th>${L2('الشهر', 'Month')}</th><th>${L2('الإجمالي', 'Total')}</th><th>${L2('عدد الأطفال', 'Children')}</th></tr>
      ${monthKeys.map(k => `<tr><td>${monthLabel(k)}</td><td>${arNum(byMonth[k].total)} ${L2('ج.م', 'EGP')}</td><td>${arNum(byMonth[k].n)}</td></tr>`).join('')}
      </table>
    </div>` : ''}
    ${yearCardHtml(ledger)}`;
  const ry = document.getElementById('revYear'); if (ry) ry.onchange = () => { S.revYear = Number(ry.value); viewRevenue(); };
  document.getElementById('revGo').onclick = () => {
    const _b = document.getElementById('revGo');
    if (_b) { setBusy(_b, true); _b.textContent = L2('بنجهّز…', 'Loading…'); }
    S.revFrom = document.getElementById('revFrom').value;
    S.revTo = document.getElementById('revTo').value;
    viewRevenue();
  };
}

// ---------- accounts ----------

function demoGuardMsg(e) {
  const m = String((e && (e.message || e.details || e.hint)) || '');
  if (m.indexOf('demo account') >= 0) return L2('الإجراء ده مش متاح على الحساب الحالي', 'This action is not available on the current account');
  if (m.indexOf('not allowed') >= 0) return L2('مش مسموح بالإجراء ده', 'Not allowed');
  return friendlyDbError(e);
}
async function viewAccounts() {
  if (!S.profile || S.profile.role !== 'owner') {
    toast(L2('الشاشة دي لصاحب الحضانة بس', 'This screen is for the owner only'));
    S.page = null;
    S.tab = (S.profile && S.profile.role === 'employee') ? 'attendance' : 'mychild';
    return renderApp();
  }

  clearBusyAll();
  if (S.profile.role !== 'owner') return;
  const { data, error } = await sb.from('profiles').select('*').order('created_at');
  if (error) toast(friendlyDbError(error));
  const list = data || [];
  const isOwner = S.profile.role === 'owner';
  const q = String(S.accQ || '').trim().toLowerCase();
  const roleF = S.accRole || 'all';
  S.accFiltered = list.filter(p => {
    if (roleF !== 'all' && p.role !== roleF) return false;
    if (!q) return true;
    return [p.full_name, p.email, p.phone, p.national_id].map(x => String(x || '').toLowerCase()).some(x => x.includes(q));
  });
  const editAcc = S.editingAcc ? list.find(p => p.id === S.editingAcc) : null;
  const editAccForm = editAcc ? `<div class="card">
      <h2>${L2('تعديل حساب','Edit account')} ${esc(editAcc.full_name)}</h2>
      <form id="editAcc" novalidate>
        <div class="grid">
          <div><label>الاسم</label><input id="eaName" value="${esc(editAcc.full_name)}" required></div>
          <div><label>الهاتف</label><input id="eaPhone" value="${esc(editAcc.phone || '')}"></div>
          <div><label>الرقم القومي</label><input id="eaNid" value="${esc(editAcc.national_id || '')}"></div>
          <div><label>تاريخ الميلاد</label><input id="eaBirth" type="date" value="${editAcc.birth_date || ''}"></div>
          <div><label>${L2('الدور', 'Role')}</label><select id="eaRole">
            <option value="parent" ${editAcc.role === 'parent' ? 'selected' : ''}>${L2('ولي أمر', 'Parent')}</option>
            <option value="employee" ${editAcc.role === 'employee' ? 'selected' : ''}>${L2('موظف', 'Staff')}</option>
            <option value="owner" ${editAcc.role === 'owner' ? 'selected' : ''}>${L2('صاحب الحضانة', 'Owner')}</option>
          </select></div>
        </div>
        <div class="row" style="margin-top:12px"><button type="submit">${L2('حفظ', 'Save')}</button><button type="button" class="ghost" id="eaCancel">${L2('إلغاء', 'Cancel')}</button></div>
        <p class="err" id="eaErr"></p>
      </form>
    </div>` : '';
  const cred = S.accCred ? `<div class="card">
      <h3 style="margin:0 0 4px">بيانات الدخول المؤقتة — ${esc(S.accCred.name)}</h3>
      <p class="hint">تظهر مرة واحدة بس، والحساب هيتطلب تغييرها أول دخول.</p>
      <div class="credbox"><div class="cred">الدخول: <b>${esc(S.accCred.login)}</b> · كلمة المرور: <b>${esc(S.accCred.pw)}</b></div>
        <div class="row" style="margin-top:8px"><button type="button" class="small ghost" id="accCp">نسخ</button>
        ${S.accCred.phone ? '<button type="button" class="small" id="accWa">إرسال على واتساب</button>' : ''}</div></div>
    </div>` : '';
  document.getElementById('view').innerHTML = `
    ${editAccForm}
    ${cred}
    <div class="card">
      <h2>${L2('إنشاء حساب موظف','Create a staff account')}</h2>
      <p class="hint">الحساب هنا للموظفين بس. حسابات أولياء الأمور بتتعمل من جوه ملف الطفل.</p>
      <form id="accForm" novalidate>
        <div class="grid">
          <div><label>الاسم</label><input id="aName" required></div>
          <div><label>${L2('البريد الإلكتروني', 'Email')}</label><input id="aEmail" type="email" required></div>
          <div><label>كلمة المرور</label><input id="aPass" type="password" minlength="6" required></div>
          <div><label>الهاتف</label><input id="aPhone"></div>
          <div><label>الرقم القومي</label><input id="aNid" inputmode="numeric"></div>
          <div><label>تاريخ الميلاد</label><input id="aBirth" type="date"></div>
          <div><label>${L2('الدور', 'Role')}</label><input value="موظف" disabled><p class="hint">حسابات أولياء الأمور بتتعمل من ملف الطفل.</p></div>
        </div>
        <div class="row" style="margin-top:12px"><button type="submit">إنشاء الحساب</button></div>
        <p class="err" id="aErr"></p>
      </form>
    </div>
    <div class="card"><h3>${L2('الحسابات', 'Accounts')}</h3>
      <div class="grid" style="margin:8px 0 4px">
        <div><label>بحث</label><input id="accSearch" placeholder="ابحث بالاسم أو الإيميل أو التليفون" value="${esc(S.accQ || '')}"><p class="hint">اكتب أي جزء من الاسم أو البريد أو التليفون.</p></div>
        <div><label>نوع الحساب</label><select id="accFilter">
          <option value="all" ${(S.accRole || 'all') === 'all' ? 'selected' : ''}>كل الحسابات</option>
          <option value="owner" ${S.accRole === 'owner' ? 'selected' : ''}>${L2('صاحب الحضانة', 'Owner')}</option>
          <option value="employee" ${S.accRole === 'employee' ? 'selected' : ''}>${L2('موظف', 'Staff')}</option>
          <option value="parent" ${S.accRole === 'parent' ? 'selected' : ''}>${L2('ولي أمر', 'Parent')}</option>
        </select></div>
      </div>
      <table class="acctbl"><tr><th>الاسم</th><th>${L2('الدور', 'Role')}</th><th>الرقم القومي</th><th>الهاتف</th><th>البريد</th><th></th></tr>
      ${(S.accFiltered || list).length ? '' : `<tr><td colspan="6" class="meta">مفيش حساب مطابق للبحث. <button type="button" class="small ghost" id="accClear">امسح البحث</button></td></tr>`}
      ${(S.accFiltered || list).map(p => `<tr>
        <td data-l="الاسم">${esc(p.full_name)}</td>
        <td data-l="${L2('الدور','Role')}"><span class="badge">${roleLabel(p.role)}</span></td>
        <td class="meta" data-l="الرقم القومي">${esc(p.national_id || '—')}</td>
        <td class="meta" data-l="الهاتف">${esc(p.phone || '—')}</td>
        <td class="meta" data-l="البريد">${esc(p.email || '—')}</td>
        <td>${isOwner && p.id !== S.profile.id ? `<button class="small ghost" data-editacc="${p.id}">${L2('تعديل', 'Edit')}</button>
             <button class="small danger" data-deluser="${p.id}">${L2('حذف', 'Delete')}</button>
             <button class="small ghost" data-pass="${p.id}" data-phone="${esc(p.phone || '')}" data-name="${esc(p.full_name)}" data-login="${esc(p.email || p.phone || '')}">${L2('إعادة تعيين كلمة المرور', 'Reset password')}</button>` : ''}</td>
      </tr>`).join('')}
      </table>
    </div>`;
  document.getElementById('accForm').onsubmit = async ev => {
    ev.preventDefault();
    const el = document.getElementById('aErr'); el.textContent = '';
    const email = document.getElementById('aEmail').value.trim();
    const password = document.getElementById('aPass').value;
    const role = 'employee';
    const full_name = document.getElementById('aName').value.trim();
    const phone = document.getElementById('aPhone').value.trim() || null;
    const national_id = (document.getElementById('aNid').value || '').trim() || null;
    const birth_date = document.getElementById('aBirth').value || null;
    if (!full_name) { el.textContent = 'اكتب اسم الموظف'; return; }
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { el.textContent = 'اكتب بريد إلكتروني صح'; return; }
    if (!password || password.length < 6) { el.textContent = 'كلمة المرور ٦ حروف على الأقل'; return; }
    if (national_id && !/^[0-9]{14}$/.test(national_id)) { el.textContent = 'الرقم القومي لازم ١٤ رقم بالظبط'; return; }
    if (phone && !/^[0-9]{8,15}$/.test(String(phone).replace(/[^\d]/g, ''))) { el.textContent = 'التليفون أرقام بس (٨ لـ ١٥ رقم)'; return; }
    const tmp = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: 'tmp-' + Date.now() }
    });
    const { data: su, error: e1 } = await tmp.auth.signUp({ email, password });
    if (e1) { el.textContent = friendlyDbError(e1); return; }
    const uid = su.user && su.user.id;
    if (!uid) { el.textContent = 'تعذر إنشاء الحساب'; return; }
    const { error: e2 } = await sb.from('profiles').insert({ id: uid, role, full_name, email, phone, national_id, birth_date, created_by: S.profile.id });
    if (e2) { el.textContent = friendlyDbError(e2); return; }
    toast('تم إنشاء الحساب'); viewAccounts();
  };
  const accClear = document.getElementById('accClear');
  if (accClear) accClear.onclick = () => { S.accQ = ''; S.accRole = 'all'; viewAccounts(); };
  const accSearchEl = document.getElementById('accSearch');
  if (accSearchEl) accSearchEl.oninput = () => { S.accQ = accSearchEl.value; viewAccounts(); };
  const accFilterEl = document.getElementById('accFilter');
  if (accFilterEl) accFilterEl.onchange = () => { S.accRole = accFilterEl.value; viewAccounts(); };
  document.querySelectorAll('[data-editacc]').forEach(b => b.onclick = async () => {
    S.editingAcc = b.dataset.editacc;
    await viewAccounts();
    const f = document.getElementById('editAcc');
    if (f) { f.scrollIntoView({ block: 'center' }); const n = document.getElementById('eaName'); if (n) n.focus(); }
  });
  if (editAcc) {
    document.getElementById('eaCancel').onclick = () => { S.editingAcc = null; viewAccounts(); };
    document.getElementById('editAcc').onsubmit = async ev => {
      ev.preventDefault();
      const row = {
        full_name: document.getElementById('eaName').value.trim(),
        phone: document.getElementById('eaPhone').value.trim() || null,
        role: document.getElementById('eaRole').value,
        national_id: (document.getElementById('eaNid').value || '').trim() || null,
        birth_date: document.getElementById('eaBirth').value || null
      };
      if (!row.full_name) { document.getElementById('eaErr').textContent = 'اكتب الاسم'; return; }
      const { error } = await sb.from('profiles').update(row).eq('id', editAcc.id);
      if (error) { document.getElementById('eaErr').textContent = err(error); return; }
      S.editingAcc = null; S.accQ = ''; toast('تم حفظ التعديلات'); viewAccounts();
    };
  }
  document.querySelectorAll('[data-deluser]').forEach(b => b.onclick = async () => {
    const pw = await askPassword(T('حذف هذا الحساب نهائياً؟'));
    if (!pw) return;
    const { error } = await sb.rpc('admin_delete_user', { p_user: b.dataset.deluser, p_password: pw });
    if (error) { toast(demoGuardMsg(error)); return; }
    S.accQ = ''; S.accRole = 'all';
    toast('تم حذف الحساب'); viewAccounts();
  });
  document.querySelectorAll('[data-pass]').forEach(b => b.onclick = async () => {
    setBusy(b, true);
    const pw = tempPass();
    const { error } = await sb.rpc('admin_set_password', { p_user: b.dataset.pass, p_password: pw });
    if (error) { setBusy(b, false); toast(demoGuardMsg(error)); return; }
    await sb.from('profiles').update({ must_change_password: true }).eq('id', b.dataset.pass);
    S.accCred = { name: b.dataset.name, login: b.dataset.login, pw, phone: b.dataset.phone };
    toast('تم إعادة تعيين كلمة المرور');
    viewAccounts();
  });
  const accCp = document.getElementById('accCp');
  if (accCp) accCp.onclick = async () => {
    try { await navigator.clipboard.writeText('الدخول: ' + S.accCred.login + ' · كلمة المرور: ' + S.accCred.pw); toast('تم النسخ'); }
    catch (e) { toast('تعذر النسخ'); }
  };
  const accWa = document.getElementById('accWa');
  if (accWa) accWa.onclick = () => openWa(waNumber(S.accCred.phone), waParentMsg({ name: S.accCred.name, phone: S.accCred.login, password: S.accCred.pw }));
}

// ---------- reports ----------
// ---------- settings: per-account switches (v143) ----------
const NOTIF_TOPICS = [
  ['daily_record', ['parent'], 'السجل اليومي', 'لما موظفة تسجّل متابعة يوم لطفلك.'],
  ['renewal', ['owner'], 'تذكير التجديد', 'قبل معاد التجديد بيومين ويوم المعاد الساعة ١٠ الصبح.'],
  ['owner_summary', ['owner'], 'ملخص اليوم للمالك', 'ملخص المتأخرات اليومي الساعة ١٠ الصبح.']
];
const FEATURES = [
  ['pickup_ready', ['parent'], 'جاهز للاستلام', 'لما طفلك يبقى جاهز وتقدر تستلمه.'],
  ['bell', ['owner', 'parent'], 'الإشعارات جوّه الموقع (الجرس)', 'جرس الإشعارات والعدّاد اللي في الشاشة.'],
  ['kpis', ['owner'], 'كروت الملخص في الرئيسية', 'الكروت الأربعة اللي فوق في الصفحة الرئيسية.'],
  ['pdf_report', ['owner', 'parent'], 'زر تقرير PDF', 'زرار تحميل تقرير اليوم PDF.'],
  ['retention', ['owner'], 'تنظيف السجلات القديمة', 'بعد ٣٠ يوم السجل اليومي بيتحول لملخص شهري في الأرشيف والتفصيل بيتشال، وبيانات الطفل وأسرته بتفضل زي ما هي.']
];
function prefOn(map, key, dflt) { return map && map[key] != null ? !!map[key] : (dflt !== false); }
async function loadPrefs() {
  const uid = S.profile.id;
  const [n, f] = await Promise.all([
    sb.from('notification_prefs').select('topic,enabled').eq('user_id', uid),
    sb.from('feature_prefs').select('key,enabled').eq('user_id', uid)
  ]);
  const nm = {}, fm = {};
  ((n && n.data) || []).forEach(r => { nm[r.topic] = r.enabled; });
  ((f && f.data) || []).forEach(r => { fm[r.key] = r.enabled; });
  S.notifPrefs = nm;
  S.featPrefs = fm;
  S.prefsLoaded = true;
  applyUiPrefs();
  return { nm, fm };
}
function applyUiPrefs() {
  const b = document.body;
  b.dataset.wbBell = prefOn(S.featPrefs, 'bell') ? 'on' : 'off';
  b.dataset.wbKpis = prefOn(S.featPrefs, 'kpis') ? 'on' : 'off';
  b.dataset.wbPdf = prefOn(S.featPrefs, 'pdf_report') ? 'on' : 'off';
}
async function savePref(kind, key, on) {
  const uid = S.profile.id;
  if (kind === 'n') {
    S.notifPrefs = S.notifPrefs || {};
    S.notifPrefs[key] = on;
    const { error } = await sb.from('notification_prefs').upsert({ user_id: uid, topic: key, enabled: on, updated_at: new Date().toISOString() }, { onConflict: 'user_id,topic' });
    if (error) { toast(friendlyDbError(error)); return false; }
  } else {
    S.featPrefs = S.featPrefs || {};
    S.featPrefs[key] = on;
    const { error } = await sb.from('feature_prefs').upsert({ user_id: uid, key, enabled: on, updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' });
    if (error) { toast(friendlyDbError(error)); return false; }
    applyUiPrefs();
  }
  return true;
}
async function pushEnabled() {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return !!sub;
  } catch (e) { return false; }
}
function swHtml(kind, key, on, locked) {
  return `<button type="button" class="sw${on ? ' on' : ''}${locked ? ' locked' : ''}" data-sw="${kind}:${key}"${locked ? ' data-locked="1" aria-disabled="true"' : ''} role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(key)}">${locked ? '<span class="sw-lock">' + navIcon('lock', '#fff', 12) + '</span>' : ''}<span class="sw-k"></span></button>`;
}
async function viewSettings() {
  if (!S.profile || (S.profile.role !== 'owner' && S.profile.role !== 'employee')) {
    toast(L2('الشاشة دي لصاحب الحضانة بس', 'This screen is for the owner only'));
    S.page = null;
    S.tab = (S.profile && S.profile.role === 'employee') ? 'attendance' : 'mychild';
    return renderApp();
  }

  clearBusyAll();
  if (!S.prefsLoaded) await loadPrefs();
  const role = S.profile.role;
  const topics = NOTIF_TOPICS.filter(t => t[1].indexOf(role) >= 0);
  const feats = FEATURES.filter(f => f[1].indexOf(role) >= 0);
  const masterOn = prefOn(S.notifPrefs, 'all');
  const pushOn = await pushEnabled();
  const lockN = !pushOn;
  const view = document.getElementById('view');
  view.innerHTML = `
    <div class="card setcard">
      <h2 style="margin:0 0 6px">${L2('الإعدادات', 'Settings')}</h2>
      <p class="meta">${L2('كل مفتاح هنا بيتحفظ على حسابك لوحده. إشعارات الموبايل السيرفر بيشيّك عليها قبل ما يبعت.', 'Every switch is saved on your own account. Mobile notifications are checked on the server before sending.')}</p>
      <div id="setPushSlot"></div>
    </div>
    ${role === 'owner' ? `<div class="card setcard">
      <h3 style="margin:0 0 4px">${L2('مساحة البيانات', 'Storage')}</h3>
      <div id="setCapacity"><p class="meta">${L2('بنجيب الأرقام…', 'Loading…')}</p></div>
    </div>` : ''}
    <div class="card setcard">
      <h3 style="margin:0 0 4px">${L2('الإشعارات', 'Notifications')}</h3>
      <div class="setrow master">
        <div><strong>${L2('كل الإشعارات', 'All notifications')}</strong><div class="meta">${L2('المفتاح الكبير: لو قفلته مش هيوصلك أي إشعار من النظام.', 'Master switch: when off, no notification from the system reaches you.')}</div></div>
        ${swHtml('n', 'all', masterOn, lockN)}
      </div>
      <div class="locknote" id="notifLockNote" hidden>
        <strong>${L2('الإشعارات لسه مش مفعّلة على الجهاز ده', 'Notifications are not enabled on this device yet')}</strong>
        <div class="meta">${L2('فعّل الإشعارات الأول وبعدها المفاتيح دي هتتفتح وتقدر تختار اللي يوصلك.', 'Turn notifications on first, then these switches unlock and you can choose what reaches you.')}</div>
        <button type="button" class="small" id="notifLockGo" style="margin-top:8px">${L2('فعّل الإشعارات', 'Enable notifications')}</button>
      </div>
      ${topics.map(([k, , title, desc]) => `<div class="setrow${masterOn && pushOn ? '' : ' dim'}">
        <div><strong>${title}</strong><div class="meta">${desc}</div></div>
        ${swHtml('n', k, prefOn(S.notifPrefs, k), lockN)}
      </div>`).join('')}
      ${topics.length ? '' : `<p class="meta">${L2('مفيش مواضيع إشعارات على حسابك.', 'No notification topics on your account.')}</p>`}
    </div>
    <div class="card setcard">
      <h3 style="margin:0 0 4px">${L2('خصائص الشاشة', 'Screen features')}</h3>
      ${feats.map(([k, , title, desc]) => `<div class="setrow">
        <div><strong>${title}</strong><div class="meta">${desc}</div></div>
        ${swHtml('f', k, prefOn(S.featPrefs, k))}
      </div>`).join('') || `<p class="meta">—</p>`}
    </div>`;
  const slot = document.getElementById('setPushSlot');
  if (slot && role !== 'employee') slot.innerHTML = pushCardHtml();
  const lockGo = document.getElementById('notifLockGo');
  if (lockGo) lockGo.onclick = () => {
    const pb = document.getElementById('pushBtn');
    if (pb) { pb.click(); setTimeout(() => viewSettings(), 2600); return; }
    const pc = document.getElementById('pushCard');
    if (pc) pc.scrollIntoView({ block: 'center' });
    toast(L2('فعّل الإشعارات من إعدادات المتصفح للموقع ده', 'Allow notifications for this site in your browser settings'));
  };
  const pushBtn = document.getElementById('pushBtn');
  if (pushBtn) pushBtn.addEventListener('click', () => setTimeout(() => viewSettings(), 2600));
  if (role === 'owner') {
    sb.rpc('db_capacity').then(({ data }) => {
      const box = document.getElementById('setCapacity');
      if (!box || !data) return;
      const mb = n => (Number(n) / 1048576).toFixed(1);
      const pct = Math.min(100, Math.round((Number(data.used_bytes) / Number(data.limit_bytes)) * 1000) / 10);
      const spct = Math.min(100, Math.round((Number(data.storage_bytes) / Number(data.storage_limit_bytes)) * 1000) / 10);
      box.innerHTML = `<div class="capbar"><span style="width:${Math.max(2, pct)}%"></span></div>
        <p class="meta">${L2('قاعدة البيانات', 'Database')}: ${mb(data.used_bytes)} MB ${L2('من', 'of')} ${mb(data.limit_bytes)} MB (${pct}%)</p>
        <p class="meta">${L2('صور الأطفال', 'Child photos')}: ${mb(data.storage_bytes)} MB ${L2('من', 'of')} ${mb(data.storage_limit_bytes)} MB (${spct}%)</p>
        <p class="meta">${L2('أطفال', 'Children')}: ${arNum(data.children)} · ${L2('سجلات محفوظة', 'records kept')}: ${arNum(data.records)} · ${L2('الاحتفاظ', 'retention')}: ${arNum(data.retention_days)} ${L2('يوم', 'days')}</p>`;
    }).catch(() => {});
  }
  view.querySelectorAll('[data-sw]').forEach(b => b.onclick = async () => {
    const parts = b.dataset.sw.split(':');
    const kind = parts[0], key = parts[1];
    if (b.dataset.locked) {
      const note = document.getElementById('notifLockNote');
      if (note) { note.hidden = false; note.scrollIntoView({ block: 'nearest' }); }
      const pc = document.getElementById('pushCard');
      if (pc) pc.classList.add('pulse');
      toast(L2('الإشعارات لسه مش مفعّلة على الجهاز ده — فعّلها الأول', 'Notifications are not enabled on this device yet — turn them on first'));
      return;
    }
    const on = !b.classList.contains('on');
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    const ok = await savePref(kind, key, on);
    if (!ok) { b.classList.toggle('on', !on); b.setAttribute('aria-checked', !on ? 'true' : 'false'); return; }
    if (kind === 'n' && key === 'all') viewSettings();
  });
}

// ---------- reports: instant shell + cached parallel load (v138) ----------
let _repSeq = 0;
const REP_COLS = 'id,child_id,record_date,created_by,author_name,attendance,academic_status,health_status,food,sleep,note_academic,note_health,note_food,note_sleep,notes,progress';

function repSkeletonHtml() {
  return `<div class="card skel" aria-busy="true"><div class="skel-line w40"></div><div class="skel-line w70"></div><div class="skel-line w55"></div></div>
  <div class="card skel" aria-busy="true"><div class="skel-line w55"></div><div class="skel-line w70"></div><div class="skel-line w40"></div></div>`;
}

function repAcctFieldHtml(accts) {
  const list = accts || [];
  const cur = S.repAcct || '';
  return `<div class="acctfield"><label>${L2('الحساب','Account')}</label>
    <div class="acctwrap">
      <input id="repAcct" value="${esc(cur)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="repAcctPop" placeholder="${L2('اختار من القايمة أو اكتب اسم للبحث','Pick from the list or type to search')}">
      <span class="acctcaret">${navIcon('down', 'var(--muted)', 15)}</span>
      <div class="acctpop" id="repAcctPop" role="listbox" hidden>
        <button type="button" class="acctitem${cur ? '' : ' on'}" data-acct="">${L2('كل الحسابات','All accounts')}</button>
        ${list.map(n => `<button type="button" class="acctitem${n === cur ? ' on' : ''}" data-acct="${esc(n)}">${esc(n)}</button>`).join('')}
      </div>
    </div>
    ${cur ? `<button type="button" class="ghost small" id="repAcctAll" style="margin-top:8px">${L2('كل الحسابات','All accounts')}</button>` : ''}
    <p class="hint">${L2('القايمة بتفتح أول ما تدوس على الخانة، ولو كتبت بتتفلتر لوحدها.','The list opens on focus, and typing filters it.')}</p>
  </div>`;
}

function wireRepAcct() {
  const inp = document.getElementById('repAcct');
  const pop = document.getElementById('repAcctPop');
  if (!inp || !pop) return;
  const items = () => [...pop.querySelectorAll('[data-acct]')];
  const filter = () => {
    const q = inp.value.trim().toLowerCase();
    items().forEach(b => {
      const v = b.dataset.acct || '';
      b.hidden = !!q && v !== '' && v.toLowerCase().indexOf(q) < 0;
    });
  };
  const open = () => { pop.hidden = false; inp.setAttribute('aria-expanded', 'true'); filter(); };
  const close = () => { pop.hidden = true; inp.setAttribute('aria-expanded', 'false'); };
  inp.onfocus = open;
  inp.onclick = open;
  inp.oninput = open;
  inp.onkeydown = e => {
    if (e.key === 'Escape') { close(); inp.blur(); }
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = items().find(b => !b.hidden);
      if (first) first.click();
      else { S.repAcct = inp.value.trim(); close(); viewReports(); }
    }
  };
  inp.onblur = () => setTimeout(() => {
    close();
    const v = inp.value.trim();
    if (v !== (S.repAcct || '')) { S.repAcct = v; viewReports(); }
  }, 200);
  items().forEach(b => b.onclick = () => {
    const v = b.dataset.acct || '';
    S.repAcct = v;
    inp.value = v;
    close();
    viewReports();
  });
}

function repShellHtml(type, from, to, kids, body, accts) {
  return `
    <div class="card">
      <h2>${L2('التقارير','Reports')}</h2>
      <div class="grid repgrid">
        <div><label>نوع التقرير</label><select id="repType">
          <option value="employee" ${type === 'employee' ? 'selected' : ''}>${L2('نشاط الموظفين','Staff activity')}</option>
          <option value="parent" ${type === 'parent' ? 'selected' : ''}>${L2('نشاط أولياء الأمور','Parent activity')}</option>
          <option value="daily" ${type === 'daily' ? 'selected' : ''}>${L2('تقرير يوم','Daily report')}</option>
          <option value="monthly" ${type === 'monthly' ? 'selected' : ''}>${L2('تقرير مالي شهري','Monthly financial')}</option>
          <option value="child" ${type === 'child' ? 'selected' : ''}>${L2('تقرير لكل طفل','Per child')}</option>
        </select><p class="hint">نشاط الموظفين: عدد السجلات اللي كتبها كل موظف في الفترة. نشاط أولياء الأمور: دخولهم وفتحهم لملف الطفل.</p></div>
        ${(type === 'employee' || type === 'parent') ? repAcctFieldHtml(accts) : ''}
        ${type === 'child' ? `<div><label>${L2('الطفل','Child')}</label><select id="repChild">${kids.map(k => `<option value="${k.id}" ${(S.repChild || (kids[0] || {}).id) === k.id ? 'selected' : ''}>${esc(k.full_name)} · ${esc(k.child_code || '')}</option>`).join('')}</select></div>` : ''}
        <div><label>${L2('من تاريخ','From')}</label><input id="repFrom" type="date" value="${from}"><p class="hint">افتراضيًا أول يوم في الشهر.</p><p class="ardate" id="repFromAr">${esc(fmtFull(from))}</p></div>
        <div><label>لتاريخ</label><input id="repTo" type="date" value="${to}"><p class="hint">افتراضيًا آخر يوم في الشهر.</p><p class="ardate" id="repToAr">${esc(fmtFull(to))}</p></div>
      </div>
      <div class="row" style="margin-top:12px"><button id="repGo">اعرض التقرير</button></div>
    </div>

    ${body}`;
}

function paintRepShell(type, from, to) {
  const view = document.getElementById('view');
  if (!view) return;
  view.innerHTML = repShellHtml(type, from, to, S.kidsCache || [], repSkeletonHtml(), []);
  const f = document.getElementById('repFrom'), t = document.getElementById('repTo');
  const sync = () => {
    const a = document.getElementById('repFromAr'), b = document.getElementById('repToAr');
    if (a) a.textContent = (f && f.value) ? fmtFull(f.value) : '—';
    if (b) b.textContent = (t && t.value) ? fmtFull(t.value) : '—';
  };
  if (f) f.oninput = sync;
  if (t) t.oninput = sync;
  wireRepAcct();
  const go = document.getElementById('repGo');
  if (go) go.onclick = () => {
    setBusy(go, true); go.textContent = L2('بنجهّز التقرير…', 'Loading…');
    const ty = document.getElementById('repType');
    const _nt = (ty && ty.value) || type;
    if (_nt !== type) S.repAcct = '';
    S.repType = _nt;
    const rc = document.getElementById('repChild');
    if (rc) S.repChild = rc.value;
    if (_nt === 'daily') {
      const fv = (f && f.value) || from, tv = (t && t.value) || to;
      if (fv !== tv) { S.repFrom = today(); S.repTo = today(); } else { S.repFrom = fv; S.repTo = tv; }
    } else { S.repFrom = (f && f.value) || from; S.repTo = (t && t.value) || to; }
    viewReports();
  };
}

const _repInflight = new Map();
async function repRecords(type, from, to, childId) {
  const key = type + ':' + from + ':' + to + ':' + (childId || '');
  const hit = _repCache.get(key);
  if (hit && Date.now() - hit.t < REP_TTL_MS) return hit.v;
  if (_repInflight.has(key)) return _repInflight.get(key);
  const job = (async () => {
    let q;
    if (type === 'child') q = sb.from('daily_records').select(REP_COLS).eq('child_id', childId).gte('record_date', from).lte('record_date', to).order('record_date');
    else if (type === 'daily') q = sb.from('daily_records').select(REP_COLS).eq('record_date', from);
    else q = sb.from('daily_records').select(REP_COLS).gte('record_date', from).lte('record_date', to);
    const { data, error } = await q;
    if (error) { toast(friendlyDbError(error)); return []; }
    const rows = data || [];
    _repCache.set(key, { t: Date.now(), v: rows });
    return rows;
  })().finally(() => { _repInflight.delete(key); });
  _repInflight.set(key, job);
  return job;
}

let _repPrefetched = '';
function prefetchReports() {
  const from = firstOfMonth(), to = lastOfMonth();
  const key = from + '|' + to;
  if (_repPrefetched === key) return;
  _repPrefetched = key;
  const run = () => { repRecords('employee', from, to).catch(() => {}); };
  try { if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 3000 }); else setTimeout(run, 1200); }
  catch (e) { setTimeout(run, 1200); }
}

async function viewReports() {
  clearBusyAll();
  if (S.profile.role !== 'owner') return;
  const type = S.repType || 'employee';
  const from = S.repFrom || (type === 'daily' ? today() : firstOfMonth());
  const to = S.repTo || (type === 'daily' ? today() : lastOfMonth());
  const _t0 = performance.now();
  const _seq = ++_repSeq;
  const _skelT = setTimeout(() => { if (_seq === _repSeq) paintRepShell(type, from, to); }, 150);
  const needRecs = type === 'employee' || type === 'daily';
  const [_kids, _names, _pre] = await Promise.all([
    loadChildren(),
    staffNameMap(),
    needRecs ? repRecords(type, from, to) : Promise.resolve(null)
  ]);
  clearTimeout(_skelT);
  if (_seq !== _repSeq) return;
  const kids = _kids;
  const names = _names;
  let body = '';
  let acctNames = [];
  if (type === 'employee') {
    const rows = _pre || [];
    const days = daysBetween(from, to);
    const byEmp = {};
    rows.forEach(r => { const k = r.author_name || names[r.created_by] || 'غير معروف'; (byEmp[k] = byEmp[k] || []).push(r); });
    const ids = Object.keys(byEmp);
    const q = String(S.repAcct || '').trim().toLowerCase();
    acctNames = ids.slice().sort((a, b) => a.localeCompare(b, 'ar'));
    const visIds = q ? ids.filter(id => id.toLowerCase().includes(q)) : ids;
    body = visIds.length ? visIds.map((id, ei) => {
      const list = byEmp[id];
      const kidNames = [...new Set(list.map(r => (kids.find(k => k.id === r.child_id) || {}).full_name || '—'))];
      const perDay = {};
      list.forEach(r => { perDay[r.record_date] = (perDay[r.record_date] || 0) + 1; });
      const zero = days.filter(d => !perDay[d]);
      const recLine = r => {
        const kid = kids.find(k => k.id === r.child_id) || {};
        const att = L2(ATT_AR[r.attendance] || '—', ATT_EN[r.attendance] || '—');
        const bits = [L2('دراسي', 'Learning') + ': ' + (r.academic_status || '—'), L2('صحي', 'Health') + ': ' + (r.health_status || '—'), L2('أكل', 'Food') + ': ' + (r.food || '—'), L2('نوم', 'Sleep') + ': ' + (r.sleep || '—')];
        return `<div class="reprow">
          <div class="reprow-h"><strong>${esc(kid.full_name || '—')}</strong> <span class="badge id">${esc(kid.child_code || '')}</span> <span class="chip ${r.attendance === 'present' ? 'ok' : r.attendance === 'absent' ? 'bad' : 'warn'}">${att}</span></div>
          <div class="meta">${esc(bits.join(' · '))}</div>
          ${(r.note_academic || r.note_health || r.note_food || r.note_sleep) ? `<div class="meta">${esc([r.note_academic, r.note_health, r.note_food, r.note_sleep].filter(Boolean).join(' · '))}</div>` : ''}
          ${r.notes ? `<div class="repnote">${esc(String(r.notes).length > 140 ? String(r.notes).slice(0, 140).trim() + '…' : r.notes)}</div>` : ''}
        </div>`;
      };
      return `<div class="card">
        <h3 style="margin:0 0 6px">${esc(id)} — ${arNum(list.length)} ${L2('سجل', 'records')}</h3>
        <p class="meta">${L2('الأطفال', 'Children')}: ${esc(kidNames.join(' · ') || '—')}</p>
        <div class="repdays">
        ${days.filter(d => perDay[d]).sort((a, b) => b.localeCompare(a)).map(d => {
          const cnt = perDay[d] || 0;
          const dayRecs = list.filter(r => r.record_date === d);
          return `<div class="repday${cnt ? '' : ' empty'}">
            <button type="button" class="repday-h" data-repday="${ei}-${d}" aria-expanded="false" ${cnt ? '' : 'disabled'}>
              <strong>${fmt(d)}</strong>
              <span class="badge ${cnt ? 'ok' : 'id'}">${cnt ? arNum(cnt) + ' ' + L2('سجل', 'records') : L2('مفيش', 'none')}</span>
              ${cnt ? `<span class="hcaret">${navIcon('down', 'var(--muted)', 15)}</span>` : ''}
            </button>
            ${cnt ? `<div class="repday-body" id="rd-${ei}-${d}" hidden>${dayRecs.map(recLine).join('')}</div>` : ''}
          </div>`;
        }).join('')}
        </div>
        <p class="meta" style="margin-top:8px">${zero.length ? L2('وكمان ' + arNum(zero.length) + ' يوم مفيهاش سجلات في الفترة', arNum(zero.length) + ' more days with no records') : ''}</p>
      </div>`;
    }).join('') : '<div class="card">' + (q ? 'مفيش سجلات للحساب «' + esc(S.repAcct) + '» في الفترة دي.' : 'مفيش سجلات في الفترة دي.') + '</div>';
  } else if (type === 'parent') {
    const { data: pa, error: paErr } = await sb.rpc('parent_activity');
    const list = pa || [];
    const qp = String(S.repAcct || '').trim().toLowerCase();
    acctNames = list.map(p => String(p.full_name || '')).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ar'));
    const plist = qp ? list.filter(p => String(p.full_name || '').toLowerCase().includes(qp)) : list;
    body = `<div class="card"><h3 style="margin:0 0 8px">${L2('نشاط أولياء الأمور', 'Parent activity')}</h3>
      ${paErr ? `<p class="err">${esc(err(paErr))}</p>` : ''}
      <table><tr><th>ولي الأمر</th><th>التليفون</th><th>آخر دخول</th><th>عدد الدخول</th><th>آخر فتح لملف الطفل</th><th>مرات فتح الملف</th></tr>
      ${plist.map(p => `<tr><td>${esc(p.full_name)}</td><td class="meta">${esc(p.phone || '—')}</td><td class="meta">${fmtDT(p.last_login_at)}</td><td>${arNum(p.login_count)}</td><td class="meta">${fmtDT(p.last_child_open_at)}</td><td>${arNum(p.child_open_count)}</td></tr>`).join('') || `<tr><td colspan="6">${L2('مفيش حسابات أولياء أمور', 'No parent accounts')}</td></tr>`}
      </table></div>`;
  } else if (type === 'daily') {
    const day = from;
    const rows = _pre || [];
    const att = { present: 0, late: 0, absent: 0, excused: 0 };
    rows.forEach(r => { if (att[r.attendance] != null) att[r.attendance]++; });
    const contentRows = rows.filter(r => ['academic_status','health_status','food','sleep','progress','notes'].some(k => r[k] !== null && r[k] !== undefined && String(r[k]).trim() !== ''));
    const recorded = {}; rows.forEach(r => { recorded[r.child_id] = 1; });
    const missing = kids.filter(k => !recorded[k.id]);
    body = `<div class="card"><h3 style="margin:0 0 8px">${L2('تقرير يوم','Daily report')} · ${fmt(day)}</h3>
      <div class="kidgrid">
        <div><span>${L2('حاضر','Present')}</span><b>${arNum(att.present)}</b></div>
        <div><span>${L2('متأخر','Late')}</span><b>${arNum(att.late)}</b></div>
        <div><span>${L2('غائب','Absent')}</span><b>${arNum(att.absent)}</b></div>
        <div><span>${L2('بإذن','Excused')}</span><b>${arNum(att.excused)}</b></div>
        <div><span>${L2('سجلات اليوم','Records today')}</span><b>${arNum(contentRows.length)}</b></div>
        <div><span>${L2('من غير سجل','No record')}</span><b>${arNum(missing.length)}</b></div>
      </div>
      ${missing.length ? `<p class="meta" style="margin-top:10px">${L2('أطفال من غير سجل','Children with no record')}: ${missing.map(k => esc(k.full_name)).join(' · ')}</p>` : ''}
    </div>`;
  } else if (type === 'monthly') {
    const expected = kids.reduce((a, k) => a + Number(k.monthly_fee || 0), 0);
    const paidKids = kids.filter(k => k.payment_status === 'paid');
    const un = kids.filter(k => k.payment_status !== 'paid');
    const { data: _ledRows } = await sb.from('payment_ledger').select('amount,paid_at').gte('paid_at', from).lte('paid_at', to);
    const collected = (_ledRows || []).reduce((a, r) => a + Number(r.amount || 0), 0);
    const outstanding = un.reduce((a, k) => a + Number(k.monthly_fee || 0), 0);
    body = `<div class="card"><h3 style="margin:0 0 8px">${L2('تقرير مالي','Financial report')} · ${fmt(from)} — ${fmt(to)}</h3>
      <div class="kidgrid">
        <div><span>${L2('المتوقع','Expected')}</span><b>${arNum(expected)} ${L2('ج.م','EGP')}</b></div>
        <div><span>${L2('المحصّل','Collected')}</span><b>${arNum(collected)} ${L2('ج.م','EGP')}</b></div>
        <div><span>${L2('متأخرات حالية','Current outstanding')}</span><b>${arNum(outstanding)} ${L2('ج.م','EGP')}</b></div>
        <div><span>${L2('مدفوع / غير مدفوع (الحالة الحالية)','Paid / unpaid (current)')}</span><b>${arNum(paidKids.length)} / ${arNum(un.length)}</b></div>
      </div>
      <table style="margin-top:10px"><tr><th>${L2('الطفل','Child')}</th><th>${L2('الاشتراك','Fee')}</th><th>${L2('الحالة الحالية','Current status')}</th><th>${L2('المدفوع','Paid')}</th><th>${L2('تاريخ الدفع','Paid on')}</th></tr>
      ${kids.map(k => `<tr><td>${esc(k.full_name)}</td><td>${arNum(Number(k.monthly_fee || 0))}</td>
        <td>${k.payment_status === 'paid' ? L2('مدفوع','Paid') : L2('غير مدفوع','Unpaid')}</td>
        <td>${k.paid_amount != null ? arNum(Number(k.paid_amount)) : '—'}</td>
        <td class="meta">${k.paid_at ? fmt(String(k.paid_at).slice(0, 10)) : '—'}</td></tr>`).join('')}
      </table></div>`;
  } else {
    const kid = kids.find(k => k.id === S.repChild) || kids[0];
    if (!kid) { body = '<div class="card">' + L2('لا يوجد أطفال','No children') + '</div>'; }
    else {
      const rows = (await repRecords('child', from, to, kid.id)) || [];
      const cnt = {}; rows.forEach(r => { cnt[r.attendance] = (cnt[r.attendance] || 0) + 1; });
      const avgProg = rows.map(r => r.progress).filter(v => v != null);
      const avg = avgProg.length ? (avgProg.reduce((a, b) => a + Number(b), 0) / avgProg.length) : null;
      body = `<div class="card"><h3 style="margin:0 0 8px">${esc(kid.full_name)} · ${esc(kid.classroom || '—')} · ${esc(kid.child_code || '—')}</h3>
        <div class="kidgrid">
          <div><span>${L2('عدد السجلات','Records')}</span><b>${arNum(rows.length)}</b></div>
          <div><span>${L2('حضور','Present')}</span><b>${arNum(cnt.present || 0)}</b></div>
          <div><span>${L2('غياب','Absent')}</span><b>${arNum(cnt.absent || 0)}</b></div>
          <div><span>${L2('متوسط التقدم','Avg progress')}</span><b>${avg == null ? '—' : arNum(Math.round(avg * 10) / 10)}</b></div>
        </div>
        <table style="margin-top:10px"><tr><th>${L2('التاريخ','Date')}</th><th>${L2('الحضور','Attendance')}</th><th>${L2('دراسي','Academic')}</th><th>${L2('صحي','Health')}</th><th>${L2('طعام','Food')}</th><th>${L2('نوم','Sleep')}</th></tr>
        ${rows.map(r => `<tr><td class="meta">${fmt(r.record_date)}</td><td>${esc(ATT_AR[r.attendance] || '—')}</td><td>${esc(r.academic_status || '—')}</td><td>${esc(r.health_status || '—')}</td><td>${esc(r.food || '—')}</td><td>${esc(r.sleep || '—')}</td></tr>`).join('') || `<tr><td colspan="6">${L2('مفيش سجلات في الفترة دي','No records in this period')}</td></tr>`}
        </table></div>`;
    }
  }
  if (S.repFrom && S.repTo && S.repFrom > S.repTo) {
    body = `<div class="card"><p class="err" style="margin:0">الفترة غلط: تاريخ البداية بعد تاريخ النهاية — اختار الفترة من جديد.</p></div>` + body;
  }
  document.getElementById('view').innerHTML = repShellHtml(type, from, to, kids, body, acctNames);
  try { window.__repOpenMs = Math.round(performance.now() - _t0); } catch (e) {}
  const syncRepDates = () => {
    const f = document.getElementById('repFrom').value, t = document.getElementById('repTo').value;
    document.getElementById('repFromAr').textContent = f ? fmtFull(f) : '—';
    document.getElementById('repToAr').textContent = t ? fmtFull(t) : '—';
  };
  document.querySelectorAll('[data-repday]').forEach(b => b.onclick = () => {
    const body = document.getElementById('rd-' + b.dataset.repday);
    if (!body) return;
    const open = body.hidden;
    body.hidden = !open;
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.classList.toggle('open', open);
  });
  wireRepAcct();
  const acAll = document.getElementById('repAcctAll');
  if (acAll) acAll.onclick = () => { S.repAcct = ''; viewReports(); };
  document.getElementById('repFrom').oninput = syncRepDates;
  document.getElementById('repTo').oninput = syncRepDates;
  const rc = document.getElementById('repChild');
  if (rc) rc.onchange = () => { S.repChild = rc.value; viewReports(); };
  document.getElementById('repGo').onclick = () => {
    const _gb = document.getElementById('repGo');
    if (_gb) { setBusy(_gb, true); _gb.textContent = L2('بنجهّز التقرير…', 'Loading…'); }
    const _nt2 = document.getElementById('repType').value;
    const _switched = _nt2 !== type;
    if (_switched) S.repAcct = '';
    S.repType = _nt2;
    const rcx = document.getElementById('repChild'); if (rcx) S.repChild = rcx.value;
    // v212: each report type opens on its own sensible range. Switching type resets it,
    // so the per-child and monthly reports never inherit the daily report's "today only".
    const _defF = _nt2 === 'daily' ? today() : firstOfMonth();
    const _defT = _nt2 === 'daily' ? today() : lastOfMonth();
    if (_switched) { S.repFrom = _defF; S.repTo = _defT; }
    else {
      const _fv = document.getElementById('repFrom').value, _tv = document.getElementById('repTo').value;
      if (_nt2 === 'daily' && _fv !== _tv) { S.repFrom = today(); S.repTo = today(); }
      else { S.repFrom = _fv || _defF; S.repTo = _tv || _defT; }
    }
    viewReports();
  };
}

// ---------- parent ----------
// v118 · parent colour theme: all girls → pink, all boys → blue, mixed or unknown → original
function applyParentTheme(kids) {
  const bs = document.body.classList;
  bs.remove('theme-girls', 'theme-boys');
  if (!S.profile || S.profile.role !== 'parent') return;
  const g = (kids || []).map(k => String(k.gender || '').toLowerCase());
  if (!g.length || g.some(x => x !== 'male' && x !== 'female')) return;
  if (g.every(x => x === 'female')) bs.add('theme-girls');
  else if (g.every(x => x === 'male')) bs.add('theme-boys');
}

async function viewMyChild() {
  clearBusyAll();
  const me = S.session.user.id;
  const { data: kids, error } = await sb.from('children').select('*').or(`guardian1_id.eq.${me},guardian2_id.eq.${me}`).neq('active', false);
  if (error) { document.getElementById('view').innerHTML = `<div class="card"><p class="err">${esc(err(error))}</p></div>`; return; }
  const list = kids || [];
  applyParentTheme(list);
  if (list.length) {
    const ids = list.map(c => c.id);
    const [fee, pay] = await Promise.all([
      sb.from('child_fee').select('*').in('child_id', ids),
      sb.from('child_payment').select('*').in('child_id', ids)
    ]);
    mergeFinance(list, (fee && fee.data) || [], (pay && pay.data) || []);
  }
  sb.rpc('log_child_open').then(() => {}, () => {});
  if (!list.length) { document.getElementById('view').innerHTML = `<div class="card">لا يوجد طفل مرتبط بحسابك. تواصل مع الحضانة.</div>`; return; }
  let html = pushCardHtml();
  for (const c of list) {
    const locked = payLocked(c);
    const { data: recs } = await sb.from('daily_records').select('*').eq('child_id', c.id).order('record_date', { ascending: false }).limit(30);
    const prog = (recs || []).map(r => r.progress).filter(v => v != null).reverse();
    const rs = recs || [];
    // v200: no record for today is not an absence — show it as not marked yet
    const todayRec = rs.find(r => r.record_date === today()) || null;
    const older = rs.filter(r => r.record_date !== today());
    const readyNow = isTodayCairo(c.pickup_ready_at);
    const attLabel = r => isEN() ? (ATT_EN[r.attendance] || '—') : (ATT_AR[r.attendance] || '—');
    const chipCls = r => r.attendance === 'present' ? 'ok' : r.attendance === 'absent' ? 'bad' : 'warn';
    const fieldsHtml = r => `<div class="recfields">
      ${[['book', L2('دراسي', 'Learning'), r.academic_status, r.note_academic, 'rc1'], ['heart', L2('صحي', 'Health'), r.health_status, r.note_health, 'rc2'], ['bowl', L2('أكل', 'Food'), r.food, r.note_food, 'rc3'], ['moon', L2('نوم', 'Sleep'), r.sleep, r.note_sleep, 'rc4']]
        .map(([ic, lbl, val, nt, cls]) => `<div class="recfield ${cls}"><div class="rftop"><span class="rflabel">${lbl}</span>${kTile(ic, '#fff', 'var(--brand)', 30, 10, 16)}</div><div class="rfval">${esc(val || '—')}</div>${nt ? `<div class="rfnote">${esc(nt)}</div>` : ''}</div>`).join('')}
    </div>`;
    const notesHtml = r => {
      const note = r.notes ? String(r.notes) : '';
      if (!note) return '';
      const short = note.length > 90 ? note.slice(0, 90).trim() + '…' : note;
      return `<div class="recnotes"><div class="rnhead">${navIcon('chat', 'var(--chip-ink,#c6461e)', 13)}<span>${L2('ملاحظات اليوم', "Today's notes")}</span></div><span class="nt-short">${esc(short)}</span><span class="nt-full" hidden>${esc(note)}</span>${note.length > 90 ? ` <button type="button" class="linkmore" data-notes="${r.id}">${L2('اقرأ الكل', 'Read all')}</button>` : ''}</div>`;
    };
    const dlBtn = r => (!r || !r.id) ? '' : `<button type="button" class="dlbtn" data-ppdf="${r.id}" data-pchild="${c.id}" aria-label="${L2('تحميل تقرير الحالة اليومية PDF', 'Download the daily report PDF')}">${navIcon('file', '#fff', 14)}<span>${L2('تحميل التقرير', 'Download report')}</span><b>PDF</b></button>`;
    html += `<div class="pinfo">
      <div class="pi-hero">${avatarHtml(c)}<div style="min-width:0">
        <div class="ph-n">${esc(c.full_name)} <span class="badge id">${esc(c.child_code || '—')}</span></div>
        <div class="ph-m">${trendOf(prog) || L2('مفيش تقييم تقدم لسه', 'No progress ratings yet')}</div>
      </div></div>
      <div class="pgrid">
        <div class="pcard pc1"><div class="pt"><span class="pl">${L2('الفصل', 'Class')}</span>${kTile('class', '#fff', '#B7791F', 30, 10, 16)}</div><div class="pv">${esc(c.classroom || '—')}</div></div>
        <div class="pcard pc2"><div class="pt"><span class="pl">${L2('حضور النهارده', 'Today')}</span>${kTile('check', '#fff', '#1E7A52', 30, 10, 16)}</div><div class="pv">${todayRec ? attLabel(todayRec) : L2('لسه متسجلش', 'Not marked')}</div>${readyNow ? `<div class="pnote">${L2('جاهز للاستلام ✓', 'Ready for pickup ✓')}</div>` : ''}</div>
        <div class="pcard pc3"><div class="pt"><span class="pl">${L2('حالة الدفع', 'Payment')}</span>${kTile('card', '#fff', '#2F6FED', 30, 10, 16)}</div><div class="pv">${c.payment_status === 'paid' ? L2('مدفوع', 'Paid') : L2('غير مدفوع', 'Unpaid')}</div><div class="pnote">${arNum(Number(c.monthly_fee || 0))} ${L2('ج.م / شهر', 'EGP / month')}</div></div>
        <div class="pcard pc4"><div class="pt"><span class="pl">${L2('التجديد الجاي', 'Next renewal')}</span>${kTile('clock', '#fff', '#6D5BD0', 30, 10, 16)}</div><div class="pv">${fmt(c.payment_due_date)}</div></div>
      </div>
      ${locked ? '' : `<div class="pprog">${gaugeRing(prog, 118)}${prog.length > 1 ? `<div class="trendline"><div class="gauge-cap">${L2('تطور التقدم', 'Progress trend')}</div>${sparkline(prog, true, 300)}</div>` : ''}</div>`}
      ${locked ? `<div class="locknote">${L2('الاشتراك متأخر عن مهلة السماح — سجل الطفل مقفول لحد ما يتم تسجيل الدفع. كلّم الحضانة.', 'Subscription is past the grace period — the child record is locked until payment is recorded. Please contact the nursery.')}</div>` : ''}
      ${c.payment_status !== 'paid' && c.instapay_url ? `<div class="payrow"><a href="${esc(c.instapay_url)}" target="_blank" rel="noopener"><button class="small">${L2('ادفع عبر إنستاباي', 'Pay with Instapay')}</button></a></div>` : ''}
      ${locked ? `<p class="err">${L2('تم إيقاف الوصول لسجلات الطفل لعدم السداد بعد مهلة الخمسة أيام. بعد السداد يعود الوصول مباشرة.', 'Access to the child records is paused for non-payment after the five-day grace period. It returns as soon as payment is recorded.')}</p>` : ''}
    </div>`;
    if (!locked) {
      if (todayRec) {
        html += `<div class="prec">
          <div class="recday-top"><strong class="recdate">${fmt(todayRec.record_date)}</strong><span class="chip ${chipCls(todayRec)}">${attLabel(todayRec)}</span>${dlBtn(todayRec)}</div>
          ${fieldsHtml(todayRec)}${notesHtml(todayRec)}
        </div>`;
      }
      if (older.length) {
        html += `<div class="prec"><div class="prechead">${L2('السجلات السابقة', 'Previous records')}</div>` +
          older.map(r => `<div class="hcard">
            <div class="htop">
              <button type="button" class="hexp" data-hist="${r.id}" aria-expanded="false"><strong class="recdate">${fmt(r.record_date)}</strong><span class="chip ${chipCls(r)}">${attLabel(r)}</span><span class="hcaret">${navIcon('down', 'var(--muted)', 15)}</span></button>
              ${dlBtn(r)}
            </div>
            <div class="hbody" hidden>${fieldsHtml(r)}${notesHtml(r)}</div>
          </div>`).join('') + `</div>`;
      }
      if (!todayRec && !older.length) html += `<div class="prec"><p class="hint">${L2('لا سجلات بعد.', 'No records yet.')}</p></div>`;
    }
  }
  document.getElementById('view').innerHTML = html;
  document.querySelectorAll('[data-notes]').forEach(b => b.onclick = () => {
    const box = b.closest('.recnotes'); if (!box) return;
    const full = box.querySelector('.nt-full'), sh = box.querySelector('.nt-short');
    const open = full.hidden;
    full.hidden = !open; sh.hidden = open;
    b.textContent = open ? L2('أقل', 'Less') : L2('اقرأ الكل', 'Read all');
  });
  document.querySelectorAll('[data-hist]').forEach(b => b.onclick = () => {
    const card = b.closest('.hcard'); if (!card) return;
    const body = card.querySelector('.hbody');
    const open = body.hidden;
    body.hidden = !open;
    card.classList.toggle('open', open);
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.querySelectorAll('[data-ppdf]').forEach(b => b.onclick = async () => {
    const c = list.find(k => k.id === b.dataset.pchild);
    const r = (await sb.from('daily_records').select('*').eq('id', b.dataset.ppdf).single()).data;
    if (!c || !r) return;
    setBusy(b, true);
    try { await staffNameMap(); const out = await buildReportPdf(c, r); toast(L2('تم تحميل ', 'Downloaded ') + out.name); }
    catch (e) { toast(L2('تعذر إنشاء PDF', 'PDF failed')); }
    setBusy(b, false);
  });
}

document.addEventListener('DOMContentLoaded', () => {});
boot();

/* ---------- browser only: no install, no service worker ---------- */
(function () {
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (rs) {
        rs.forEach(function (r) { try { if (r.update) r.update(); } catch (e) {} });
      }).catch(function () {});
    }
    if (window.caches && caches.keys) {
      caches.keys().then(function (ks) {
        ks.forEach(function (k) { try { caches.delete(k); } catch (e) {} });
      }).catch(function () {});
    }
  } catch (e) {}
})();
