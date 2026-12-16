/* Rebuilds the static website from data/site.json.
     node tools/build.mjs                      -> writes every .html page, robots.txt, sitemap.xml, css/tailwind.css
     node tools/build.mjs --site https://x.in/ -> same, but sets the public address (canonical links, sitemap, previews)
   You only need this if you change the templates (js/render.js) or the styles. Content edits made in
   admin.html rebuild the pages automatically. Requires Node 18+ and `npm install` (tailwindcss, esbuild). */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const R = require(path.join(root, 'js/render.js'));

const siteArg = process.argv.indexOf('--site');
const data = JSON.parse(await fs.readFile(path.join(root, 'data/site.json'), 'utf8'));
if (siteArg > -1) data.siteUrl = process.argv[siteArg + 1];

/* 1. the inline-script hash in the Content Security Policy must match the inline script */
const expected = 'sha256-' + crypto.createHash('sha256').update(R.BOOT).digest('base64');
const sample = R.renderSite(data)['index.html'];
if (!sample.includes(expected)) throw new Error('CSP hash in js/render.js is out of date. It should be ' + expected);

/* 2. pages */
const files = R.renderSite(data, { date: new Date().toISOString().slice(0, 10) });
for (const [name, text] of Object.entries(files)) await fs.writeFile(path.join(root, name), text);
if (!files['sitemap.xml']) await fs.rm(path.join(root, 'sitemap.xml'), { force: true });
console.log('pages:', Object.keys(files).join(', '));

/* 3. Tailwind: compile only the utilities the pages actually use */
const { compile } = await import('tailwindcss');
const twDir = path.dirname(require.resolve('tailwindcss/package.json'));
const input = `@layer theme, base, components, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(utilities);`;
const compiler = await compile(input, {
  base: twDir,
  loadStylesheet: async (id, base) => {
    const file = id.startsWith('tailwindcss/') ? path.join(twDir, id.slice('tailwindcss/'.length)) : path.resolve(base, id);
    return { path: file, base: path.dirname(file), content: await fs.readFile(file, 'utf8') };
  }
});
const tokens = new Set();
for (const text of [...Object.values(files), await fs.readFile(path.join(root, 'js/site.js'), 'utf8')]) {
  for (const t of text.split(/[\s"'`<>=]+/)) if (t) tokens.add(t);
}
let css = compiler.build([...tokens]);
try {
  const esbuild = await import('esbuild');
  css = (await esbuild.transform(css, { loader: 'css', minify: true })).code;
} catch { /* esbuild is optional: the CSS is simply left unminified */ }
await fs.writeFile(path.join(root, 'css/tailwind.css'), css);
console.log('css/tailwind.css', (css.length / 1024).toFixed(1) + ' KB');
