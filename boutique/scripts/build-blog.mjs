import { readdir, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const articlesDir = path.join(root, 'blog', 'articles');
const outputDir = path.join(root, 'dist');
const articleOutputDir = path.join(outputDir, 'blog');
const origin = 'https://www.anafashionboutique.com';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

function parseFrontmatter(source, filename) {
  const match = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
  if (!match) throw new Error(`${filename}: start the file with YAML front matter between --- lines.`);
  const metadata = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*?)\s*$/);
    if (!field) throw new Error(`${filename}: invalid front matter line: ${line}`);
    let value = field[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    metadata[field[1]] = value;
  }
  return { metadata, body: match[2].trim() };
}

function inlineMarkdown(text) {
  let html = escapeHtml(text);
  html = html.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/(?:[^\s)]*))\)/g, '<img src="$2" alt="$1" loading="lazy">');
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|\/(?:[^\s)]*))\)/g, '<a href="$2">$1</a>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
  return html;
}

function markdownToHtml(markdown) {
  const lines = markdown.split(/\r?\n/);
  const result = [];
  let paragraph = [];
  let listType = '';
  const flushParagraph = () => {
    if (paragraph.length) result.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const closeList = () => {
    if (listType) result.push(`</${listType}>`);
    listType = '';
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    const numbered = trimmed.match(/^\d+\.\s+(.+)$/);
    const quote = trimmed.match(/^>\s?(.*)$/);
    if (!trimmed) { flushParagraph(); closeList(); continue; }
    if (heading) {
      flushParagraph(); closeList();
      const level = heading[1].length;
      result.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const nextType = bullet ? 'ul' : 'ol';
      if (listType !== nextType) { closeList(); result.push(`<${nextType}>`); listType = nextType; }
      result.push(`<li>${inlineMarkdown((bullet || numbered)[1])}</li>`);
    } else if (quote) {
      flushParagraph(); closeList();
      result.push(`<blockquote><p>${inlineMarkdown(quote[1])}</p></blockquote>`);
    } else {
      closeList(); paragraph.push(trimmed);
    }
  }
  flushParagraph(); closeList();
  return result.join('\n');
}

function requireFields(metadata, filename) {
  for (const field of ['title', 'description', 'published', 'author']) {
    if (!metadata[field]) throw new Error(`${filename}: missing required field "${field}".`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(metadata.published) || Number.isNaN(Date.parse(`${metadata.published}T00:00:00Z`))) {
    throw new Error(`${filename}: published must be a date in YYYY-MM-DD format.`);
  }
}

const shellHead = (title, description, canonical, image) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="/">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(canonical)}">
${image ? `<meta property="og:image" content="${escapeHtml(image.startsWith('http') ? image : `${origin}${image.startsWith('/') ? '' : '/'}${image}`)}">` : ''}
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:wght@400;500;600&display=swap" onload="this.onload=null;this.rel='stylesheet'"><noscript><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"></noscript><link rel="stylesheet" href="/style.css?v=20261208-2"><link rel="stylesheet" href="/overrides.css?v=20261208-2"><link rel="stylesheet" href="/pages.css?v=20261208-2">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-T11H2F2G6N"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-T11H2F2G6N');</script>
</head>`;

const header = `<a class="skip" href="#main">Skip to content</a><header><a class="brand" href="/index.html" aria-label="A&A Fashion Boutique home"><img class="brand-logo" src="/assets/boutique-logo.png?v=20261208-1" alt="A&A Fashion Boutique logo" width="346" height="84"></a><button class="menu-toggle" aria-label="Open navigation" aria-expanded="false" aria-controls="navigation">Menu</button><nav id="navigation" aria-label="Main navigation"><a data-page="home" href="/index.html">Home</a><a data-page="about" href="/about.html">About</a><a data-page="services" href="/services.html">Services</a><a data-page="gallery" href="/gallery.html">Gallery</a><a data-page="bridal" href="/bridal.html">Bridal</a><a data-page="process" href="/process.html">Process</a><a data-page="blog" href="/blog">Blog</a><a data-page="contact" class="button small" href="/contact.html">Book a consultation</a></nav></header>`;
const footer = `<footer id="footer"><div class="brand"><span class="monogram">A&amp;A</span><span>FASHION BOUTIQUE<small>KUMARIPATI · LALITPUR</small></span></div><div class="footer-links"><a href="/about.html">About</a><a href="/services.html">Services</a><a href="/gallery.html">Gallery</a><a href="/process.html">Process</a><a href="/blog">Blog</a><a href="/contact.html">Contact</a></div><p>Custom-designed women’s fashion and tailoring in Lalitpur, Nepal.<br>© ${new Date().getFullYear()} A&amp;A Fashion Boutique</p></footer><a class="floating-wa" href="https://wa.me/9779841591833" aria-label="Enquire on WhatsApp" target="_blank" rel="noopener">◉ <span>WhatsApp us</span></a><dialog id="lightbox" aria-labelledby="lightbox-title"><button class="close" aria-label="Close image preview">×</button><img id="lightbox-image" alt="" width="1200" height="1800"><h3 id="lightbox-title"></h3><p>Design gallery image.</p></dialog><script src="/content.js?v=20261122-1"></script><script src="/app.js?v=20261208-2"></script>`;

const files = (await readdir(articlesDir)).filter((name) => name.endsWith('.md')).sort();
const articles = [];
for (const filename of files) {
  const { metadata, body } = parseFrontmatter(await readFile(path.join(articlesDir, filename), 'utf8'), filename);
  requireFields(metadata, filename);
  const slug = (metadata.slug || path.basename(filename, '.md')).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`${filename}: slug must contain lowercase letters, numbers and hyphens.`);
  const canonical = metadata.canonical || `${origin}/blog/${slug}`;
  if (!/^https:\/\//.test(canonical)) throw new Error(`${filename}: canonical must be an https URL.`);
  articles.push({
    ...metadata, slug, canonical,
    seoTitle: metadata.seoTitle || `${metadata.title} | A&A Fashion Boutique`,
    metaDescription: metadata.metaDescription || metadata.description,
    bodyHtml: markdownToHtml(body)
  });
}
articles.sort((a, b) => b.published.localeCompare(a.published));

const cards = articles.map((article) => `<a class="blog-card${article.featuredImage ? '' : ' blog-card-no-image'}" href="/blog/${escapeHtml(article.slug)}">
  ${article.featuredImage ? `<span class="blog-card-image"><img src="${escapeHtml(article.featuredImage)}" alt="${escapeHtml(article.imageAlt || article.title)}" loading="lazy" width="1200" height="900"></span>` : ''}
<div class="blog-card-copy"><time datetime="${escapeHtml(article.published)}">${new Date(`${article.published}T00:00:00Z`).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })}</time><h2>${escapeHtml(article.title)}</h2><p>${escapeHtml(article.description)}</p></div>
</a>`).join('\n');
const listing = articles.length
  ? `<section class="page-hero"><p class="eyebrow">THE A&amp;A JOURNAL</p><h1>Notes on style,<br><em>craft and occasion.</em></h1><p>Ideas, inspiration and thoughtful details from A&amp;A Fashion Boutique.</p></section><section class="section blog-listing"><div class="blog-grid">${cards}</div></section>`
  : `<section class="page-hero"><p class="eyebrow">THE A&amp;A JOURNAL</p><h1>Notes on style,<br><em>craft and occasion.</em></h1><p>Ideas, inspiration and thoughtful details from A&amp;A Fashion Boutique.</p></section><section class="section blog-listing"><div class="blog-empty"><p class="eyebrow">COMING SOON</p><h2>Our journal is taking shape.</h2><p>There are no articles here yet. Visit again soon for notes on custom design, thoughtful tailoring and dressing for your special moments.</p></div></section>`;

const blogHead = shellHead('The A&A Journal | A&A Fashion Boutique', 'Style notes, tailoring inspiration and occasion wear ideas from A&A Fashion Boutique in Lalitpur, Nepal.', `${origin}/blog`);
await writeFile(path.join(outputDir, 'blog.html'), `${blogHead}<body data-page="blog">${header}<main id="main"><div id="content">${listing}</div></main>${footer}</body></html>\n`);

await rm(articleOutputDir, { recursive: true, force: true });
await mkdir(articleOutputDir, { recursive: true });
for (const article of articles) {
  const dateLabel = new Date(`${article.published}T00:00:00Z`).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const image = article.featuredImage ? (article.featuredImage.startsWith('/') ? article.featuredImage : `/${article.featuredImage}`) : '';
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: article.title,
    description: article.metaDescription, datePublished: article.published,
    author: { '@type': 'Person', name: article.author }, ...(image ? { image: `${origin}${image}` } : {}),
    mainEntityOfPage: article.canonical, publisher: { '@type': 'Organization', name: 'A&A Fashion Boutique' }
  };
  const articleHtml = `<article class="article-wrap"><p class="eyebrow">THE A&amp;A JOURNAL</p><h1>${escapeHtml(article.title)}</h1><div class="article-meta"><span>By ${escapeHtml(article.author)}</span><span aria-hidden="true">·</span><time datetime="${escapeHtml(article.published)}">${dateLabel}</time></div>${image ? `<img class="article-featured" src="${escapeHtml(article.featuredImage)}" alt="${escapeHtml(article.imageAlt || article.title)}" width="1400" height="900">` : ''}<div class="article-body">${article.bodyHtml}</div><a class="text-link article-back" href="/blog">← Back to all articles</a></article>`;
  const articleHead = shellHead(article.seoTitle, article.metaDescription, article.canonical, image);
  const headWithJsonLd = articleHead.replace('</head>', `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script></head>`);
  const html = `${headWithJsonLd}<body data-page="article">${header}<main id="main"><div id="content">${articleHtml}</div></main>${footer}</body></html>\n`;
  await writeFile(path.join(articleOutputDir, `${article.slug}.html`), html);
}

const staticRoutes = ['', 'about', 'services', 'gallery', 'bridal', 'process', 'contact'];
const urls = [
  ...staticRoutes.map((route) => `<url><loc>${origin}/${route}</loc></url>`),
  `<url><loc>${origin}/blog</loc></url>`,
  ...articles.map((article) => `<url><loc>${escapeHtml(article.canonical)}</loc><lastmod>${article.updated || article.published}</lastmod></url>`)
];
await writeFile(path.join(outputDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls.join('\n  ')}\n</urlset>\n`);
console.log(`Generated /blog and ${articles.length} article page(s); sitemap updated.`);
