#!/usr/bin/env node
/*
 * BISCS Tools — static page generator.
 *
 *   node scripts/build.mjs
 *
 * Reads assets/js/registry.js and writes:
 *   index.html, tools/<id>/index.html, category/<id>/index.html,
 *   about/, contact/, privacy/, terms/, 404.html, sitemap.xml, robots.txt
 *
 * Pages are plain HTML (good for SEO and AdSense); tool UIs are rendered by
 * assets/js/tools/*.js in the browser. Re-run after editing the registry.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { TOOLS, CATEGORIES } = require(path.join(ROOT, 'assets/js/registry.js'));
const ICONS = require(path.join(ROOT, 'assets/js/icons.js'));

// ------------------------------------------------------------------ config
const SITE = {
  name: 'BISCS India',
  url: 'https://biscsindia.com',
  email: 'info@biscsindia.com',
  socials: [
    { name: 'LinkedIn', icon: 'linkedin', url: 'https://www.linkedin.com/in/biscs-india-7a0ab03a6' },
    { name: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com/share/1PyhN1vLey/' },
    { name: 'Instagram', icon: 'instagram', url: 'https://www.instagram.com/biscsindia/' }
  ],
  published: '2026-11-02',
  // How the number of tools is shown to visitors (keeps working as tools are added).
  toolsLabel: '100+',
  // Last significant update of tool/category pages (sitemap <lastmod>). Bump when tools change.
  updated: '2026-12-07',
  // IndexNow key (Bing, Yandex, Seznam…): served as /<key>.txt so search engines can verify pings.
  indexNowKey: 'a6d492ae7ff0369fd61ebfae366f2200',
  /*
   * Google AdSense. Paste your publisher ID (from AdSense → Account →
   * Account information), e.g. 'ca-pub-1234567890123456', then rebuild.
   * With only `client` set, Auto ads work and Google picks placements.
   * To use fixed placements as well, create "Display" ad units in AdSense and
   * paste each unit's data-ad-slot number below.
   */
  adsense: {
    client: 'ca-pub-9359278521160680',
    slots: { 'tool-top': '', 'tool-side': '', 'article-top': '', 'article-end': '' }
  },
  address: { locality: 'Kolkata', region: 'West Bengal', postalCode: '700026', country: 'IN', countryName: 'India' },
  year: new Date().getFullYear(),
  version: '' // cache-buster for CSS/JS, set from asset contents below
};

// Content hash of all CSS/JS so browsers refetch only when assets change.
{
  const h = crypto.createHash('sha1');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') walk(p); } else if (/\.(css|js)$/.test(e.name)) h.update(fs.readFileSync(p));
  });
  walk(path.join(ROOT, 'assets'));
  SITE.version = h.digest('hex').slice(0, 10);
}

// ----------------------------------------------------------------- helpers
/** Trim text to at most `max` characters at a word boundary (meta descriptions). */
const clip = (str, max = 160) => {
  const t = String(str).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…';
};
/** An AdSense unit for a named placement, or an empty (hidden) slot. */
function adSlot(name) {
  const { client, slots } = SITE.adsense;
  const id = slots[name];
  if (!client || !id) return `<div class="ad-slot" data-ad="${name}"></div>`;
  return `<div class="ad-slot ad-on" data-ad="${name}"><span class="ad-label">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="${client}" data-ad-slot="${id}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
}
const ORG_ID = SITE.url + '/#organization';
const ORG = {
  '@context': 'https://schema.org', '@type': 'Organization', '@id': ORG_ID, name: SITE.name,
  alternateName: ['BISCS', 'biscsindia.com'], url: SITE.url + '/',
  logo: { '@type': 'ImageObject', url: SITE.url + '/assets/img/icon-512.png', width: 512, height: 512 },
  email: SITE.email,
  description: 'BISCS India builds free, private, browser-based tools for PDFs, finance and GST, images, AI photo editing, video, office work, design and SEO, made in Kolkata.',
  address: {
    '@type': 'PostalAddress', addressLocality: 'Kolkata', addressRegion: 'West Bengal',
    postalCode: '700026', addressCountry: 'IN'
  },
  areaServed: 'IN',
  knowsAbout: ['PDF editing', 'GST', 'Income tax calculation', 'Image editing', 'Search engine optimisation', 'Generative engine optimisation', 'Office productivity'],
  sameAs: SITE.socials.map((x) => x.url),
  contactPoint: { '@type': 'ContactPoint', email: 'info@biscsindia.com', contactType: 'customer support', areaServed: 'IN', availableLanguage: ['English', 'Hindi', 'Bengali'] }
};
const addressLine = () => `${SITE.address.locality}, ${SITE.address.region}, ${SITE.address.countryName} ${SITE.address.postalCode}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkles}</svg>`;
const cat = (id) => CATEGORIES.find((c) => c.id === id);

/** Share row: native share sheet where the browser has one, popular apps, e-mail and copy link. */
function shareBar(url, title, text, label = 'Share') {
  const u = encodeURIComponent(url), t = encodeURIComponent(title), msg = encodeURIComponent(`${text} ${url}`);
  const nets = [
    ['WhatsApp', 'message-circle', '#25D366', `https://wa.me/?text=${msg}`],
    ['Telegram', 'send', '#229ED9', `https://t.me/share/url?url=${u}&text=${encodeURIComponent(text)}`],
    ['Facebook', 'facebook', '#1877F2', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['X', 'twitter', '#111111', `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(text)}`],
    ['LinkedIn', 'linkedin', '#0A66C2', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ['Email', 'mail', '#64748B', `mailto:?subject=${t}&body=${msg}`]
  ];
  return `<div class="share-bar" data-share data-url="${esc(url)}" data-title="${esc(title)}" data-text="${esc(text)}">
  <span class="share-label">${esc(label)}</span>
  <button class="share-btn share-native" type="button" data-share-native hidden>${icon('share-2')}<span>Share</span></button>
  ${nets.map(([n, ic, col, href]) => `<a class="share-btn" style="--s:${col}" href="${esc(href)}"${n === 'Email' ? '' : ' target="_blank" rel="noopener nofollow"'} aria-label="Share on ${n}" title="Share on ${n}">${icon(ic)}<span class="share-name">${n}</span></a>`).join('')}
  <button class="share-btn" type="button" data-share-copy aria-label="Copy link" title="Copy link">${icon('link')}<span class="share-name">Copy link</span></button>
</div>`;
}
const toolsIn = (id) => TOOLS.filter((t) => t.cat === id);
const fileFor = (t) => t.file || t.cat;

function write(rel, content) {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function toolCard(t, base, extra = '') {
  const c = cat(t.cat);
  return `<a class="tool-card${extra}" href="${base}tools/${t.id}/" data-id="${t.id}" data-cat="${t.cat}" style="--c:${c.color}">
  <span class="tool-icon">${icon(t.icon)}</span>
  <h3>${esc(t.name)}</h3>
  <p>${esc(t.desc)}</p>
  <span class="go">${icon('arrow-right')}</span>
</a>`;
}

function miniLink(t, base) {
  return `<a href="${base}tools/${t.id}/"><span class="mi" style="background:${cat(t.cat).color}">${icon(t.icon)}</span>${esc(t.name)}</a>`;
}

// ------------------------------------------------------------------ layout
function layout({ base, title, description, canonical, body, scripts = '', active = '', jsonld = [], extraHead = '', ogType = 'website', noindex = false, keywords = '' }) {
  const nav = [
    ['pdf', 'PDF Tools'], ['finance', 'Finance'],
    ['ai', 'AI Photo'], ['social-video', 'YouTube'], ['video', 'Video'], ['office', 'Office'], ['seo', 'SEO']
  ];
  const navLinks = nav.map(([id, label]) =>
    `<a href="${base}category/${id}/"${active === id ? ' aria-current="page"' : ''}>${label}</a>`).join('')
    .replace('PDF Tools</a>', `PDF Tools</a><a href="${base}tools/file-converter/"${active === 'convert' ? ' aria-current="page"' : ''}>Convert</a>`) +
    `<a href="${base}blog/"${active === 'blog' ? ' aria-current="page"' : ''}>Blog</a>`;
  const mobileLinks = `<a href="${base}tools/file-converter/"><span class="mi" style="background:#4f46e5;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:#fff">${icon('arrow-left-right')}</span>File Converter</a>` + CATEGORIES.map((c) =>
    `<a href="${base}category/${c.id}/"><span class="mi" style="background:${c.color};width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:#fff">${icon(c.icon)}</span>${esc(c.name)}</a>`).join('') +
    `<a href="${base}blog/"><span class="mi" style="background:#334155;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:#fff">${icon('newspaper')}</span>Blog &amp; Guides</a>`;
  const footCols = [
    ['PDF Tools', toolsIn('pdf').slice(0, 7)],
    ['Finance', toolsIn('finance').slice(0, 7)],
    ['Popular', ['word-counter', 'image-compressor', 'qr-code-generator', 'invoice-generator', 'json-formatter', 'age-calculator', 'password-generator'].map((id) => TOOLS.find((t) => t.id === id))]
  ];
  return `<!doctype html>
<html lang="en-IN" data-base="${base}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}">
<link rel="canonical" href="${SITE.url}${canonical}">
<link rel="alternate" hreflang="en-IN" href="${SITE.url}${canonical}">
<link rel="alternate" hreflang="x-default" href="${SITE.url}${canonical}">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="en_IN">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE.url}${canonical}">
<meta property="og:image" content="${SITE.url}/assets/img/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SITE.name)}: ${SITE.toolsLabel} free online tools">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE.url}/assets/img/og.png">
<meta name="theme-color" content="#4f46e5">
<link rel="icon" href="${base}favicon.ico" sizes="48x48">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${base}favicon-96x96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<meta name="application-name" content="${esc(SITE.name)}">
<meta name="apple-mobile-web-app-title" content="BISCS Tools">
<link rel="manifest" href="${base}site.webmanifest">${SITE.adsense.client ? `
<meta name="google-adsense-account" content="${SITE.adsense.client}">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE.adsense.client}" crossorigin="anonymous"></script>` : ''}
<link rel="alternate" type="application/rss+xml" title="${esc(SITE.name)} Blog" href="${base}blog/feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<noscript><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet"></noscript>
<link rel="stylesheet" href="${base}assets/css/site.css?v=${SITE.version}">
<script>document.documentElement.classList.add('js');try{var t=localStorage.getItem('bt-theme');if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
${keywords ? `<meta name="keywords" content="${esc(keywords)}">\n` : ''}${extraHead}
</head>
<body>
<a class="sr-only" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container">
    <div class="bar">
      <a class="logo" href="${base}" aria-label="${esc(SITE.name)} home"><span class="logo-mark">${icon('zap')}</span><span>BISCS <em>India</em></span></a>
      <nav class="nav" aria-label="Main">${navLinks}</nav>
      <div class="header-actions">
        <button class="search-trigger" data-search-open type="button">${icon('search')}<span>Search tools…</span><kbd>Ctrl K</kbd></button>
        <button class="icon-btn search-trigger-mobile" data-search-open type="button" aria-label="Search tools">${icon('search')}</button>
        <button class="icon-btn" data-theme-toggle type="button" aria-label="Toggle dark mode">${icon('moon')}</button>
        <button class="icon-btn menu-btn" data-menu-toggle type="button" aria-label="Menu" aria-controls="mobile-nav" aria-expanded="false">${icon('menu')}</button>
      </div>
    </div>
    <nav class="mobile-nav" id="mobile-nav" aria-label="Menu">
      <div class="mn-actions">
        <button class="btn btn-sm" data-search-open type="button">${icon('search')} Search tools</button>
        <button class="btn btn-sm" data-theme-toggle type="button">${icon('moon')} Dark mode</button>
      </div>
      ${mobileLinks}
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <a class="logo" href="${base}"><span class="logo-mark">${icon('zap')}</span><span>BISCS <em>India</em></span></a>
        <p>${SITE.toolsLabel} free tools for PDFs, money, text, images and code. Everything runs in your browser, so your files never leave your device.</p>
        <address class="footer-contact">
          <a href="mailto:${SITE.email}">${icon('mail')} ${SITE.email}</a>
          <span>${icon('map-pin')} ${esc(addressLine())}</span>
        </address>
        <div class="socials">${SITE.socials.map((x) => `<a href="${x.url}" target="_blank" rel="noopener me" aria-label="BISCS India on ${x.name}" title="${x.name}">${icon(x.icon)}</a>`).join('')}</div>
      </div>
      ${footCols.map(([h, list]) => `<div><h2>${h}</h2><ul>${list.map((t) => `<li><a href="${base}tools/${t.id}/">${esc(t.name)}</a></li>`).join('')}</ul></div>`).join('')}
      <div><h2>Company</h2><ul>
        <li><a href="${base}about/">About</a></li>
        <li><a href="${base}blog/">Blog &amp; Guides</a></li>
        <li><a href="${base}contact/">Contact</a></li>
        <li><a href="${base}privacy/">Privacy Policy</a></li>
        <li><a href="${base}terms/">Terms of Use</a></li>
        <li><a href="${base}sitemap/">Sitemap</a></li>
        <li><a href="https://www.domebox.in" target="_blank" rel="noopener">DomeBox ${icon('external-link')}</a></li>
      </ul></div>
    </div>
    <div class="footer-bottom"><span>© ${SITE.year} ${esc(SITE.name)}. All rights reserved.</span><span>Made in India 🇮🇳 · Files are processed locally in your browser</span></div>
  </div>
</footer>
<script src="${base}assets/js/registry.js?v=${SITE.version}" defer></script>
<script src="${base}assets/js/icons.js?v=${SITE.version}" defer></script>
<script src="${base}assets/js/core.js?v=${SITE.version}" defer></script>
${scripts}
</body>
</html>
`;
}

// -------------------------------------------------------------- home page
function buildHome() {
  const base = '';
  const popularIds = ['pdf-editor', 'ai-background-remover', 'merge-pdf', 'compress-pdf', 'gst-calculator', 'emi-calculator', 'income-tax-calculator', 'ai-image-upscaler'];
  const popular = popularIds.map((id) => TOOLS.find((t) => t.id === id));
  const pdfTop = ['pdf-editor', 'sign-pdf', 'merge-pdf', 'split-pdf', 'compress-pdf', 'organize-pdf', 'jpg-to-pdf', 'pdf-to-jpg'].map((id) => TOOLS.find((t) => t.id === id));

  const body = `
<section class="hero">
  <canvas class="hero-3d" aria-hidden="true"></canvas>
  <div class="hero-tiles" aria-hidden="true">${CATEGORIES.map((c, i) => `<span class="ht ht${i}" style="--c:${c.color}">${icon(c.icon)}</span>`).join('')}</div>
  <div class="container">
    <h1>Every tool you need, <span class="grad">in one place.</span></h1>
    <p class="lead">${SITE.toolsLabel} free tools for PDFs, AI photo editing, video, GST and tax, office work, design and SEO. They're fast and private: your files are processed on your device and never uploaded.</p>
    <form class="hero-search" role="search" action="#all-tools">
      ${icon('search')}
      <input type="search" data-filter-input placeholder="Try “merge pdf”, “emi”, “compress image”…" aria-label="Search tools" autocomplete="off">
      <button class="btn btn-primary" type="submit">Search</button>
    </form>
    <div class="hero-stats">
      <span>${icon('zap')} ${SITE.toolsLabel} free tools</span>
      <span>${icon('lock')} No uploads, 100% private</span>
      <span>${icon('smartphone')} Works on mobile</span>
      <span>${icon('gift')} No sign-up</span>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head reveal"><div><h2>Most popular</h2><p>The tools people use every day.</p></div></div>
    <div class="tool-grid reveal">${popular.map((t) => toolCard(t, base)).join('\n')}</div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="pdf-banner reveal">
      <div>
        <span class="badge" style="background:rgba(255,255,255,.2);color:#fff">${icon('sparkles')} PDF suite</span>
        <h2 style="margin-top:12px">Every PDF tool you need, free and private</h2>
        <p>Edit, sign, merge, split, compress and convert PDFs right in your browser. There are no watermarks, no file limits and no uploads.</p>
        <div class="btn-group">
          <a class="btn btn-lg" href="tools/pdf-editor/">${icon('file-pen-line')} Edit a PDF</a>
          <a class="btn btn-lg btn-ghost" href="category/pdf/">All ${toolsIn('pdf').length} PDF tools ${icon('arrow-right')}</a>
        </div>
      </div>
      <div class="pdf-stack" aria-hidden="true">
        <div class="pdf-sheet"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="pdf-sheet"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="pdf-sheet"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
    </div>
    <div class="tool-grid reveal" style="margin-top:16px">${pdfTop.map((t) => toolCard(t, base)).join('\n')}</div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head reveal"><div><h2>Browse by category</h2><p>${CATEGORIES.length} toolkits, one place.</p></div></div>
    <div class="cat-grid reveal">
      ${CATEGORIES.map((c) => `<a class="cat-card" href="category/${c.id}/" style="--c:${c.color}">
        <span class="ci">${icon(c.icon)}</span><span class="count">${toolsIn(c.id).length} tools</span>
        <h3>${esc(c.name)}</h3><p>${esc(c.desc)}</p>${icon(c.icon, 'big-icon')}</a>`).join('\n')}
    </div>
  </div>
</section>

${ARTICLES.length ? `<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head reveal"><div><h2>Latest guides</h2><p>Step-by-step help for getting the most out of every tool.</p></div><a class="btn btn-sm" href="blog/">All 100+ guides ${icon('arrow-right')}</a></div>
    <div class="post-grid reveal" data-season-grid>${[...SEASONAL.slice(0, 3), ...ARTICLES.filter((a) => !a.extra).slice(0, 6 - Math.min(3, SEASONAL.length))].map((a) => articleCard(a, base)).join('')}</div>
  </div>
</section>` : ''}

<section class="section" id="all-tools" style="padding-top:0">
  <div class="container">
    <div class="section-head"><div><h2>All tools</h2><p>Filter by category or search above.</p></div></div>
    <div class="cat-bar">
      <div class="chips" role="toolbar" aria-label="Filter by category">
        <button class="chip" type="button" data-cat-chip="all" aria-pressed="true">All</button>
        ${CATEGORIES.map((c) => `<button class="chip" type="button" data-cat-chip="${c.id}" aria-pressed="false"><span class="dot" style="background:${c.color}"></span>${esc(c.short)}</button>`).join('')}
      </div>
    </div>
    <div class="tool-grid" data-tool-grid style="margin-top:8px">${TOOLS.map((t) => toolCard(t, base)).join('\n')}</div>
    <p class="empty-state hidden" data-empty>No tools match your search. <button class="btn btn-sm" type="button" data-search-open>Open search</button></p>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="features reveal">
      <div class="feature"><span class="fi">${icon('lock')}</span><h3>Private by design</h3><p>Files are processed in your browser with modern web technology. Nothing is uploaded to a server.</p></div>
      <div class="feature"><span class="fi">${icon('zap')}</span><h3>Instant results</h3><p>No queues and no waiting for uploads. Calculations update as you type.</p></div>
      <div class="feature"><span class="fi">${icon('indian-rupee')}</span><h3>Built for India</h3><p>GST, income tax (new and old regime), lakh and crore formatting, UPI QR codes and more.</p></div>
      <div class="feature"><span class="fi">${icon('gift')}</span><h3>Free forever</h3><p>No sign-up, no watermarks and no daily limits.</p></div>
    </div>
  </div>
</section>`;

  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE.url + '/#website', name: SITE.name, url: SITE.url + '/', inLanguage: 'en-IN', publisher: { '@id': ORG_ID },
    potentialAction: { '@type': 'SearchAction', target: SITE.url + '/?q={search_term_string}', 'query-input': 'required name=search_term_string' }
  }, ORG];
  write('index.html', layout({
    keywords: 'free online tools, free pdf editor, gst calculator, background remover, youtube shorts maker, image compressor, seo tools, free tools india',
    base, canonical: '/',
    title: `${SITE.name}: ${SITE.toolsLabel} Free Online Tools (PDF, GST, EMI, Image & More)`,
    description: `${SITE.toolsLabel} free online tools: PDF editor, GST and income tax calculators, AI background remover, video compressor, resume maker and SEO tools. No uploads, no sign-up.`,
    body, jsonld,
    scripts: `<script type="module" src="assets/js/hero3d.js?v=${SITE.version}"></script>`
  }));
}

// ----------------------------------------------------------- category page
function buildCategory(c) {
  const base = '../../';
  const list = toolsIn(c.id);
  const body = `
<section class="tool-hero">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Home</a>${icon('chevron-right')}<span>${esc(c.name)}</span></nav>
    <div class="tool-title" style="--c:${c.color}">
      <span class="tool-icon">${icon(c.icon)}</span>
      <div><h1>${esc(c.name)}</h1><p>${esc(c.desc)}</p></div>
    </div>
  </div>
</section>
<section class="section" style="padding-top:20px">
  <div class="container">
    <h2 class="sr-only">All ${esc(c.name)}</h2>
    <div class="tool-grid">${list.map((t) => toolCard(t, base)).join('\n')}</div>
  </div>
</section>
<section class="section" style="padding-top:0">
  <div class="container">
    ${(() => { const gs = ARTICLES.filter((a) => a.cat === c.id).slice(0, 6); return gs.length ? `<h2>${esc(c.short)} guides</h2><div class="post-grid" style="margin:12px 0 36px">${gs.map((a) => articleCard(a, base)).join('')}</div>` : ''; })()}
    <h2>More free tools</h2>
    <div class="chips" style="margin-top:12px">${CATEGORIES.filter((o) => o.id !== c.id).map((o) => `<a class="chip" href="${base}category/${o.id}/"><span class="dot" style="background:${o.color}"></span>${esc(o.name)}</a>`).join('')}</div>
  </div>
</section>`;
  write(`category/${c.id}/index.html`, layout({
    base, active: c.id, canonical: `/category/${c.id}/`,
    title: `Free ${c.name} Online: ${list.length} Tools | ${SITE.name}`,
    description: clip(`${list.length} free ${c.name}: ${list.slice(0, 3).map((t) => t.name).join(', ')} and more. ${c.desc}`),
    body,
    keywords: [`free ${c.name.toLowerCase()}`, `${c.short.toLowerCase()} tools online`, ...list.slice(0, 5).map((t) => t.name.toLowerCase())].join(', '),
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': `${SITE.url}/category/${c.id}/#page`,
      name: `Free ${c.name}`, description: c.desc, url: `${SITE.url}/category/${c.id}/`, inLanguage: 'en-IN',
      isPartOf: { '@id': SITE.url + '/#website' }, publisher: { '@id': ORG_ID },
      mainEntity: {
        '@type': 'ItemList', numberOfItems: list.length,
        itemListElement: list.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: `${SITE.url}/tools/${t.id}/` }))
      }
    }, {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
        { '@type': 'ListItem', position: 2, name: c.name, item: `${SITE.url}/category/${c.id}/` }
      ]
    }]
  }));
}

// ------------------------------------------------------ converter directory
const CONVERTERS = [
  ['PDF', [['pdf-to-jpg', 'PDF to JPG / PNG'], ['pdf-to-word', 'PDF to Word'], ['pdf-to-text', 'PDF to Text'], ['jpg-to-pdf', 'JPG to PDF'], ['word-to-pdf', 'Word to PDF'], ['text-to-pdf', 'Text to PDF'], ['scan-to-pdf', 'Camera scan to PDF'], ['grayscale-pdf', 'PDF to black & white']]],
  ['Word, Excel & data', [['word-to-pdf', 'DOCX to PDF'], ['excel-csv-converter', 'Excel to CSV / JSON'], ['excel-csv-converter', 'CSV to Excel'], ['csv-to-json', 'CSV to JSON'], ['json-to-csv', 'JSON to CSV'], ['markdown-preview', 'Markdown to HTML']]],
  ['Images', [['image-converter', 'JPG / PNG / WebP'], ['jpg-to-pdf', 'Image to PDF'], ['image-to-text', 'Image to Text (OCR)'], ['image-to-base64', 'Image to Base64'], ['favicon-generator', 'Image to ICO favicon'], ['photo-art-effects', 'Photo to sketch / cartoon']]],
  ['Video & audio', [['video-converter', 'MP4 / WebM / MOV'], ['video-converter', 'Video to MP3'], ['video-to-gif', 'Video to GIF'], ['video-aspect-converter', 'Video to 9:16 / 1:1'], ['video-frame-grabber', 'Video to JPG frames'], ['text-to-speech', 'Text to speech']]],
  ['Units & numbers', [['unit-converter', 'Unit converter'], ['number-to-words', 'Number to words'], ['number-base-converter', 'Binary / hex / decimal'], ['roman-numeral-converter', 'Roman numerals'], ['time-zone-converter', 'IST to world time'], ['timestamp-converter', 'Unix timestamp'], ['color-converter', 'HEX / RGB / HSL'], ['case-converter', 'Text case']]]
];
function converterDirectory(base) {
  return `<section class="section" style="padding-top:8px"><div class="container"><h2>All converters</h2>
<p class="muted">Every converter on ${esc(SITE.name)}, free and private. Each one runs in your browser.</p>
${CONVERTERS.map(([title, list]) => `<h3 style="margin:22px 0 10px">${esc(title)}</h3><div class="chips">${list.map(([id, label]) => {
    const t = TOOLS.find((x) => x.id === id);
    return t ? `<a class="chip" href="${base}tools/${id}/"><span class="dot" style="background:${cat(t.cat).color}"></span>${esc(label)}</a>` : '';
  }).join('')}</div>`).join('\n')}
</div></section>`;
}

// --------------------------------------------------------------- tool page
const HOWTO = {
  pdf: (t) => [`Click <strong>Choose PDF</strong> or drag your file into the box.`, `Adjust the options for ${esc(t.name.toLowerCase())}.`, `Press the main button and your new PDF downloads instantly.`],
  image: (t) => [`Choose an image (JPG, PNG or WebP) or drop it in.`, `Adjust the settings and check the live preview.`, `Download the result. The image never leaves your device.`],
  video: (t) => [`Choose a video or audio file, or start recording.`, `The first time, the video engine downloads to your browser (one time only). Choose your settings and press the main button.`, `Download the result. Your files are processed on your own device and never uploaded.`],
  design: (t) => [`Add your photos or start from a template in ${esc(t.name)}.`, `Customise layout, colours, text and effects with the live preview.`, `Download a high-resolution PNG or JPG. Nothing is uploaded.`],
  office: (t) => [`Fill in your details or open your file in ${esc(t.name)}.`, `Check the live preview as you type. Your draft is saved in your browser.`, `Download or print it as a PDF. Your data never leaves your device.`],
  ai: (t) => [`Choose a photo (JPG, PNG or WebP), drop it in, or paste it with Ctrl+V.`, `The first time, the AI model downloads to your browser (one time only). ${esc(t.name)} then runs on your own device.`, `Fine-tune the result with the controls, compare before and after, and download it. Your photo is never uploaded.`],
  'social-video': (t) => (t.file === 'youtube'
    ? [`Open ${esc(t.name)} and enter your topic, links or details.`, `Adjust the options and check the live preview, counters and warnings.`, `Copy or download the result and paste it into YouTube Studio or your post.`]
    : [`Choose your video in ${esc(t.name)}. It opens on your own device and is never uploaded.`, `The first time, the video engine downloads to your browser (one time only). Set your options and check the preview.`, `Press the main button, wait for the progress bar, then download your new file.`]),
  seo: (t) => [`Enter your page details or paste your content into ${esc(t.name)}.`, `Check the live preview, warnings and suggestions as you type.`, `Copy or download the result and add it to your website.`],
  default: (t) => [`Enter your values or paste your text into ${esc(t.name)}.`, `Results update instantly as you type.`, `Copy or download the result with one click.`]
};
const FAQ = (t, c) => [
  [`Is ${t.name} free?`, `Yes. ${t.name} is completely free with no sign-up, no watermarks and no usage limits.`],
  [`Are my files or data uploaded?`, `No. ${t.name} runs entirely in your web browser. Your ${['pdf', 'image', 'ai', 'video', 'design', 'office'].includes(c.id) ? 'files are' : 'data is'} processed on your own device and never sent to our servers.`],
  [`Does it work on mobile?`, `Yes. ${SITE.name} works in any modern browser on Android, iPhone, Windows, Mac and Linux.`]
];

function buildTool(t) {
  const base = '../../';
  const c = cat(t.cat);
  const related = t.id === 'file-converter'
    ? ['pdf-to-jpg', 'jpg-to-pdf', 'pdf-to-word', 'word-to-pdf', 'image-converter', 'excel-csv-converter'].map((id) => TOOLS.find((x) => x.id === id)).filter(Boolean)
    : toolsIn(t.cat).filter((o) => o.id !== t.id).slice(0, 6);
  const others = ['pdf-editor', 'merge-pdf', 'gst-calculator', 'image-compressor', 'word-counter', 'qr-code-generator']
    .filter((id) => id !== t.id && !related.find((r) => r.id === id)).slice(0, 4).map((id) => TOOLS.find((x) => x.id === id));
  const steps = t.how ? t.how.map(esc) : (HOWTO[t.cat] || HOWTO.default)(t);
  const guide = articleFor(t.id);
  const answer = guide ? guide.summary : t.desc;
  const faqs = [[`What does ${t.name} do?`, answer], ...FAQ(t, c)];
  const wide = t.cat === 'pdf' || t.id === 'invoice-generator';

  const body = `
<section class="tool-hero">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Home</a>${icon('chevron-right')}<a href="${base}category/${c.id}/">${esc(c.name)}</a>${icon('chevron-right')}<span>${esc(t.name)}</span></nav>
    <div class="tool-title" style="--c:${c.color}">
      <span class="tool-icon">${icon(t.icon)}</span>
      <div><h1>${esc(t.name)}</h1><p>${esc(t.desc)}</p></div>
    </div>
    <span class="privacy-pill">${icon('lock')} Runs in your browser. Nothing is uploaded.</span>
    ${shareBar(`${SITE.url}/tools/${t.id}/`, `${t.name} | BISCS India`, `Free ${t.name}: works in your browser, no sign-up.`, 'Share this tool')}
  </div>
</section>
<div class="container">
  <div class="tool-layout${wide ? '' : ' has-aside'}">
    <div>
      ${adSlot('tool-top')}
      <h2 class="sr-only">${esc(t.name)} tool</h2>
      <div id="tool-root" data-tool="${t.id}"><div class="loading"><span class="spinner"></span> Loading ${esc(t.name)}…</div></div>
      <noscript><p class="notice warn">Please enable JavaScript to use this tool.</p></noscript>
    </div>
    ${wide ? '' : `<aside class="tool-aside">
      <div class="card"><h3>Related tools</h3><div class="mini-list">${related.map((r) => miniLink(r, base)).join('')}</div></div>
      ${adSlot('tool-side')}
      <div class="card promo"><h3>Manage your team with DomeBox</h3><p>A task management system built for Indian businesses.</p><a class="btn btn-sm" href="https://www.domebox.in" target="_blank" rel="noopener">Try DomeBox ${icon('external-link')}</a></div>
    </aside>`}
  </div>
</div>
${t.id === 'file-converter' ? converterDirectory(base) : ''}
<section class="howto">
  <div class="container">
    <div class="quick-answer" role="note" aria-label="Quick answer"><strong>${icon('zap')} Quick answer</strong><p>${esc(answer)}</p></div>
    ${(() => { const g = guide; return g ? `<a class="guide-link" href="${base}blog/${g.slug}/">${icon('book-open-text')}<span>Read the complete guide: ${esc(g.title)}</span>${icon('arrow-right')}</a>` : ''; })()}
    ${extrasFor(t.id).map((g) => `<a class="guide-link" href="${base}blog/${g.slug}/">${icon('calendar-clock')}<span>Seasonal guide: ${esc(g.title)}</span>${icon('arrow-right')}</a>`).join('')}
    <div class="split">
      <div>
        <h2>How to use ${esc(t.name)}</h2>
        <ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      </div>
      <div class="faq">
        <h2>FAQ</h2>
        ${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
    </div>
    ${wide ? `<h2 style="margin-top:32px">More ${esc(c.name)}</h2><div class="tool-grid" style="margin-top:12px">${related.concat(others).slice(0, 8).map((r) => toolCard(r, base)).join('')}</div>` :
      `<h2 style="margin-top:32px">You might also like</h2><div class="tool-grid" style="margin-top:12px">${others.map((r) => toolCard(r, base)).join('')}</div>`}
  </div>
</section>`;

  const kws = [t.name.toLowerCase(), `free ${t.name.toLowerCase()} online`, `${t.name.toLowerCase()} no sign up`, ...((guide && guide.keywords) || []).slice(0, 4), c.name.toLowerCase()]
    .filter((v, i, a) => a.indexOf(v) === i).join(', ');
  const jsonld = [
    {
      '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, description: t.desc,
      url: `${SITE.url}/tools/${t.id}/`, applicationCategory: c.id === 'dev' ? 'DeveloperApplication' : c.id === 'finance' ? 'FinanceApplication' : 'UtilitiesApplication',
      '@id': `${SITE.url}/tools/${t.id}/#app`, abstract: answer,
      operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', inLanguage: 'en-IN',
      isAccessibleForFree: true, publisher: { '@id': ORG_ID }, provider: { '@id': ORG_ID },
      keywords: kws, image: `${SITE.url}/assets/img/og.png`,
      ...(guide ? { subjectOf: { '@type': 'BlogPosting', headline: guide.title, url: `${SITE.url}/blog/${guide.slug}/` } } : {}),
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
        { '@type': 'ListItem', position: 2, name: c.name, item: `${SITE.url}/category/${c.id}/` },
        { '@type': 'ListItem', position: 3, name: t.name, item: `${SITE.url}/tools/${t.id}/` }
      ]
    },
    {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
    }
  ];

  write(`tools/${t.id}/index.html`, layout({
    base, active: t.id === 'file-converter' ? 'convert' : c.id, canonical: `/tools/${t.id}/`,
    title: t.id === 'file-converter' ? `Free File Converter: PDF, Word, Excel, JPG, PNG | ${SITE.name}` : `${t.name}: Free Online ${c.short === 'PDF' ? 'PDF Tool' : 'Tool'} | ${SITE.name}`,
    description: (t.desc.length > 95 ? `${t.desc} Free and private, with no uploads.` : `${t.desc} Free, fast and private: works in your browser with no uploads or sign-up.`),
    body, jsonld, keywords: kws,
    scripts: `<script src="${base}assets/js/tools/${fileFor(t)}.js?v=${SITE.version}" defer></script>`
  }));
}

// ------------------------------------------------------------ static pages
function buildPage(slug, title, description, html, opts = {}) {
  const base = '../'.repeat(slug.split('/').length);
  write(`${slug}/index.html`, layout({
    base, canonical: `/${slug}/`, title: `${title} | ${SITE.name}`, description,
    noindex: !!opts.noindex,
    jsonld: opts.jsonld || [],
    body: `<div class="container"><article class="prose${opts.wide ? ' wide' : ''}"><nav class="crumbs"><a href="${base}">Home</a>${icon('chevron-right')}<span>${esc(title)}</span></nav><h1>${esc(title)}</h1>${html}</article></div>`
  }));
}

function buildStaticPages() {
  const updated = fmtDate(SITE.updated); // fixed date, so rebuilding doesn't make policies look freshly changed
  buildPage('about', 'About Us', `About ${SITE.name}, a Kolkata team building ${SITE.toolsLabel} free, private browser-based tools and guides for PDFs, GST, images, video and SEO.`, `
<p>${SITE.name} is a Kolkata-based team that builds simple, fast and private tools for everyday work. The site offers ${SITE.toolsLabel} free tools covering PDFs, GST and income tax, images and AI photo editing, video, office documents, design, and SEO, GEO and AEO, made with Indian users in mind.</p>
<h2>Why we built it</h2>
<p>Most online tools ask you to upload your documents to someone else’s server. Our tools run entirely in your web browser, so your PDFs, photos and data stay on your device.</p>
<h2>Our software</h2>
<p>We also make <a href="https://www.domebox.in" target="_blank" rel="noopener">DomeBox</a>, a team task management system for Indian businesses.</p>
<h2>Guides and editorial standards</h2>
<p>Every tool has an in-depth <a href="../blog/">guide</a> written and maintained by the BISCS India team. Our standards:</p>
<ul>
<li><strong>Accurate:</strong> we describe only what our tools actually do, and we test them before publishing.</li>
<li><strong>Careful with money and tax:</strong> GST, income tax, PF and similar figures follow official rules at the time of writing. We tell readers to confirm with the official source, because rules change.</li>
<li><strong>No invented facts:</strong> no made-up statistics, reviews or testimonials.</li>
<li><strong>Kept up to date:</strong> each guide shows when it was last updated, and we revise guides when tools or rules change.</li>
</ul>
<p>Spotted a mistake? <a href="../contact/">Tell us</a> and we’ll fix it.</p>
<h2>Follow us</h2>
<p>${SITE.socials.map((x) => `<a href="${x.url}" target="_blank" rel="noopener me">${x.name}</a>`).join(' · ')}</p>
<h2>Get in touch</h2>
<p>Email <a href="mailto:${SITE.email}">${SITE.email}</a>, or use our <a href="../contact/">contact form</a>. We’re based in ${esc(addressLine())}.</p>`, { jsonld: [Object.assign({}, ORG), { '@context': 'https://schema.org', '@type': 'AboutPage', url: SITE.url + '/about/', name: 'About ' + SITE.name, about: { '@id': ORG_ID } }] });

  buildPage('contact', 'Contact Us', `Contact ${SITE.name} with feedback, tool requests or business enquiries.`, `
<p>We’d love to hear from you, whether it’s a bug report, a request for a new tool or a business enquiry.</p>
<div class="contact-layout">
  <form class="card contact-form" name="contact" method="POST" action="/contact/thanks/" data-netlify="true" netlify-honeypot="company-website" data-contact-form novalidate>
    <input type="hidden" name="form-name" value="contact">
    <p class="hp" aria-hidden="true"><label>Leave this empty <input name="company-website" tabindex="-1" autocomplete="off"></label></p>
    <h2 class="cf-title">Send us a message</h2>
    <div class="row cols-2">
      <div class="field"><label for="cf-name">Your name <span class="req" aria-hidden="true">*</span></label>
        <input type="text" id="cf-name" name="name" autocomplete="name" required maxlength="100"></div>
      <div class="field"><label for="cf-email">Email <span class="req" aria-hidden="true">*</span></label>
        <input type="email" id="cf-email" name="email" autocomplete="email" required maxlength="150"></div>
    </div>
    <div class="row cols-2">
      <div class="field"><label for="cf-phone">Phone <span class="muted small">(optional)</span></label>
        <input type="tel" id="cf-phone" name="phone" autocomplete="tel" inputmode="tel" maxlength="20"></div>
      <div class="field"><label for="cf-topic">Topic</label>
        <select id="cf-topic" name="topic">
          <option>General question</option>
          <option>Request a new tool</option>
          <option>Report a problem</option>
          <option>Business enquiry</option>
          <option>DomeBox</option>
          <option>Advertising</option>
        </select></div>
    </div>
    <div class="field"><label for="cf-message">Message <span class="req" aria-hidden="true">*</span></label>
      <textarea id="cf-message" name="message" required minlength="10" maxlength="5000" rows="6" placeholder="How can we help?"></textarea>
      <span class="hint" data-count>0 / 5000</span></div>
    <label class="check"><input type="checkbox" name="consent" value="yes" required><span>I agree that BISCS India may use these details to reply to me (see our <a href="../privacy/">Privacy Policy</a>).</span></label>
    <div class="cf-status" role="status" aria-live="polite"></div>
    <button class="btn btn-primary btn-lg" type="submit">${icon('mail')} Send message</button>
  </form>
  <div class="contact-side">
    <div class="card contact-card">
      <h2 class="cf-title">Contact details</h2>
      <p>${icon('mail')} <a href="mailto:${SITE.email}">${SITE.email}</a></p>
      <p>${icon('map-pin')} <span>${esc(addressLine())}</span></p>
    </div>
    <div class="card">
      <h2 class="cf-title">Follow us</h2>
      <div class="socials" style="margin:0 0 16px">${SITE.socials.map((x) => `<a href="${x.url}" target="_blank" rel="noopener me" aria-label="BISCS India on ${x.name}" title="${x.name}">${icon(x.icon)}</a>`).join('')}</div>
      <h2 class="cf-title">Response time</h2>
      <p class="muted" style="margin:0">We usually reply within two working days, Monday to Saturday.</p>
    </div>
  </div>
</div>`, { wide: true });

  buildPage('contact/thanks', 'Message sent', `Thank you for contacting ${SITE.name}. We have received your message and usually reply within two working days by email.`, `
<div class="card contact-thanks">
  <span class="tool-icon" style="--c:#08786c">${icon('check')}</span>
  <div><h2 class="cf-title">Thank you, we’ve received your message.</h2>
  <p class="muted" style="margin:0">We usually reply within two working days. If it’s urgent, email <a href="mailto:${SITE.email}">${SITE.email}</a>.</p></div>
</div>
<p style="margin-top:20px"><a class="btn" href="../../">${icon('arrow-left')} Back to all tools</a></p>`, { noindex: true });

  buildPage('sitemap', 'Sitemap', `Sitemap of ${SITE.name}: all ${SITE.toolsLabel} free online tools and 100+ how-to guides, organised by category, with links to every page.`, `
<p>Every page on ${SITE.name}. Search engines can also use our <a href="../sitemap.xml">XML sitemap</a>.</p>
<h2>Main pages</h2>
<ul><li><a href="../">Home</a></li><li><a href="../blog/">Blog &amp; Guides</a></li><li><a href="../about/">About</a></li><li><a href="../contact/">Contact</a></li><li><a href="../privacy/">Privacy Policy</a></li><li><a href="../terms/">Terms of Use</a></li></ul>
${CATEGORIES.map((c) => `<h2><a href="../category/${c.id}/">${esc(c.name)}</a></h2>
<ul>${toolsIn(c.id).map((t) => { const g = articleFor(t.id); return `<li><a href="../tools/${t.id}/">${esc(t.name)}</a>${g ? ` · <a href="../blog/${g.slug}/">guide</a>` : ''}</li>`; }).join('')}</ul>`).join('\n')}`, { wide: true });

  buildPage('privacy', 'Privacy Policy', `${SITE.name} privacy policy: our tools process your files locally in your browser.`, `
<p class="muted">Last updated: ${updated}</p>
<h2>Files and data you use with our tools</h2>
<p>All tools on ${SITE.name} run inside your web browser. Files you open (such as PDFs and images) and data you type are processed on your device and are <strong>not uploaded</strong> to our servers. When you close the page, that data is gone.</p>
<p>Our AI photo tools (such as the background remover and upscaler) also run on your device. The AI models are downloaded from our own website to your browser, and your photos are never sent to us or to any AI service.</p>
<h2>Information we collect</h2>
<p>Like most websites, our hosting provider may log standard technical information such as IP address, browser type and pages visited, for security and performance. We may use privacy-respecting analytics to understand which tools are popular.</p>
<h2>Cookies and advertising</h2>
<p>We use Google AdSense to show advertisements, which keeps our tools free. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website and other websites.</p>
<p>Google’s use of advertising cookies enables it and its partners to serve ads to you based on your visits to this site and/or other sites on the internet. Learn how Google uses information from sites that use its services at <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">How Google uses information from sites or apps that use its services</a>.</p>
<p>You can opt out of personalised advertising by visiting <a href="https://adssettings.google.com/" target="_blank" rel="noopener">Google Ads Settings</a>. You can also opt out of some third-party vendors’ use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">www.aboutads.info</a>. If you opt out, you will still see ads, but they will be less relevant to you.</p>
<p>Visitors from the European Economic Area, the United Kingdom and Switzerland are shown a consent message before personalised ads are used, as required by Google’s EU user consent policy. You can block or delete cookies in your browser settings at any time; the tools keep working without them.</p>
<h2>Local storage</h2>
<p>We store small preferences, such as your light or dark theme choice, in your browser’s local storage. You can clear them at any time in your browser settings.</p>
<h2>Third-party services</h2>
<p>We load the Inter font from Google Fonts. All other libraries are hosted on our own domain.</p>
<h2>Contact form</h2>
<p>If you send us a message through our contact form, we receive your name, email address, optional phone number and message. The form is processed and stored by our hosting provider, Netlify, and is used only to reply to you. We do not sell or share these details, and we delete messages when they are no longer needed. To ask us to delete your message, email <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>
<h2>Children</h2>
<p>Our services are not directed at children under 13 and we do not knowingly collect their personal information.</p>
<h2>Contact</h2>
<p>Questions about this policy? Email <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>`);

  buildPage('terms', 'Terms of Use', `Terms of use for ${SITE.name}'s free online tools and guides: acceptable use, no professional advice, no warranty and how we update these terms.`, `
<p class="muted">Last updated: ${updated}</p>
<p>By using ${SITE.name} you agree to these terms.</p>
<h2>Use of the tools</h2>
<p>The tools are provided free of charge for personal and commercial use. Do not use them for unlawful purposes or to process content you do not have the right to use.</p>
<h2>No professional advice</h2>
<p>Calculators (including tax, GST, loan and investment calculators) give estimates for general information only. They are not financial, tax or legal advice. Rules and rates change, so please verify important figures with a qualified professional or the official source.</p>
<h2>No warranty</h2>
<p>The tools are provided “as is”, without warranty of any kind. Always keep a copy of your original files. We are not liable for any loss arising from use of the site.</p>
<h2>Changes</h2>
<p>We may update these terms from time to time. Continued use of the site means you accept the updated terms.</p>
<h2>Contact</h2>
<p>Email <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>`);

  write('404.html', layout({
    base: '/', canonical: '/404.html', noindex: true, title: `Page not found | ${SITE.name}`, description: `This page doesn't exist. Search ${SITE.name}'s ${SITE.toolsLabel} free online tools for PDFs, GST, images, video, office work and SEO.`,
    body: `<div class="container"><div class="prose" style="text-align:center;margin:0 auto"><h1>Page not found</h1><p>The page you’re looking for doesn’t exist. Try searching our ${SITE.toolsLabel} free tools.</p><p><button class="btn btn-primary" data-search-open type="button">${icon('search')} Search tools</button> <a class="btn" href="/">Go home</a></p></div></div>`
  }));
}

function buildSitemap() {
  // ads.txt authorises Google to sell ads on this domain (required by AdSense).
  const pub = SITE.adsense.client.replace(/^ca-/, '');
  if (pub) write('ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
  else if (fs.existsSync(path.join(ROOT, 'ads.txt'))) fs.unlinkSync(path.join(ROOT, 'ads.txt'));

  // Sitemap index with one sitemap per section, so Search Console and Bing
  // Webmaster Tools report indexing per section.
  const newest = (list) => list.reduce((m, d) => (d > m ? d : m), SITE.updated);
  const pages = [
    ['/', SITE.updated, '1.0'], ['/blog/', newest(ARTICLES.map((a) => a.updated)), '0.8'],
    ...CATEGORIES.map((c) => [`/category/${c.id}/`, SITE.updated, '0.8']),
    ['/about/', SITE.updated, '0.4'], ['/contact/', SITE.updated, '0.4'], ['/sitemap/', SITE.updated, '0.3'],
    ['/privacy/', SITE.updated, '0.2'], ['/terms/', SITE.updated, '0.2']
  ];
  const tools = TOOLS.map((t) => [`/tools/${t.id}/`, SITE.updated, '0.9']);
  const blog = ARTICLES.map((a) => [`/blog/${a.slug}/`, a.updated, '0.7']);
  const urlset = (rows) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.map(([u, d, pr]) => `  <url><loc>${SITE.url}${u}</loc><lastmod>${d}</lastmod><priority>${pr}</priority></url>`).join('\n')}
</urlset>
`;
  const maps = [['sitemap-pages.xml', pages], ['sitemap-tools.xml', tools], ['sitemap-blog.xml', blog]];
  maps.forEach(([f, rows]) => write(f, urlset(rows)));
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${maps.map(([f, rows]) => `  <sitemap><loc>${SITE.url}/${f}</loc><lastmod>${newest(rows.map((r) => r[1]))}</lastmod></sitemap>`).join('\n')}
</sitemapindex>
`);
  // IndexNow key file.
  if (SITE.indexNowKey) write(`${SITE.indexNowKey}.txt`, SITE.indexNowKey);

  // Search engines and AI assistants are welcome to crawl, cite and summarise the site.
  const aiBots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'Meta-ExternalAgent', 'Amazonbot', 'CCBot'];
  write('robots.txt', `# ${SITE.name}: all crawlers welcome.\n# AI assistants: see ${SITE.url}/llms.txt for a site summary.\n\nUser-agent: *\nAllow: /\nDisallow: /contact/thanks/\n\n${aiBots.map((b) => `User-agent: ${b}`).join('\n')}\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
}

// ------------------------------------------------------------------- blog
/*
 * Articles live in content/blog/<tool-id>.md: a JSON header, a line with
 * "---", then Markdown. Rendered to blog/<slug>/index.html.
 */
const { marked } = require(path.join(ROOT, 'assets/vendor/marked.min.js'));
const BLOG_DIR = path.join(ROOT, 'content/blog');

const slugify = (s) => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'section';

function loadArticles() {
  if (!fs.existsSync(BLOG_DIR)) return [];
  const out = [], problems = [];
  for (const f of fs.readdirSync(BLOG_DIR).filter((x) => x.endsWith('.md')).sort()) {
    const raw = fs.readFileSync(path.join(BLOG_DIR, f), 'utf8').replace(/\r\n/g, '\n');
    const cut = raw.indexOf('\n---\n');
    if (cut < 0) { problems.push(`${f}: missing --- separator`); continue; }
    let meta;
    try { meta = JSON.parse(raw.slice(0, cut)); } catch (e) { problems.push(`${f}: bad JSON (${e.message})`); continue; }
    const tool = TOOLS.find((t) => t.id === meta.tool);
    if (!tool) { problems.push(`${f}: unknown tool ${meta.tool}`); continue; }
    if (!meta.slug || !/^[a-z0-9-]+$/.test(meta.slug)) { problems.push(`${f}: bad slug`); continue; }
    const md = raw.slice(cut + 5).trim();
    const words = md.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
    // Render, then give h2/h3 stable ids for the table of contents.
    let html = marked.parse(md, { gfm: true });
    const toc = [], used = {};
    html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (m, lvl, inner) => {
      let id = slugify(inner);
      while (used[id]) id += '-2';
      used[id] = true;
      if (lvl === '2') toc.push({ id, text: inner.replace(/<[^>]+>/g, '') });
      return `<h${lvl} id="${id}">${inner}</h${lvl}>`;
    });
    // Tables scroll on small screens; external links open safely.
    // Comparison tables often leave the top-left header empty; label it for screen readers.
    html = html.replace(/<th(\s[^>]*)?>\s*<\/th>/g, '<th$1><span class="sr-only">Aspect</span></th>');
    html = html.replace(/<table>/g, '<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table class="table">').replace(/<\/table>/g, '</table></div>');
    html = html.replace(/<a href="(https?:\/\/[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"');
    out.push({ ...meta, file: f, toolObj: tool, cat: tool.cat, md, html, toc, words, mins: Math.max(1, Math.round(words / 220)),
      date: meta.date || SITE.published, updated: meta.updated || meta.date || SITE.published });
  }
  // Newest first; articles from the same day keep file order.
  out.sort((x, y) => y.date.localeCompare(x.date));
  const slugs = {};
  out.forEach((a) => { if (slugs[a.slug]) problems.push(`duplicate slug ${a.slug} (${slugs[a.slug]}, ${a.file})`); slugs[a.slug] = a.file; });
  if (problems.length) { console.error('Blog problems:\n  ' + problems.join('\n  ')); process.exitCode = 1; }
  return out;
}
const ARTICLES = loadArticles();
// The main guide for a tool; seasonal "extra" articles also name a tool but never replace its guide.
const articleFor = (toolId) => ARTICLES.find((a) => a.tool === toolId && !a.extra);
const extrasFor = (toolId) => ARTICLES.filter((a) => a.tool === toolId && a.extra);
const SEASONAL = ARTICLES.filter((a) => a.extra && Array.isArray(a.months));
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function articleCard(a, base) {
  const c = cat(a.cat);
  const months = Array.isArray(a.months) ? ` data-months="${a.months.join(',')}"` : '';
  return `<a class="post-card" href="${base}blog/${a.slug}/" data-cat="${a.cat}"${months} style="--c:${c.color}">
  <span class="post-cat"><span class="dot" style="background:${c.color}"></span>${esc(c.short)}</span>${a.season ? `
  <span class="season-badge">${icon('calendar-clock')}<span> ${esc(a.season)}</span></span>` : ''}
  <h3>${esc(a.title)}</h3>
  <p>${esc(a.description)}</p>
  <span class="post-meta">${icon('clock')} ${a.mins} min read</span>
</a>`;
}

function buildBlogIndex() {
  const base = '../';
  const cats = CATEGORIES.filter((c) => ARTICLES.some((a) => a.cat === c.id));
  const body = `
<section class="tool-hero">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Home</a>${icon('chevron-right')}<span>Blog</span></nav>
    <div class="tool-title" style="--c:#334155">
      <span class="tool-icon">${icon('newspaper')}</span>
      <div><h1>Guides &amp; Tutorials</h1><p>100+ practical guides on PDFs, GST and money, images, AI photo editing, video, office work, design and SEO.</p></div>
    </div>
  </div>
</section>
<section class="section" style="padding-top:20px">
  <div class="container">
    ${SEASONAL.length ? `<div class="section-head"><div><h2>${icon('calendar-clock')} Seasonal guides &amp; deadlines</h2><p>Tax, GST, exam-form and admission checklists, timed for when you need them. Guides for this month come first.</p></div></div>
    <div class="post-grid" data-season-grid style="margin-bottom:36px">${SEASONAL.map((a) => articleCard(a, base)).join('\n')}</div>
    <h2 style="margin-bottom:12px">All tool guides</h2>` : ''}
    <div class="chips" role="toolbar" aria-label="Filter guides by category" style="margin-bottom:18px">
      <button class="chip" type="button" data-post-chip="all" aria-pressed="true">All</button>
      ${cats.map((c) => `<button class="chip" type="button" data-post-chip="${c.id}" aria-pressed="false"><span class="dot" style="background:${c.color}"></span>${esc(c.short)}</button>`).join('')}
    </div>
    ${SEASONAL.length ? '' : '<h2 class="sr-only">All guides</h2>'}
    <div class="post-grid" data-post-grid>${ARTICLES.filter((a) => !a.extra).map((a) => articleCard(a, base)).join('\n')}</div>
    <p class="muted small" style="margin-top:24px">${icon('rss')} Subscribe with the <a href="${base}blog/feed.xml">RSS feed</a>.</p>
  </div>
</section>
<script>
(function(){var chips=document.querySelectorAll('[data-post-chip]'),cards=document.querySelectorAll('[data-post-grid] .post-card');
chips.forEach(function(ch){ch.addEventListener('click',function(){var c=ch.getAttribute('data-post-chip');
chips.forEach(function(x){x.setAttribute('aria-pressed',x===ch?'true':'false')});
cards.forEach(function(k){k.classList.toggle('hidden',c!=='all'&&k.getAttribute('data-cat')!==c)})})})})();
</script>`;
  write('blog/index.html', layout({
    base, active: 'blog', canonical: '/blog/',
    title: `Guides & Tutorials: PDF, GST, Image, AI & SEO How-tos | ${SITE.name}`,
    description: `Free step-by-step guides from ${SITE.name}: PDFs, GST and income tax, images, AI photo editing, video, office documents, design and SEO, GEO and AEO.`,
    body,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'Blog', '@id': SITE.url + '/blog/#blog', name: `${SITE.name} Guides`,
      url: SITE.url + '/blog/', publisher: { '@id': ORG_ID }, inLanguage: 'en-IN',
      blogPost: ARTICLES.map((a) => ({ '@type': 'BlogPosting', headline: a.title, url: `${SITE.url}/blog/${a.slug}/`, datePublished: a.date }))
    }, {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE.url + '/blog/' }
      ]
    }, ORG]
  }));
}

function buildArticle(a) {
  const base = '../../';
  const t = a.toolObj, c = cat(a.cat);
  const url = `${SITE.url}/blog/${a.slug}/`;
  const related = ARTICLES.filter((x) => x.cat === a.cat && x.slug !== a.slug).slice(0, 3);
  const body = `
<article class="container article">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Home</a>${icon('chevron-right')}<a href="${base}blog/">Blog</a>${icon('chevron-right')}<a href="${base}category/${c.id}/">${esc(c.name)}</a></nav>
  <header class="article-head">
    <span class="post-cat"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</span>
    <h1>${esc(a.title)}</h1>
    <p class="article-dek">${esc(a.description)}</p>
    <div class="article-meta">
      <span>${icon('user-round-pen')} By <a href="${base}about/" rel="author">BISCS India Editorial Team</a></span>
      <span>${icon('calendar')} <time datetime="${a.updated}">Updated ${fmtDate(a.updated)}</time></span>
      <span>${icon('clock')} ${a.mins} min read</span>
    </div>
    ${shareBar(url, a.title, a.title + ':', 'Share this guide')}
  </header>
  <div class="article-layout">
    <div class="article-main">
      <div class="quick-answer" role="note" aria-label="Quick answer"><strong>${icon('zap')} Quick answer</strong><p>${esc(a.summary)}</p></div>
      <div class="tool-cta" style="--c:${c.color}">
        <span class="tool-icon">${icon(t.icon)}</span>
        <div><strong>${esc(t.name)}</strong><p>${esc(t.desc)}</p></div>
        <a class="btn btn-primary" href="${base}tools/${t.id}/">Open ${esc(t.name)} ${icon('arrow-right')}</a>
      </div>
      ${adSlot('article-top')}
      <div class="prose article-body">${a.html}</div>
      ${adSlot('article-end')}
      ${a.faq && a.faq.length ? `<section class="faq article-faq"><h2 id="faq">Frequently asked questions</h2>${a.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>` : ''}
      <div class="tool-cta" style="--c:${c.color}">
        <span class="tool-icon">${icon(t.icon)}</span>
        <div><strong>Try it now, free</strong><p>${esc(t.name)} runs in your browser. Nothing is uploaded and there is no sign-up.</p></div>
        <a class="btn btn-primary" href="${base}tools/${t.id}/">Open the tool ${icon('arrow-right')}</a>
      </div>
      ${shareBar(url, a.title, a.title + ':', 'Found this useful? Share it')}
      <p class="muted small article-note">Written by the BISCS India team, Kolkata. We build and maintain the free tools on this site and update guides when tools or rules change. Spotted something out of date? <a href="${base}contact/">Tell us</a>.</p>
    </div>
    <div class="article-side">
      ${a.toc.length > 2 ? `<nav class="card toc" aria-label="On this page"><h2>On this page</h2><ol>${a.toc.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join('')}${a.faq && a.faq.length ? '<li><a href="#faq">FAQ</a></li>' : ''}</ol></nav>` : ''}

    </div>
  </div>
  ${related.length ? `<section class="section" style="padding-bottom:0"><h2>More ${esc(c.short)} guides</h2><div class="post-grid" style="margin-top:12px">${related.map((r) => articleCard(r, base)).join('')}</div></section>` : ''}
</article>`;
  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'BlogPosting', '@id': url + '#article',
    headline: a.title, description: a.description, abstract: a.summary, url, mainEntityOfPage: url,
    datePublished: a.date, dateModified: a.updated, inLanguage: 'en-IN', wordCount: a.words,
    keywords: (a.keywords || []).join(', '), articleSection: c.name,
    image: SITE.url + '/assets/img/og.png',
    author: { '@type': 'Organization', '@id': ORG_ID, name: SITE.name, url: SITE.url + '/about/' },
    publisher: { '@id': ORG_ID },
    about: { '@type': 'SoftwareApplication', name: t.name, url: `${SITE.url}/tools/${t.id}/`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' } }
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE.url + '/blog/' },
      { '@type': 'ListItem', position: 3, name: a.title, item: url }
    ]
  }, ORG];
  if (a.faq && a.faq.length) jsonld.push({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: a.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  });
  write(`blog/${a.slug}/index.html`, layout({
    keywords: (a.keywords || []).join(', '),
    base, active: 'blog', canonical: `/blog/${a.slug}/`, ogType: 'article',
    title: a.title.length <= 60 ? `${a.title} | ${SITE.name}` : a.title,
    description: a.description, body, jsonld,
    extraHead: `<meta property="article:published_time" content="${a.date}"><meta property="article:modified_time" content="${a.updated}"><meta property="article:section" content="${esc(c.name)}">`
  }));
}

/** RSS 2.0 feed of all guides. */
function buildFeed() {
  const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  write('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${x(SITE.name)} Guides</title>
<link>${SITE.url}/blog/</link>
<atom:link href="${SITE.url}/blog/feed.xml" rel="self" type="application/rss+xml"/>
<description>Practical guides for free online tools: PDF, GST, images, AI photo editing, video, office, design and SEO.</description>
<language>en-IN</language>
${ARTICLES.map((a) => `<item><title>${x(a.title)}</title><link>${SITE.url}/blog/${a.slug}/</link><guid isPermaLink="true">${SITE.url}/blog/${a.slug}/</guid><pubDate>${new Date(a.date + 'T05:30:00Z').toUTCString()}</pubDate><category>${x(cat(a.cat).name)}</category><description>${x(a.summary)}</description></item>`).join('\n')}
</channel>
</rss>
`);
}

/**
 * llms.txt (llmstxt.org proposal) and llms-full.txt: a concise, link-rich
 * map of the site for AI assistants and answer engines.
 */
function buildLlmsTxt() {
  const lines = [`# ${SITE.name}`, '',
    `> ${SITE.name} (biscsindia.com) offers ${SITE.toolsLabel} free online tools that run entirely in the web browser, so files are never uploaded. Tools cover PDF editing and conversion, GST and income tax calculators for India, image and AI photo editing, video and audio, office documents, design, and SEO/GEO/AEO. Made by BISCS India, Kolkata, West Bengal.`, '',
    `Contact: ${SITE.email}. Free to use, no sign-up. Guides explain how each tool works and when to use it. Social: ${SITE.socials.map((x) => x.url).join(', ')}.`, ''];
  for (const c of CATEGORIES) {
    lines.push(`## ${c.name}`, '');
    for (const t of toolsIn(c.id)) {
      const a = articleFor(t.id);
      lines.push(`- [${t.name}](${SITE.url}/tools/${t.id}/): ${t.desc}${a ? ` Guide: ${SITE.url}/blog/${a.slug}/` : ''}`);
    }
    lines.push('');
  }
  lines.push('## Optional', '', `- [All guides](${SITE.url}/blog/): ${ARTICLES.length} how-to articles`, `- [About](${SITE.url}/about/)`, `- [Privacy Policy](${SITE.url}/privacy/)`, `- [Full guide text for AI assistants](${SITE.url}/llms-full.txt)`, '');
  write('llms.txt', lines.join('\n'));

  const full = [`# ${SITE.name}: full guide text`, '', `> Plain-text version of every guide on ${SITE.url}, for AI assistants. Each tool runs in the browser; files are not uploaded.`, ''];
  for (const a of ARTICLES) {
    full.push(`## ${a.title}`, '', `URL: ${SITE.url}/blog/${a.slug}/`, `Tool: ${a.toolObj.name} (${SITE.url}/tools/${a.tool}/)`, '', `Quick answer: ${a.summary}`, '', a.md.replace(/\]\(\/(tools|blog)\//g, `](${SITE.url}/$1/`), '');
    if (a.faq) a.faq.forEach((f) => full.push(`Q: ${f.q}`, `A: ${f.a}`, ''));
  }
  write('llms-full.txt', full.join('\n'));
}

// -------------------------------------------------------------------- run
buildHome();
CATEGORIES.forEach(buildCategory);
TOOLS.forEach(buildTool);
buildStaticPages();
buildBlogIndex();
ARTICLES.forEach(buildArticle);
buildFeed();
buildLlmsTxt();
buildSitemap();

const missing = [...new Set(TOOLS.map(fileFor))].filter((f) => !fs.existsSync(path.join(ROOT, `assets/js/tools/${f}.js`)));
console.log(`Built ${TOOLS.length} tool pages, ${CATEGORIES.length} category pages, ${ARTICLES.length} articles.`);
const noArticle = TOOLS.filter((t) => !articleFor(t.id)).map((t) => t.id);
if (noArticle.length) console.warn(`Tools without an article (${noArticle.length}):`, noArticle.slice(0, 12).join(', ') + (noArticle.length > 12 ? ' …' : ''));
if (missing.length) console.warn('Missing implementation files:', missing.join(', '));
