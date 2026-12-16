/* Generates the placeholder artwork in assets/img. Replace these files (or use the admin panel) with real photos. */
import fs from 'node:fs';
const out = 'assets/img/';
const INK = '#10193F', BLUE = '#17329E', ORANGE = '#F04F0C';

/* ---- faculty: neutral silhouette on a flat tint ---- */
const tints = ['#DCE4FA', '#F9DFD0', '#E1EBDB', '#E9E2F4', '#F6ECCB', '#D5ECF2'];
tints.forEach((t, i) => {
  fs.writeFileSync(`${out}team-${i + 1}.svg`,
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><rect width="600" height="600" fill="${t}"/><circle cx="300" cy="238" r="94" fill="${BLUE}" fill-opacity=".78"/><path d="M92 600c0-132 88-210 208-210s208 78 208 210z" fill="${BLUE}" fill-opacity=".78"/></svg>\n`);
});

/* ---- courses: graph paper + one big glyph ---- */
const courses = {
  foundation: ['#E6ECFB', '6–8'],
  secondary: ['#F8E3D6', 'X'],
  science: ['#DCEFF2', 'E=mc²'],
  commerce: ['#F5EDCF', '₹'],
  arts: ['#EAE3F4', 'Aa'],
  entrance: ['#E1EBDB', '∑'],
  english: ['#FBE3E3', '“ ”'],
  tests: ['#E6ECFB', 'A+']
};
for (const [k, [bg, g]] of Object.entries(courses)) {
  fs.writeFileSync(`${out}course-${k}.svg`,
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600"><defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${INK}" stroke-opacity=".08" stroke-width="1.5"/></pattern></defs><rect width="960" height="600" fill="${bg}"/><rect width="960" height="600" fill="url(#g)"/><text x="480" y="372" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="${g.length > 3 ? 170 : 220}" font-weight="500" fill="${BLUE}">${g}</text><rect x="420" y="430" width="120" height="8" fill="${ORANGE}"/></svg>\n`);
}

/* ---- hero + about: ink graph with a curve ---- */
const curves = [
  'M0 700C180 700 240 330 460 330S720 600 900 470 1100 230 1200 210',
  'M0 560C200 560 300 700 500 600S760 250 960 300 1140 420 1200 380',
  'M0 640C160 480 300 260 520 320S800 640 1000 520 1160 300 1200 280'
];
curves.forEach((c, i) => {
  fs.writeFileSync(`${out}hero-${i + 1}.svg`,
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900"><defs><pattern id="g" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="2"/></pattern></defs><rect width="1200" height="900" fill="${INK}"/><rect width="1200" height="900" fill="url(#g)"/><path d="M120 120V780H1100" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><path d="${c}" transform="translate(0 40)" fill="none" stroke="${ORANGE}" stroke-width="9" stroke-linecap="round"/><circle cx="${[460, 500, 520][i]}" cy="${[370, 640, 360][i]}" r="16" fill="#fff"/><text x="120" y="840" font-family="Georgia,serif" font-size="44" font-style="italic" fill="#fff" fill-opacity=".8">ε</text></svg>\n`);
});
fs.writeFileSync(`${out}about.svg`,
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900"><defs><pattern id="g" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="${INK}" stroke-opacity=".08" stroke-width="2"/></pattern></defs><rect width="1200" height="900" fill="#E6ECFB"/><rect width="1200" height="900" fill="url(#g)"/><text x="600" y="520" text-anchor="middle" font-family="Georgia,serif" font-size="300" font-style="italic" fill="${BLUE}">ε</text><rect x="520" y="600" width="160" height="10" fill="${ORANGE}"/></svg>\n`);
console.log('placeholders written');
