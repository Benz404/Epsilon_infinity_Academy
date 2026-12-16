/* Makes the social-sharing image (og-cover.png). The logo and icon files come from tools/make-logo.py. Needs Playwright (dev only). */
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const logo = 'file://' + root + '/assets/img/logo-512.png';
const b = await chromium.launch();
async function shot(html, w, h, out, transparent) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  fs.writeFileSync(root + '/tools/_t.html', html);
  await p.goto('file://' + root + '/tools/_t.html'); await p.waitForTimeout(300);
  await p.screenshot({ path: root + '/assets/img/' + out, omitBackground: transparent }); await p.close();
}
const icon = (s, pad, bg) => `<body style="margin:0;width:${s}px;height:${s}px;background:${bg};display:grid;place-items:center"><img src="${logo}" style="width:${s - pad * 2}px"></body>`;
await shot(`<body style="margin:0;width:1200px;height:630px;background:#FAF7F0;font-family:Georgia,serif;color:#10193F;display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;position:relative">
<div style="position:absolute;inset:0;background:repeating-linear-gradient(to bottom,transparent 0 47px,#E2DCCB 47px 48px);opacity:.7"></div>
<img src="${logo}" style="width:300px;position:relative;border-radius:50%;box-shadow:0 2px 0 rgb(16 25 63 / .12)"><div style="position:relative"><div style="width:64px;height:6px;background:#F04F0C;margin-bottom:28px"></div>
<div style="font-size:92px;line-height:1.02;letter-spacing:-2px">Epsilon<sup style="color:#F04F0C;font-size:.7em;vertical-align:.45em">&infin;</sup> <i style="color:#17329E">Academy</i></div>
<div style="font-size:38px;margin-top:24px;color:#3D4568">Every solution under one roof.</div>
<div style="font:600 24px/1 sans-serif;letter-spacing:4px;margin-top:36px;color:#17329E">SEBA · CBSE · AHSEC · DIBRUGARH</div></div></body>`, 1200, 630, 'og-cover.png');
fs.rmSync(root + '/tools/_t.html'); await b.close(); console.log('icons done');
