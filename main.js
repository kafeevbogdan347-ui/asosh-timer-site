// Кнопки скачивания: подставляем ссылки из LINKS или показываем «скоро»
document.querySelectorAll('[data-link]').forEach((el) => {
  const url = (window.LINKS || {})[el.dataset.link];
  if (url) {
    el.href = url;
    if (el.dataset.link !== 'app') el.setAttribute('download', url.split('/').pop());
  } else if (el.dataset.soon) {
    el.textContent = el.dataset.soon;
    el.classList.add('is-soon');
    el.setAttribute('aria-disabled', 'true');
  }
});

// Версия, размер и дата файлов для скачивания. Сами файлы пересобираются при каждом изменении
// приложения (apk.yml и desktop.yml в репозитории asosh-timer), а ссылки ведут на «последнюю сборку» —
// здесь только подписи, чтобы на сайте всегда были свежие цифры без ручных правок.
(function initReleaseInfo() {
  // GitHub API отдаёт всего 60 запросов в час на IP, а из мобильных сетей и школ он часто
  // отвечает 403 — поэтому размеры и даты берём из своего release.json. Его обновляет
  // .github/workflows/release-info.yml (раз в сутки и вручную), а API остаётся запасным путём.
  const API = 'https://api.github.com/repos/kafeevbogdan347-ui/asosh-timer/releases/tags/';
  const LOCAL = 'release.json';
  const VERSION_URL = 'https://kafeevbogdan347-ui.github.io/asosh-timer/version.json';
  const CACHE_KEY = 'asosh_site_release_v3';
  const CACHE_MS = 30 * 60 * 1000;
  const FILES = { apk: 'asosh-timer.apk', win: 'asosh-timer-win-x64.exe', mac: 'asosh-timer-mac-arm64.dmg', macIntel: 'asosh-timer-mac-x64.dmg', linux: 'asosh-timer-linux-x86_64.AppImage', linuxDeb: 'asosh-timer-linux-amd64.deb' };
  const mb = (bytes) =>
    (bytes / 1048576).toLocaleString('ru-RU', { maximumFractionDigits: bytes < 10 * 1048576 ? 1 : 0 }) + '\u00a0МБ';
  const day = (iso) =>
    new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Asia/Yekaterinburg' });
  const get = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  const readCache = () => {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      return cached && Date.now() - cached.at < CACHE_MS ? cached : null;
    } catch {
      return null;
    }
  };
  const writeCache = (data) => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...data, at: Date.now() })); } catch {}
  };

  async function fromLocal() {
    const data = await get(`${LOCAL}?t=${Math.floor(Date.now() / 300000)}`);
    if (!data || !data.assets || !Object.keys(data.assets).length) return null;
    return { version: data.version || '', assets: data.assets, at: Date.now() };
  }

  async function fromApi() {
    const [ver, apk, desktop] = await Promise.all([
      get(`${VERSION_URL}?t=${Date.now()}`),
      get(API + 'apk-latest'),
      get(API + 'desktop-latest'),
    ]);
    const assets = {};
    for (const rel of [apk, desktop]) for (const a of rel?.assets || []) assets[a.name] = { size: a.size, at: a.updated_at };
    if (!Object.keys(assets).length) return null;
    return { version: ver?.version || '', assets, at: Date.now() };
  }

  async function load() {
    const local = await fromLocal();
    if (local) {
      writeCache(local);
      return local;
    }
    const cached = readCache();
    if (cached) return cached;
    const remote = await fromApi();
    if (remote) writeCache(remote);
    return remote;
  }

  load().then((data) => {
    if (!data) return;
    const { version, assets } = data;
    if (version) document.querySelectorAll('[data-site-version]').forEach(el => { el.textContent = `АСОШ №2 · веб ${version}`; });
    document.querySelectorAll('[data-link][data-size]').forEach((el) => {
      const a = assets[FILES[el.dataset.link]];
      if (!a || !a.size) return;
      const label = el.dataset.label || el.textContent.replace(/\s*·\s*[\d\s.,]+\s*МБ\s*$/u, '').trim();
      el.dataset.label = label;
      const fileVersion = typeof a.version === 'string' && /^v?\d+\.\d+(?:\.\d+)?$/.test(a.version) ? ` · ${a.version}` : '';
      el.textContent = `${label}${fileVersion} · ${mb(a.size)}`;
    });
    const apk = assets[FILES.apk];
    const apkMeta = document.getElementById('apk-meta');
    if (apk && apkMeta) {
      const verified = typeof apk.version === 'string' && /^v?\d+\.\d+(?:\.\d+)?$/.test(apk.version);
      apkMeta.textContent = `${verified ? `Версия ${apk.version} · ` : 'Версия файла не проверена · '}файл обновлён ${day(apk.at)}.`;
    }
    const deskMeta = document.getElementById('desktop-meta');
    if (deskMeta) deskMeta.textContent = 'Версии установщиков могут отличаться от веб-версии. Если версия подтверждена в пакете, она указана рядом с кнопкой.';
  });
})();

// Детали iPhone поверх скриншотов: Dynamic Island, строка состояния и полоска «домой»
const STATUS_ICONS =
  '<svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>' +
  '<svg viewBox="0 0 16 12" aria-hidden="true"><path fill="currentColor" d="M8 2.2c2.4 0 4.6.9 6.3 2.5l1.3-1.3A10.8 10.8 0 0 0 8 .3 10.8 10.8 0 0 0 .4 3.4l1.3 1.3A9 9 0 0 1 8 2.2zm0 3.7c1.4 0 2.7.5 3.7 1.4L13 6a7.3 7.3 0 0 0-10 0l1.3 1.3c1-.9 2.3-1.4 3.7-1.4zm0 3.6c-.6 0-1.2.2-1.6.6L8 11.7l1.6-1.6c-.4-.4-1-.6-1.6-.6z"/></svg>' +
  '<svg viewBox="0 0 27 12" aria-hidden="true"><rect x=".5" y=".5" width="23" height="11" rx="3.2" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor"/><path d="M25 4v4c.8-.3 1.3-1.1 1.3-2S25.8 4.3 25 4z" fill="currentColor" opacity=".5"/></svg>';
document.querySelectorAll('.iphone').forEach((el) => {
  el.insertAdjacentHTML(
    'beforeend',
    `<i class="island" aria-hidden="true"></i><div class="sb" aria-hidden="true"><span>9:41</span><span class="sb-icons">${STATUS_ICONS}</span></div><i class="home-bar" aria-hidden="true"></i>`
  );
});

// Плавное появление блоков при прокрутке
const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-visible');
        io.unobserve(e.target);
      });
    },
    { rootMargin: '0px 0px -8% 0px' }
  );
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

// Живой таймер звонков (1 смена) по времени Аргаяша
const BELLS = [
  ['08:00', '08:40'],
  ['08:45', '09:25'],
  ['09:35', '10:15'],
  ['10:25', '11:05'],
  ['11:15', '11:55'],
  ['12:05', '12:45'],
];
const SUBJECTS = ['Алгебра', 'Русский язык', 'Физика', 'История', 'Английский', 'Физкультура'];
// Четверти как в приложении: между ними — каникулы.
// Даты заданы для 2026/27 учебного года; для следующих лет сдвигаем их на нужное
// число лет, чтобы демо на сайте не «застряло» в лете навсегда.
const QUARTERS_BASE = [
  ['2026-09-01', '2026-10-30'],
  ['2026-11-09', '2026-12-30'],
  ['2027-01-11', '2027-03-20'],
  ['2027-03-29', '2027-05-28'],
];
const shiftDate = (iso, years) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y + years}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
function quartersForDate(date) {
  const academicStart = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) >= 8 ? 0 : 1);
  const shift = academicStart - 2026;
  return shift === 0 ? QUARTERS_BASE : QUARTERS_BASE.map(([s, e]) => [shiftDate(s, shift), shiftDate(e, shift)]);
}

// Как в приложении: отсчёт до звонка идёт на минуту вперёд (показывает 45 минут, когда осталось 46)
const BELL_SHIFT_SEC = 60;
// Праздники и перенесённые выходные — как в приложении (src/data/constants.ts)
const HOLIDAYS_MD = ['11-04', '02-23', '03-08', '05-01', '05-09'];
const EXTRA_DAYS_OFF = ['2027-02-22', '2027-05-03', '2027-05-10', '2027-11-05'];
const isHoliday = (date) => HOLIDAYS_MD.includes(date.slice(5)) || EXTRA_DAYS_OFF.includes(date);

const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function argayashNow() {
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Yekaterinburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return {
    weekday: (get('weekday') || '').toLowerCase().replace(/\./g, ''),
    date: `${get('year')}-${get('month')}-${get('day')}`,
    sec: Number(get('hour')) * 3600 + Number(get('minute')) * 60 + Number(get('second')),
  };
}

const pad = (n) => String(n).padStart(2, '0');
const fmt = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const dayWord = (n) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'день';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'дня';
  return 'дней';
};
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

const els = {
  clock: document.getElementById('demo-clock'),
  label: document.getElementById('demo-label'),
  timer: document.getElementById('demo-timer'),
  fill: document.getElementById('demo-fill'),
  sub: document.getElementById('demo-sub'),
  lessons: document.getElementById('demo-lessons'),
};

let lastNow = null;
function renderLessons(activeIndex, sec) {
  if (activeIndex === lastNow) return;
  lastNow = activeIndex;
  els.lessons.innerHTML = BELLS.map(([start, end], i) => {
    const done = sec >= toMin(end) * 60;
    const cls = i === activeIndex ? 'now' : done ? 'done' : '';
    return `<li class="${cls}"><b>${i + 1}. ${SUBJECTS[i]}</b><span>${start}–${end}</span></li>`;
  }).join('');
}

function show(label, timer, fill, sub, word = false) {
  els.label.textContent = label;
  els.timer.textContent = timer;
  // Слова шире цифр — для них шрифт поменьше, чтобы не вылезали из телефона
  els.timer.classList.toggle('timer-word', word);
  els.fill.style.width = `${fill}%`;
  els.sub.textContent = sub;
}

function tick() {
  const { weekday, date, sec: realSec } = argayashNow();
  els.clock.textContent = fmt(Math.floor(realSec / 60));
  const sec = realSec + BELL_SHIFT_SEC;

  const quarters = quartersForDate(date);
  const inQuarter = quarters.some(([s, e]) => date >= s && date <= e);
  if (!inQuarter) {
    const next = quarters.find(([s]) => s > date);
    const left = next ? daysBetween(date, next[0]) : 0;
    show('Сейчас', 'Каникулы', 0, next ? `До учёбы ${left} ${dayWord(left)} — отдыхай` : 'Лето! Отдыхай', true);
    renderLessons('off', 0);
    return;
  }
  // Пятидневка: суббота и воскресенье — выходные
  if (weekday === 'сб' || weekday === 'вс') {
    show('Сегодня', 'Выходной', 0, 'Уроков нет — отдыхай', true);
    renderLessons('off', 0);
    return;
  }
  if (isHoliday(date)) {
    show('Сегодня', 'Праздник', 0, 'Уроков нет — отдыхай', true);
    renderLessons('off', 0);
    return;
  }

  const first = toMin(BELLS[0][0]) * 60;
  const last = toMin(BELLS[BELLS.length - 1][1]) * 60;

  if (sec < first) {
    // Ночью таймер на 7 часов вперёд выглядит странно — показываем время начала
    if (first - sec > 3600) show('Уроки начнутся', BELLS[0][0], 0, 'Выспись как следует');
    else show('До первого урока', fmt(first - sec), 0, `Начало в ${BELLS[0][0]}`);
    renderLessons(-1, sec);
    return;
  }
  if (sec >= last) {
    show('Уроки закончились', '✓', 100, 'Не забудь про домашку');
    renderLessons(-3, sec);
    return;
  }

  for (let i = 0; i < BELLS.length; i++) {
    const start = toMin(BELLS[i][0]) * 60;
    const end = toMin(BELLS[i][1]) * 60;
    if (sec >= start && sec < end) {
      show('До звонка с урока', fmt(end - sec), ((sec - start) / (end - start)) * 100, `Идёт ${i + 1} урок · ${SUBJECTS[i]}`);
      renderLessons(i, sec);
      return;
    }
    const next = BELLS[i + 1] && toMin(BELLS[i + 1][0]) * 60;
    if (next && sec >= end && sec < next) {
      show('Перемена', fmt(next - sec), ((sec - end) / (next - end)) * 100, `Дальше ${i + 2} урок · ${SUBJECTS[i + 1]}`);
      renderLessons(-4 - i, sec);
      return;
    }
  }
}

if (els.clock && els.lessons) {
  tick();
  setInterval(tick, 1000);
}


// Глобальная заглушка сайта (управляется из Панели разработчика АСОШ Таймера)
(function initSiteMaintenanceStub() {
  const CFG_KEY = "asosh_site_fb_cfg_v1";
  const TOKEN_KEY = "asosh_site_fb_tok_v1";
  let stubEl = null;

  function renderStub(closed) {
    if (closed) {
      if (stubEl) return;
      stubEl = document.createElement("div");
      stubEl.id = "asosh-maintenance-stub";
      stubEl.style.cssText = "position:fixed;inset:0;z-index:999999;background:#020617;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:system-ui,-apple-system,sans-serif;";
      stubEl.innerHTML = `
        <div style="max-width:440px;width:100%;background:rgba(15,23,42,0.95);border:1px solid rgba(239,68,68,0.4);border-radius:24px;padding:32px 24px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.7);">
          <div style="width:64px;height:64px;margin:0 auto 20px;border-radius:16px;background:rgba(239,68,68,0.15);border:1px solid rgba(248,113,113,0.4);display:flex;align-items:center;justify-content:center;font-size:30px;">🛠️</div>
          <h1 style="margin:0 0 12px;font-size:22px;font-weight:900;line-height:1.35;color:#fff;">АСОШ Таймер временно недоступен. Попробуйте позже.</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:rgba(255,255,255,0.65);">На серверах проводятся технические работы. Пока сервера стоят, вы можете пользоваться оффлайн-расписанием и играми.</p><a href="https://kafeevbogdan347-ui.github.io/asosh-timer/" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 20px;border-radius:14px;background:rgba(6,182,212,0.2);border:1px solid rgba(34,211,238,0.45);color:#a5f3fc;font-weight:800;font-size:13px;text-decoration:none;">📅 Открыть расписание и игры (оффлайн)</a>
        </div>
      `;
      document.body.appendChild(stubEl);
      document.body.style.overflow = "hidden";
    } else if (stubEl) {
      stubEl.remove();
      stubEl = null;
      document.body.style.overflow = "";
    }
  }

  const APP_URL = "https://kafeevbogdan347-ui.github.io/asosh-timer/";
  const DB_RE = /https:\/\/[a-z0-9-]+-default-rtdb\.[a-z0-9.-]+\.(?:firebaseio\.com|firebasedatabase\.app)/i;
  const CFG_TTL_MS = 6 * 60 * 60 * 1000;
  const saveCfg = (dbUrl) => {
    const cfg = { dbUrl, cachedAt: Date.now() };
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
    return cfg;
  };

  // Адрес базы: 1) кэш, 2) site-config.json, который кладёт сборка приложения,
  // 3) запасной путь — поиск адреса в JS-файлах приложения (все файлы со страницы, а не первый)
  async function getFbConfig(forceRefresh = false) {
    try {
      const cached = JSON.parse(localStorage.getItem(CFG_KEY) || "null");
      if (!forceRefresh && cached && DB_RE.test(cached.dbUrl || '') && Number.isFinite(cached.cachedAt) && Date.now() - cached.cachedAt < CFG_TTL_MS) return cached;
    } catch {}
    try {
      const res = await fetch(APP_URL + "site-config.json?t=" + Math.floor(Date.now() / 3600000), { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data.dbUrl === "string" && DB_RE.test(data.dbUrl)) return saveCfg(data.dbUrl.match(DB_RE)[0]);
      }
    } catch {}
    try {
      const html = await fetch(APP_URL, { cache: "no-store" }).then((r) => r.text());
      const scripts = [...html.matchAll(/src="(\/asosh-timer\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
      for (const src of scripts) {
        const js = await fetch("https://kafeevbogdan347-ui.github.io" + src).then((r) => r.text());
        const db = js.match(DB_RE);
        if (db) return saveCfg(db[0]);
      }
    } catch {}
    return null;
  }

  // Флаг asosh_config/siteClosed читается без входа: анонимный аккаунт Firebase посетителю сайта не нужен
  async function checkSiteClosed() {
    if (document.visibilityState === "hidden") return;
    try {
      const cfg = await getFbConfig();
      if (!cfg) return;
      const res = await fetch(cfg.dbUrl + "/asosh_config/siteClosed.json", { cache: "no-store" });
      if (!res.ok) {
        try { localStorage.removeItem(CFG_KEY); } catch {}
        return;
      }
      renderStub((await res.json()) === true);
    } catch {}
  }

  try { localStorage.removeItem(TOKEN_KEY); } catch {}
  checkSiteClosed();
  setInterval(checkSiteClosed, 60000);
  document.addEventListener("visibilitychange", checkSiteClosed);
})();
