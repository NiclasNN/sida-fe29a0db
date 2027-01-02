// Låser upp sidan med nyckeln i länken. Nyckeln stannar i webbläsaren: det som står efter # skickas aldrig till någon server.
const say = (text) => { const el = document.getElementById('text'); if (el) el.textContent = text; };
const store = {
  get() { try { return localStorage.getItem('nyckel'); } catch { return null; } },
  set(v) { try { localStorage.setItem('nyckel', v); } catch { /* Länken räcker ändå. */ } },
};
const wrong = (text) => Object.assign(new Error(text), { name: 'Nyckel' });
const code = /^#(?:[a-z]+\/)?([\w-]{43})$/.exec(location.hash)?.[1] ?? store.get();

async function unlock(key, name, data) {
  let plain;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12), additionalData: new TextEncoder().encode(name) }, key, data.slice(12));
  } catch {
    throw wrong('Länken gäller inte längre. Öppna den nya länken från plattformen.');
  }
  return new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
async function get(urls, options) {
  let last;
  for (const url of urls) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return await res.arrayBuffer();
      last = new Error(String(res.status));
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

async function start() {
  if (!code) return say('Öppna sidan med din egen länk.');
  const raw = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const app = await unlock(key, 'app', await get(['app.bin'], { cache: 'no-cache' }));
  const places = document.querySelector('meta[name="data"]').content.split(' ');
  window.hamta = async () => unlock(key, 'lage', await get(places, { cache: 'no-cache', headers: { accept: 'application/vnd.github.raw+json' } }));
  store.set(code);
  const page = /^#([a-z]+)/.exec(location.hash)?.[1] ?? 'hem';
  history.replaceState(null, '', `#${page}/${code}`);
  document.getElementById('start').textContent = app.css;
  document.body.innerHTML = app.html;
  await import(URL.createObjectURL(new Blob([app.js], { type: 'text/javascript' })));
}
start().catch((err) => say(err?.name === 'Nyckel' ? err.message : 'Kommer inte fram just nu. Kontrollera att du har internet och ladda om sidan.'));
