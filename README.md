# Epsilon Academy website

Static site for Epsilon Academy, Dibrugarh. Every page is plain, pre-built HTML (so Google, WhatsApp and Facebook read the real content), styled with hand-written CSS plus compiled Tailwind, with vanilla JavaScript and GSAP (loaded from jsDelivr) for the motion. Hosted free on GitHub Pages. `admin.html` lets you edit the home slideshow, faculty, courses, testimonials, contact details and photos without touching code.

## 1. Put it on GitHub
1. Turn on two-factor authentication on your GitHub account.
2. New repository, e.g. `epsilon-academy`, **Public**, no README.
3. Click **uploading an existing file**, drag in **everything inside** this folder (including `.nojekyll`), **Commit changes**.
4. **Settings → Pages → Deploy from a branch → main → / (root)**. The site is live in about a minute at `https://YOUR-USERNAME.github.io/epsilon-academy/`.

### Hosting on Netlify instead
The pages are already built, so no build step is needed. `netlify.toml` sets **publish directory `.`** and an empty build command. If Netlify shows "Deploy directory 'dist' does not exist", set Site configuration → Build & deploy → Build settings: Build command empty, Publish directory `.` (the toml overrides the dashboard once it is in the repo).

With Netlify the admin lives at `https://YOUR-SITE.netlify.app/admin.html`. Sign in with `github-username/repository`. Each **Publish changes** makes one commit, and Netlify redeploys from it within a minute. This needs the Netlify site to be linked to the GitHub repository (Netlify → Project configuration → Build & deploy → Continuous deployment); a site made by dragging a folder into Netlify will not update from the admin.

### Handing the site to the real owner
Two separate things: the Netlify site and the GitHub repository.
1. **Netlify:** the owner creates their own Netlify account/team and adds you to it as Owner or Developer. In your team: Project configuration → General → Project information → **Transfer project**, pick their team. (You must be a Team Owner of yours and a member of theirs. Team settings → Access & security → *Transfer site settings* must be *Allowed*.) After the move, check Continuous deployment is still linked to the repo and re-link if needed.
2. **GitHub:** repository Settings → General → Danger zone → **Transfer ownership** to the owner's account. Then the owner makes a new fine-grained token for the admin (yours stops working).
3. Remove yourself from both, and the owner turns on two-factor on both accounts.

## 2. Finish SEO (one click)
Open `/admin.html`, sign in (below), and press **Publish changes** once. This fills in your website address, which switches on canonical links, the sitemap and social-share previews. If you later use your own domain, change **Website address** under *Contact & site* and publish again.
Then add the site to **Google Search Console** and submit `sitemap.xml`. Create a **Google Business Profile** for the centre: it matters most for "coaching in Dibrugarh" searches.

## 3. Admin panel
Create a fine-grained token: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained → only this repository → **Contents: Read and write** → 30–90 day expiry. Sign in with `username/epsilon-academy`, branch `main` and the token. Edit, then **Publish changes**: every page is rebuilt and committed in one step.
Security: no password exists in the files; GitHub checks your token. The token lives only in the open tab, and the panel signs out after 30 idle minutes. Every page has a Content Security Policy, all text is escaped, and the admin is `noindex`. Keep two-factor on and revoke the token if a device is lost.

## 4. Hero video and animation
The blurred background video is a dummy loop: `assets/video/success-loop.mp4` (poster: `assets/img/hero-poster.jpg`). Replace both files on GitHub with your own footage (a 6–10 second silent loop, 1280×720, under 3 MB; export the poster from a good frame). It is blurred and darkened by CSS, so students’ faces are never sharp. It pauses automatically for visitors who prefer reduced motion or data saving, and there is a pause button.
Animations (`js/motion.js`) use GSAP + ScrollTrigger from jsDelivr. If GSAP cannot load, or a visitor prefers reduced motion, the page just shows its final state. To host GSAP yourself, download `gsap.min.js` and `ScrollTrigger.min.js` into `js/` and change the two script lines in `js/render.js` (variable `GSAP`).

A small loader (logo and a progress bar, `.loader` in `css/site.css`) covers the page while the fonts and GSAP arrive, then fades out and the hero animation starts. It only exists when JavaScript is on, never waits more than about 3 seconds, and the page underneath is already complete HTML for Google.

## Posters (sliding notices) and the logo
- **Posters:** admin → **Posters**. Upload any picture (JPG, PNG, WebP, GIF, AVIF, BMP; anything up to 40 MB, it is shrunk automatically). It is shown whole inside a 16:9 frame with a blurred copy filling the sides, so tall or square posters are never cut off. Per slide you can add a heading, details, a small label and a button, or choose *Fill the frame* to crop instead. A slide with no picture becomes a text-only notice. Order = slide order; delete all slides to hide the section. The slider autoplays every 6 seconds, pauses on hover/focus/touch and has a pause button; it does not autoplay for visitors who prefer reduced motion.
- **Logo:** the round seal is `tools/logo-source.jpg`. To change it, replace that file and run `python3 tools/make-logo.py` (needs Pillow). It writes the header/loader/footer logos, favicon, app icons and `logo-512.png`; then `node tools/make-icons.mjs` rebuilds the social-share image. The header wordmark is *Epsilon* with the infinity sign from the logo as a superscript.

## 5. Before you launch (placeholders to replace)
- The three **Promotions** (notice board) are generic placeholders: edit them in admin → Promotions, with your real offers and dates. Delete all of them to hide the section.
- The three starter **Posters** are text-only notices (welcome, faculty, visit): replace them with your real posters. Faculty names, bios and photos, the three testimonials and the home photos are placeholders. Real photos: faculty 600×600, courses 960×600, slideshow 1200×900 (the admin crops them).
- Check **Timings** (it was a guess), add an **Email** if you have one, and fill **Opening hours for Google** (e.g. `Mo-Sa 07:00-19:00`).
- Only publish real testimonials, with permission.

## 6. Changing templates or styles (developers)
`data/site.json` holds the content; `js/render.js` builds the pages; `css/site.css` is the design; `css/tailwind.css` is generated. After editing templates or CSS run `npm install` then `node tools/build.mjs` (add `--site https://your-address/` to set the address). Browser baseline: current Chrome, Edge, Safari 16.4+, Firefox.
