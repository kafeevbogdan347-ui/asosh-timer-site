// Собирает release.json: версию приложения и размеры файлов из релизов apk-latest / desktop-latest.
// Запускается из .github/workflows/release-info.yml с токеном GitHub (лимит 60 запросов в час
// на посетителя сайта не тратится, а из России api.github.com вообще может быть недоступен).
const REPO = 'kafeevbogdan347-ui/asosh-timer';
const VERSION_URL = `https://${REPO.split('/')[0]}.github.io/${REPO.split('/')[1]}/version.json`;
const OUT = 'release.json';

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'asosh-timer-site-release-info',
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function version() {
  try {
    const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { headers: { 'User-Agent': headers['User-Agent'] } });
    if (!res.ok) return '';
    const data = await res.json();
    return typeof data.version === 'string' ? data.version : '';
  } catch {
    return '';
  }
}

async function release(tag) {
  try {
    return await getJson(`https://api.github.com/repos/${REPO}/releases/tags/${tag}`);
  } catch (error) {
    console.error(`Не удалось получить релиз ${tag}: ${error.message}`);
    return null;
  }
}

const apk = await release('apk-latest');
const desktop = await release('desktop-latest');

const assets = {};
for (const rel of [apk, desktop]) {
  for (const asset of rel?.assets || []) {
    assets[asset.name] = { size: asset.size, at: asset.updated_at };
  }
}

if (!Object.keys(assets).length) {
  console.error('Релизы пустые — release.json не меняем, чтобы не показывать выдуманные цифры');
  process.exit(1);
}

const data = {
  version: await version(),
  updatedAt: new Date().toISOString(),
  assets,
};

const { writeFileSync } = await import('node:fs');
writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
console.log(`release.json: ${Object.keys(assets).length} файлов, версия ${data.version || '—'}`);
