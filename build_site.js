/* =========================================================
   통인부동산중개네트워크 · '소식' 페이지 만들기
   실행: node build_site.js
   하는 일
   1) homepage 폴더의 페이지·이미지·robots.txt 등을 dist 폴더로 복사 (원본은 건드리지 않음)
   2) content/posts 의 마크다운 글(.md)을 읽어
      - dist/news.html (소식 목록, 최신 글이 위)
      - dist/news/글이름.html (글마다 상세 페이지)
      를 만듦. draft: true 인 글은 만들지 않음
   3) dist 안의 페이지 상단 메뉴·푸터에 '소식' 링크 추가 (원본에는 넣지 않음)
   4) dist/sitemap.xml 에 소식 목록과 글 주소를 자동으로 넣음
   따로 설치할 것 없이 Node.js만 있으면 됩니다.
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

/* ---------------------------------------------------------
   ▼ 여기만 바꾸면 됩니다 (한 곳에서 관리)
   --------------------------------------------------------- */
const SITE = {
  // 웹페이지 공개 주소. 정해지면 넣어 주세요. 예) 'https://tongin.netlify.app' (끝에 / 없이)
  // 비워 두면 '[배포 후 입력]'이 그대로 남습니다. Netlify 환경변수 SITE_URL 로 넣어도 됩니다.
  url: process.env.SITE_URL || 'https://jooyy7-lab.github.io/tonginland',
  name: '통인부동산중개네트워크',
  phone: '1899-4924',                                    // 비우면 전화 버튼을 만들지 않음
  quoteUrl: '../index.html#quote', // 비우면 견적 버튼을 만들지 않음
  noindex: false,   // 사내 매뉴얼·교육용(검색 제외) 페이지라면 true → 모든 소식 페이지에 noindex, sitemap.xml 만들지 않음
};
/* ▲ 여기까지 */

const PLACEHOLDER = '[배포 후 입력]';
const BASE = SITE.url ? SITE.url.replace(/\/+$/, '') : PLACEHOLDER;

const ROOT = __dirname;
const POSTS_DIR = path.join(ROOT, 'content', 'posts');
const DIST = path.join(ROOT, 'dist');
// dist 로 복사하지 않을 것
const EXCLUDE = new Set(['dist', 'content', 'node_modules', '.git', '.github', '.netlify',
  'build_site.js', 'netlify.toml', 'package.json', 'package-lock.json', '.gitignore']);

const warnings = [];
const warn = (msg) => warnings.push(msg);

/* ---------- 작은 도구들 ---------- */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function readText(p) { return fs.readFileSync(p, 'utf8').replace(/^﻿/, ''); }
function writeText(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s, 'utf8'); }
function jsonLd(obj) { return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c'); }

/* ---------- 글 맨 위 정보(front matter) 읽기 ---------- */
function unquote(v) {
  v = v.trim();
  if (v.length >= 2 && v[0] === '"' && v[v.length - 1] === '"') {
    return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
  }
  if (v.length >= 2 && v[0] === "'" && v[v.length - 1] === "'") return v.slice(1, -1).replace(/''/g, "'");
  return v;
}
function parseFrontMatter(src) {
  const m = src.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return { data: {}, body: src };
  const data = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let raw = kv[2];
    if (!/^\s*["']/.test(raw)) raw = raw.replace(/\s+#.*$/, '');   // 따옴표 없는 값의 줄 끝 주석 제거
    if (/^[>|][-+]?$/.test(raw.trim())) {          // 여러 줄 값 (> 또는 |)
      const folded = raw.trim()[0] === '>';
      const buf = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1] === '')) buf.push(lines[++i].trim());
      raw = buf.join(folded ? ' ' : '\n').trim();
      data[key] = raw;
      continue;
    }
    let v = unquote(raw);
    if (/^(true|yes)$/i.test(v)) v = true;
    else if (/^(false|no)$/i.test(v)) v = false;
    else if (v === '~' || v === 'null') v = '';
    data[key] = v;
  }
  return { data, body: src.slice(m[0].length) };
}

/* ---------- 날짜 ---------- */
function parseDate(v) {
  if (!v) return null;
  const m = String(v).match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3], iso: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` };
}
const showDate = (d) => (d ? `${d.y}.${String(d.m).padStart(2, '0')}.${String(d.d).padStart(2, '0')}` : '');

/* ---------- 이미지 경로 ---------- */
// 결과: 사이트 맨 위 기준 경로 (예: images/news/a.jpg) 또는 http 주소. 파일이 없으면 ''.
function resolveImage(v, where) {
  if (!v) return '';
  v = String(v).trim();
  if (/^https?:\/\//i.test(v)) return v;
  let p = v.replace(/^\.?\/+/, '');
  if (!p.includes('/')) {                       // 파일 이름만 적힌 경우
    if (fs.existsSync(path.join(ROOT, 'images', 'news', p))) p = 'images/news/' + p;
    else p = 'images/' + p;
  }
  if (!fs.existsSync(path.join(ROOT, p))) {
    warn(`${where}: 대표이미지 '${v}' 파일을 찾지 못해 빈 자리 틀로 보여 줍니다.`);
    return '';
  }
  return p;
}
const srcFor = (p, prefix) => (/^https?:/i.test(p) ? p : prefix + p.split('/').map(encodeURIComponent).join('/'));
const absFor = (p) => (/^https?:/i.test(p) ? p : BASE + '/' + p.split('/').map(encodeURIComponent).join('/'));

/* ---------- 마크다운 → HTML (자주 쓰는 문법만) ---------- */
function inline(text, prefix) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, src) => {
    const u = /^https?:/i.test(src) ? src : prefix + src.replace(/^\.?\/+/, '');
    return `<img src="${u}" alt="${alt}" loading="lazy">`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const ext = /^https?:/i.test(href);
    const u = ext || /^(mailto:|tel:|#)/.test(href) ? href : prefix + href.replace(/^\.?\/+/, '');
    return `<a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
  return s;
}
// 공개하면 안 되는 미완성 줄: [여기에 입력: …], [이미지 1: …], [확인 필요], [내 경험 입력] 등
const UNFINISHED = /^\s*\[(여기에 입력|이미지\s*\d*|확인 필요|내 경험|연락처 확인 필요)[^\]]*\]\s*$/;

function markdown(md, title, prefix, where) {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '), prefix)}</p>`); para = []; } };
  let firstHeading = true;
  while (i < lines.length) {
    const line = lines[i];
    if (UNFINISHED.test(line)) { warn(`${where}: 미완성 줄을 공개 페이지에서 뺐습니다 → ${line.trim()}`); i++; continue; }
    if (!line.trim()) { flush(); i++; continue; }
    let m;
    if ((m = line.match(/^```/))) {                    // 코드 묶음
      flush(); const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue;
    }
    if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) { // 소제목
      flush();
      let level = m[1].length;
      const text = m[2];
      if (level === 1 && firstHeading && text.replace(/\s/g, '') === String(title).replace(/\s/g, '')) { i++; firstHeading = false; continue; }
      firstHeading = false;
      if (level === 1) level = 2;                     // 페이지 제목(h1)은 하나만
      out.push(`<h${level}>${inline(text, prefix)}</h${level}>`); i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(line)) {                           // 인용
      flush(); const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${markdown(buf.join('\n'), '', prefix, where)}</blockquote>`); continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) { // 표
      flush();
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line); i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<div class="post-table"><table><thead><tr>' + head.map((c) => `<th>${inline(c, prefix)}</th>`).join('') +
        '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c, prefix)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }
    if (/^\s*([-*+·]|\d+[.)])\s+/.test(line)) {          // 목록
      flush();
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const re = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+·]\s+/;
      const items = [];
      while (i < lines.length && re.test(lines[i])) {
        if (UNFINISHED.test(lines[i].replace(re, ''))) { warn(`${where}: 미완성 줄을 뺐습니다 → ${lines[i].trim()}`); i++; continue; }
        items.push(lines[i++].replace(re, ''));
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>` + items.map((t) => `<li>${inline(t, prefix)}</li>`).join('') + `</${tag}>`);
      continue;
    }
    if ((m = line.match(/^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/))) { // 한 줄 이미지 → 그림
      flush();
      out.push(`<figure>${inline(line.trim(), prefix)}${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>`);
      i++; continue;
    }
    para.push(line.trim()); i++;
  }
  flush();
  return out.join('\n');
}

/* ---------- 지금 웹페이지에서 메뉴·푸터·하단 바 가져오기 ---------- */
const INDEX_SRC = readText(path.join(ROOT, 'index.html'));
function grab(re, label) {
  const m = INDEX_SRC.match(re);
  if (!m) { warn(`index.html 에서 ${label} 부분을 찾지 못했습니다.`); return ''; }
  return m[0];
}
const HEADER = grab(/<header class="site-header"[\s\S]*?<\/header>/, '상단 메뉴');
const FOOTER = grab(/<footer class="site-footer"[\s\S]*?<\/footer>/, '푸터');
const MOBILE_BAR = grab(/<div class="mobile-bar"[\s\S]*?<\/div>/, '휴대폰 하단 바');

// '소식' 링크 넣기 (상단 메뉴에. 메뉴가 없으면 푸터에)
function addNewsLink(html, prefix, current) {
  const link = `<a href="${prefix}news.html"${current ? ' aria-current="page"' : ''}>소식</a>`;
  if (/<nav class="nav"[\s\S]*?<\/nav>/.test(html)) {
    html = html.replace(/(<nav class="nav"[\s\S]*?)(\s*<\/nav>)/, (all, a, b) => (/news\.html/.test(a) ? all : `${a}\n        ${link}${b}`));
  }
  // 휴대폰·태블릿에서는 상단 메뉴가 숨겨지므로 푸터에도 함께 둠
  if (/<a class="footer-home"/.test(html) && !/class="footer-news"/.test(html)) {
    html = html.replace(/(\s*)<a class="footer-home"/, `$1<a class="footer-home footer-news" href="${prefix}news.html">소식 보기 →</a>$1<a class="footer-home"`);
  } else if (!/<nav class="nav"/.test(html) && /<\/footer>/.test(html) && !/news\.html/.test(html)) {
    html = html.replace(/<\/footer>/, `  <p><a href="${prefix}news.html">소식</a></p>\n</footer>`);
  }
  return html;
}
// 하위 페이지용: #섹션 링크와 이미지 경로를 웹페이지(index.html) 기준으로 바꿈
function rebase(html, prefix) {
  return html
    .replace(/href="#top"/g, `href="${prefix}index.html"`)
    .replace(/href="#([^"]+)"/g, `href="${prefix}index.html#$1"`)
    .replace(/src="(?!https?:|data:|\/)([^"]+)"/g, `src="${prefix}$1"`);
}

/* ---------- 공통 머리·몸통 틀 ---------- */
function page({ prefix, title, description, canonical, ogType, ogImage, jsonld, body, current }) {
  const robots = SITE.noindex ? '\n  <meta name="robots" content="noindex, nofollow">' : '';
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">${robots}
  <link rel="canonical" href="${esc(canonical)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:site_name" content="${esc(SITE.name)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">${ogImage ? `\n  <meta property="og:image" content="${esc(ogImage)}">` : ''}
  <meta name="theme-color" content="#ffffff">
  <link rel="icon" href="${prefix}images/logo.png">
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="${prefix}style.css">
  <link rel="stylesheet" href="${prefix}news.css">${jsonld ? `\n  <script type="application/ld+json">\n${jsonld}\n  </script>` : ''}
</head>
<body class="news-page">
  <a class="skip" href="#main">본문 바로가기</a>

  ${addNewsLink(rebase(HEADER, prefix), prefix, current)}

  <main id="main" class="news-main">
${body}
  </main>

  ${addNewsLink(rebase(FOOTER, prefix), prefix, false)}

  ${rebase(MOBILE_BAR, prefix)}

  <script src="${prefix}script.js"></script>
</body>
</html>
`;
}

/* ---------- 글 읽기 ---------- */
function slugify(name, used) {
  let s = name.normalize('NFC').trim().replace(/[\s_]+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!s) s = 'post';
  let out = s, n = 2;
  while (used.has(out)) out = `${s}-${n++}`;
  used.add(out);
  return out;
}

const TODAY_KST = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
function loadPosts() {
  if (!fs.existsSync(POSTS_DIR)) { warn('content/posts 폴더가 없습니다.'); return []; }
  const used = new Set();
  const posts = [];
  for (const file of fs.readdirSync(POSTS_DIR).filter((f) => /\.md$/i.test(f)).sort()) {
    const where = `content/posts/${file}`;
    const { data, body } = parseFrontMatter(readText(path.join(POSTS_DIR, file)));
    if (data.draft === true) { console.log(`  · 임시저장 글이라 건너뜀: ${file}`); continue; }
    if (!data.title) { warn(`${where}: title(제목)이 없어 건너뜁니다.`); continue; }
    const date = parseDate(data.date);
    if (!date) warn(`${where}: date(작성일)가 없거나 형식이 달라 날짜 없이 만듭니다. (예: 2026-12-10)`);
    // 예약 발행: 날짜가 오늘(한국 시간)보다 뒤인 글은 그날이 될 때까지 올리지 않음
    if (date && date.iso > TODAY_KST) { console.log(`  · 예약 글이라 ${date.iso}에 올라감: ${file}`); continue; }
    posts.push({
      file, where, body, date,
      title: String(data.title),
      category: data.category ? String(data.category) : '',
      summary: data.summary ? String(data.summary).replace(/\s+/g, ' ').trim() : '',
      image: resolveImage(data.image, where),
      slug: slugify(file.replace(/\.md$/i, ''), used),
    });
  }
  posts.sort((a, b) => (b.date ? b.date.iso : '').localeCompare(a.date ? a.date.iso : '') || b.file.localeCompare(a.file));
  return posts;
}

/* ---------- 글 상세 페이지 ---------- */
function postPage(post) {
  const prefix = '../';
  const url = `${BASE}/news/${encodeURIComponent(post.slug)}.html`;
  const description = post.summary || `${SITE.name} 소식: ${post.title}`;
  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    ...(post.date ? { datePublished: post.date.iso } : {}),
    ...(post.summary ? { description: post.summary } : {}),
    ...(post.image ? { image: absFor(post.image) } : {}),
    publisher: { '@type': 'Organization', name: SITE.name },
  };
  const actions = [];
  if (SITE.quoteUrl) actions.push(`<a class="btn btn-primary btn-lg" href="${esc(SITE.quoteUrl)}"${/^https?:/.test(SITE.quoteUrl) ? ' target="_blank" rel="noopener"' : ''}>상담 신청하기</a>`);
  if (SITE.phone) actions.push(`<a class="btn btn-ghost btn-lg" href="tel:${esc(SITE.phone)}">전화로 상담하기 ${esc(SITE.phone)}</a>`);

  const body = `    <div class="container news-container">
      <nav class="breadcrumb" aria-label="현재 위치">
        <ol>
          <li><a href="${prefix}index.html">홈</a></li>
          <li><a href="${prefix}news.html">소식</a></li>
          <li aria-current="page">${esc(post.title)}</li>
        </ol>
      </nav>

      <article class="post">
        <header class="post-head">
          ${post.category ? `<p class="overline">${esc(post.category)}</p>` : ''}
          <h1 class="post-title">${esc(post.title)}</h1>
          ${post.date ? `<p class="post-meta"><time datetime="${post.date.iso}">${showDate(post.date)}</time></p>` : ''}
          ${post.summary ? `<p class="post-summary">${esc(post.summary)}</p>` : ''}
        </header>
        ${post.image ? `<figure class="post-cover"><img src="${srcFor(post.image, prefix)}" alt="${esc(post.title)}"></figure>` : ''}
        <div class="post-body">
${markdown(post.body, post.title, prefix, post.where)}
        </div>
      </article>

      <aside class="post-end" aria-label="상담 안내">
        <p class="post-end-title">집 매매부터 정리, 이사까지 한 곳에서 상담하세요</p>
        ${actions.length ? `<div class="post-end-actions">\n          ${actions.join('\n          ')}\n        </div>` : ''}
        <p class="post-end-links">
          <a href="${prefix}index.html">← 웹페이지로 돌아가기</a>
          <a href="${prefix}news.html">소식 목록 보기</a>
        </p>
      </aside>
    </div>`;

  return page({
    prefix,
    title: `${post.title} | ${SITE.name}`,
    description,
    canonical: url,
    ogType: 'article',
    ogImage: post.image ? absFor(post.image) : `${BASE}/images/og-image.jpg`,
    jsonld: jsonLd(article),
    body,
    current: true,
  });
}

/* ---------- 소식 목록 페이지 ---------- */
function listPage(posts) {
  const prefix = '';
  const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/></svg>';
  const cards = posts.map((p) => `        <li class="news-card">
          <a href="news/${encodeURIComponent(p.slug)}.html">
            <div class="news-thumb">${p.image
              ? `<img src="${srcFor(p.image, prefix)}" alt="${esc(p.title)}" loading="lazy">`
              : `<div class="news-ph" aria-hidden="true">${icon}</div>`}</div>
            <div class="news-text">
              <p class="news-meta">${p.category ? `<span class="news-cat">${esc(p.category)}</span>` : ''}${p.date ? `<time datetime="${p.date.iso}">${showDate(p.date)}</time>` : ''}</p>
              <h2 class="news-title">${esc(p.title)}</h2>
              ${p.summary ? `<p class="news-summary">${esc(p.summary)}</p>` : ''}
            </div>
          </a>
        </li>`).join('\n');

  const body = `    <div class="container news-container news-container--wide">
      <nav class="breadcrumb" aria-label="현재 위치">
        <ol>
          <li><a href="index.html">홈</a></li>
          <li aria-current="page">소식</li>
        </ol>
      </nav>
      <header class="news-head">
        <p class="overline">소식</p>
        <h1 class="section-title">${esc(SITE.name)} 소식</h1>
        <p class="section-lead">부동산 중개와 이사 준비에 도움이 되는 안내를 모았습니다.</p>
      </header>
${posts.length ? `      <ul class="news-list">\n${cards}\n      </ul>` : '      <p class="news-empty">아직 올라온 소식이 없습니다.</p>'}
    </div>`;

  return page({
    prefix,
    title: `소식 | ${SITE.name}`,
    description: `${SITE.name}의 부동산 중개·이사 준비 소식과 안내 글 모음입니다.`,
    canonical: `${BASE}/news.html`,
    ogType: 'website',
    ogImage: `${BASE}/images/og-image.jpg`,
    jsonld: '',
    body,
    current: true,
  });
}

/* ---------- 홈페이지 '소식' 칸: 최신 글 3개 ---------- */
function latestCards(posts) {
  const list = posts.slice(0, 3);
  if (!list.length) return '        <p class="news-empty">새 소식을 준비하고 있습니다.</p>';
  const items = list.map((p) => `          <li>
            <a href="news/${encodeURIComponent(p.slug)}.html">
              <div class="nl-thumb">${p.image
                ? `<img src="${srcFor(p.image, '')}" alt="${esc(p.title)}" loading="lazy">`
                : '<div class="nl-ph"><img src="images/icon-1-request.webp" alt="" loading="lazy"></div>'}</div>
              <p class="nl-meta">${p.category ? `<span>${esc(p.category)}</span>` : ''}${p.date ? `<time datetime="${p.date.iso}">${showDate(p.date)}</time>` : ''}</p>
              <h3 class="nl-title">${esc(p.title)}</h3>
            </a>
          </li>`).join('\n');
  return `        <ul class="news-latest">\n${items}\n        </ul>`;
}

/* ---------- sitemap.xml ---------- */
function sitemap(posts) {
  const src = path.join(ROOT, 'sitemap.xml');
  const entries = [];
  if (fs.existsSync(src)) {
    const re = /<url>[\s\S]*?<loc>([\s\S]*?)<\/loc>(?:[\s\S]*?<lastmod>([\s\S]*?)<\/lastmod>)?[\s\S]*?<\/url>/g;
    let m;
    while ((m = re.exec(readText(src)))) entries.push({ loc: m[1].trim().split(PLACEHOLDER).join(BASE), lastmod: (m[2] || '').trim() });
  }
  const latest = posts.find((p) => p.date);
  entries.push({ loc: `${BASE}/news.html`, lastmod: latest ? latest.date.iso : '' });
  posts.forEach((p) => entries.push({ loc: `${BASE}/news/${encodeURIComponent(p.slug)}.html`, lastmod: p.date ? p.date.iso : '' }));
  const note = SITE.url ? '' : `\n<!-- 공개 주소가 정해지면 build_site.js 맨 위 SITE.url 에 넣고 다시 실행하세요. -->`;
  return `<?xml version="1.0" encoding="UTF-8"?>${note}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url>\n    <loc>${esc(e.loc)}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ''}\n  </url>`).join('\n')}
</urlset>
`;
}

/* ---------- rss.xml (네이버 서치어드바이저 등 RSS 제출용) ---------- */
function rss(posts) {
  const rfc = (iso) => new Date(`${iso}T09:00:00+09:00`).toUTCString();
  const latest = posts.find((p) => p.date);
  const items = posts.slice(0, 50).map((p) => {
    const url = `${BASE}/news/${encodeURIComponent(p.slug)}.html`;
    return `    <item>
      <title>${esc(p.title)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>
      <description>${esc(p.summary || `${SITE.name} 소식: ${p.title}`)}</description>${p.category ? `\n      <category>${esc(p.category)}</category>` : ''}${p.date ? `\n      <pubDate>${rfc(p.date.iso)}</pubDate>` : ''}
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE.name)} 소식</title>
    <link>${esc(`${BASE}/news.html`)}</link>
    <description>${esc(`${SITE.name}의 부동산 중개·이사 소식과 안내`)}</description>
    <language>ko</language>${latest ? `\n    <lastBuildDate>${rfc(latest.date.iso)}</lastBuildDate>` : ''}
${items.join('\n')}
  </channel>
</rss>
`;
}

/* ---------- 실행 ---------- */
function build() {
  console.log('소식 페이지를 만듭니다...');
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  // 1) 원본 복사 (admin 폴더, 이미지 폴더 포함)
  for (const name of fs.readdirSync(ROOT)) {
    if (EXCLUDE.has(name)) continue;
    fs.cpSync(path.join(ROOT, name), path.join(DIST, name), { recursive: true });
  }

  // 2) 복사본 index.html: '소식' 링크 추가 + 공개 주소 채우기 (원본은 그대로)
  const distIndex = path.join(DIST, 'index.html');
  let index = readText(distIndex);
  const header = HEADER && addNewsLink(HEADER, '', false);
  const footer = FOOTER && addNewsLink(FOOTER, '', false);
  if (HEADER) index = index.replace(HEADER, header);
  if (FOOTER) index = index.replace(FOOTER, footer);
  if (SITE.url) index = index.split(PLACEHOLDER).join(BASE);
  const latestRe = /<!-- NEWS:LATEST -->[\s\S]*?<!-- \/NEWS:LATEST -->/;
  if (latestRe.test(index)) index = index.replace(latestRe, () => latestCards(loadPosts()));
  else warn('index.html 에서 <!-- NEWS:LATEST --> 표시 자리를 찾지 못해 최신 소식을 넣지 못했습니다.');
  if (SITE.noindex && !/name="robots"/.test(index)) index = index.replace('</title>', '</title>\n  <meta name="robots" content="noindex, nofollow">');
  writeText(distIndex, index);

  const robots = path.join(DIST, 'robots.txt');
  if (fs.existsSync(robots) && SITE.url) writeText(robots, readText(robots).split(PLACEHOLDER).join(BASE));

  // 3) 글 페이지와 목록
  const posts = loadPosts();
  posts.forEach((p) => {
    writeText(path.join(DIST, 'news', `${p.slug}.html`), postPage(p));
    console.log(`  · 글 페이지: news/${p.slug}.html  (${p.title})`);
  });
  writeText(path.join(DIST, 'news.html'), listPage(posts));
  console.log(`  · 소식 목록: news.html  (글 ${posts.length}개)`);

  // 4) sitemap
  const sm = path.join(DIST, 'sitemap.xml');
  if (SITE.noindex) {
    fs.rmSync(sm, { force: true });
    console.log('  · 검색 제외(noindex) 설정이라 sitemap.xml 을 만들지 않았습니다.');
  } else {
    writeText(sm, sitemap(posts));
    console.log('  · sitemap.xml 에 소식 주소를 넣었습니다.');
    // 5) RSS (최신 글 50개)
    writeText(path.join(DIST, 'rss.xml'), rss(posts));
    console.log('  · rss.xml 을 만들었습니다.');
  }

  if (!SITE.url) warnings.push('공개 주소가 아직 비어 있어 대표 주소(canonical)·sitemap 에 [배포 후 입력]이 남아 있습니다. build_site.js 맨 위 SITE.url 에 넣어 주세요.');
  if (warnings.length) {
    console.log('\n확인해 주세요:');
    warnings.forEach((w) => console.log('  - ' + w));
  }
  console.log('\n완료: dist 폴더를 확인하세요. (dist/news.html)');
}

build();
