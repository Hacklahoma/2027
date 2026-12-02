// Record the city's build-in frame by frame (needs ?cityrec in the page).
// node rec.mjs '{"w":1920,"h":1080,"dpr":1,"mobile":false,"out":"dir","seconds":9,"playAt":0.8,"offset":40}'
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const o = JSON.parse(process.argv[2]);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'rec-prof-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`,
  '--use-angle=metal', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
});
try {
  let ver;
  for (let k = 0; k < 200; k++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await sleep(150); } }
  ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result); } };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => send(m, p, s);
  await S('Page.enable'); await S('Runtime.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: o.w, height: o.h, deviceScaleFactor: o.dpr || 1, mobile: !!o.mobile });
  if (o.mobile) await S('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await S('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('hk27-preview','2e5335b960bc215d86a3bb30d8478f4cef5c9117978ccbc63baf7fed6fa43103')}catch(e){}` });
  const ev = async (expr) => (await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.value;
  await S('Page.navigate', { url: 'http://localhost:5182/preview/?cityrec' });
  await sleep(4000);
  // a clean frame: no nav bar or badge over the scene; scroll so the call to action sits at the top
  await ev(`(()=>{const st=document.createElement('style');st.textContent='.nav,.mlh-badge{display:none!important}';document.head.appendChild(st);
    const e=document.querySelector('.closing'); window.scrollTo(0, scrollY + e.getBoundingClientRect().top + ${o.offset || 0}); return scrollY;})()`);
  // wait for the scene to be up and its fade-in (and the heading's) to finish
  await ev(`new Promise(r=>{const t=()=>{ if(window.__cityRec && document.querySelector('.city').classList.contains('live')) r(1); else setTimeout(t,100)}; t();})`);
  await sleep(2600);
  await ev(`window.__cityRec.play(${o.playAt ?? 0.8})`);
  mkdirSync(o.out, { recursive: true });
  const n = Math.round((o.seconds || 9) * 30);
  for (let i = 0; i < n; i++) {
    await ev(`window.__cityRec.frame(${i / 30})`);
    const { data } = await S('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
    writeFileSync(join(o.out, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
  }
  console.log('recorded', n, 'frames to', o.out);
} catch (e) { console.error('ERR', e.message); }
finally { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); }
process.exit(0);
