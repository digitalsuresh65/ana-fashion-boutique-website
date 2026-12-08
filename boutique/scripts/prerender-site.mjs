import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
const pages = ['home', 'about', 'services', 'gallery', 'bridal', 'process', 'contact'];
const contentSource = await readFile(path.join(output, 'content.js'), 'utf8');
const appSource = await readFile(path.join(output, 'app.js'), 'utf8');
const renderMarker = 'if (!content.innerHTML.trim()) content.innerHTML = pages[page] || pages.home;';
const templateEnd = appSource.indexOf(renderMarker);
if (templateEnd < 0) throw new Error('Could not locate page templates in dist/app.js.');
const templateSource = `${appSource.slice(0, templateEnd)}\nglobalThis.__staticContent = pages[page] || pages.home;`;

function renderPage(page) {
  const content = { innerHTML: '' };
  const brand = { classList: { add() {} }, setAttribute() {}, set innerHTML(value) { this.html = value; } };
  const context = vm.createContext({
    window: {},
    document: {
      body: { dataset: { page } },
      querySelector(selector) { return selector === '#content' ? content : brand; }
    }
  });
  vm.runInContext(contentSource, context, { timeout: 1000 });
  vm.runInContext(templateSource, context, { timeout: 1000 });
  return context.__staticContent;
}

const footer = `<div class="brand"><span class="monogram">A&amp;A</span><span>FASHION BOUTIQUE<small>KUMARIPATI · LALITPUR</small></span></div><div class="footer-links"><a href="about.html">About</a><a href="services.html">Services</a><a href="gallery.html">Gallery</a><a href="process.html">Process</a><a href="/blog">Blog</a><a href="contact.html">Contact</a></div><p>Custom-designed women’s fashion and tailoring in Lalitpur, Nepal.<br>© ${new Date().getFullYear()} A&amp;A Fashion Boutique</p>`;

for (const page of pages) {
  const filename = page === 'home' ? 'index.html' : `${page}.html`;
  const file = path.join(output, filename);
  let html = await readFile(file, 'utf8');
  const renderedContent = renderPage(page);
  html = html.replace(/(<div id="content">)[\s\S]*?(<\/div><\/main>)/, `$1${renderedContent}$2`);
  html = html.replace(/(<footer id="footer">)[\s\S]*?(<\/footer>)/, `$1${footer}$2`);
  html = html.replace(/(<header><a class="brand"[^>]*>)[\s\S]*?(<\/a>)/, '$1<img class="brand-logo" src="assets/boutique-logo.png?v=20261208-2" alt="A&amp;A Fashion Boutique logo" width="346" height="84">$2');
  await writeFile(file, html);
}
console.log(`Pre-rendered ${pages.length} public site pages for crawlers and no-JavaScript access.`);
