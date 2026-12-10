#!/usr/bin/env node
/**
 * Static site build script — content-hash CSS/JS filenames for cache busting.
 * No dependencies. Run with: node build.js
 *
 * Reads source files from src/, writes hashed output to dist/.
 * HTML files get updated references. Everything else is copied as-is.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SRC = path.join(__dirname, 'src');
const DIST = path.join(__dirname, 'dist');

// Files to hash (source path relative to SRC → directory in dist)
const HASHABLE = [
  { src: 'css/guides.css', dir: 'css' },
  { src: 'js/reporting-capacity.js', dir: 'js' },
  { src: 'css/fonts.css', dir: 'css' },
  { src: 'css/accessibility.css', dir: 'css' },
  { src: 'js/accessibility.js', dir: 'js' },
  { src: 'js/brand-mark.js', dir: 'js' },
  { src: 'js/theme.js', dir: 'js' },
  { src: 'css/home.css', dir: 'css' },
  { src: 'css/audiences.css', dir: 'css' },
  { src: 'css/operations.css', dir: 'css' },
  { src: 'js/operations-report.js', dir: 'js' },
  { src: 'css/site-layout.css', dir: 'css' },
  { src: 'css/founders.css', dir: 'css' },
  { src: 'js/home.js', dir: 'js' },
  { src: 'js/page-chrome.js', dir: 'js' },
  { src: 'css/styles.css', dir: 'css' },
  { src: 'css/re.css', dir: 'css' },
  { src: 'js/re.js', dir: 'js' },
  { src: 'js/re-report.js', dir: 'js' },
  ...['vc', 'pe', 'credit', 'hedge'].map(sector => ({ src: `js/${sector}-report.js`, dir: 'js' })),
  // The retired chat demo is not used by any current page. Do not publish its
  // historical sample records alongside the current, reconciled examples.
];

// HTML files that reference the hashable assets
const HTML_FILES = ['credit-review/index.html', 'index.html', 'faq.html', 'about.html', 'founders.html', 'accessibility.html', 'privacy.html', 'terms.html', ...['re', 'vc', 'pe', 'credit', 'hedge', 'banks', 'funds', 'services', 'insurance'].map(sector => `${sector}/index.html`)];

// Static assets to copy as-is (relative to SRC, stripped of public/ prefix in dist)
const STATIC = ['credit-review/credit-review.pdf',
  'public/ChicagoFLF.ttf',
  'public/apple-touch-icon.png',
  'public/favicon.ico',
  'public/favicon.svg',
  'public/favicon-96x96.png',
  'public/og-image.png',
  'public/og-financial-operations.jpg',
  'public/og-image-dk.png',
  'public/robots.txt',
  'public/llms.txt',
  'public/llms-full.txt',
  'public/sitemap.xml',
];

// --- Helpers ---

function hash(content) {
  return crypto.createHash('md5').update(content).digest('hex').slice(0, 10);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

// --- Clean & create dist ---

if (fs.existsSync(DIST)) {
  fs.rmSync(DIST, { recursive: true });
}
ensureDir(DIST);

// --- Hash CSS/JS and build replacement map ---

const replacements = []; // { original: 'css/styles.css', hashed: 'css/styles.a3f7b2c1e9.css' }

for (const entry of HASHABLE) {
  const srcPath = path.join(SRC, entry.src);
  let content = fs.readFileSync(srcPath);

  // Rewrite source-relative paths for dist layout (e.g. ../public/Font.ttf → ../Font.ttf)
  if (entry.src.endsWith('.css')) {
    content = Buffer.from(
      content.toString('utf-8').replace(/url\(['"]?\.\.\/public\//g, "url('../")
    );
  }

  const h = hash(content);
  const ext = path.extname(entry.src);
  const base = path.basename(entry.src, ext);
  const hashedName = `${base}.${h}${ext}`;
  const destDir = path.join(DIST, entry.dir);

  ensureDir(destDir);
  fs.writeFileSync(path.join(destDir, hashedName), content);

  replacements.push({
    original: entry.src,
    hashed: `${entry.dir}/${hashedName}`,
  });

  console.log(`  ${entry.src} → ${entry.dir}/${hashedName}`);
}

// --- Process HTML files — replace asset references ---

for (const htmlFile of HTML_FILES) {
  const srcPath = path.join(SRC, htmlFile);
  if (!fs.existsSync(srcPath)) continue;

  let html = fs.readFileSync(srcPath, 'utf-8');

  const nested = htmlFile.includes('/');
  for (const r of replacements) {
    // Nested campaign routes resolve shared assets from the site root.
    const sourcePath = nested ? `../${r.original}` : r.original;
    const outputPath = nested ? `../${r.hashed}` : r.hashed;
    html = html.split(sourcePath).join(outputPath);
  }

  const outputPath = path.join(DIST, htmlFile);
  ensureDir(path.dirname(outputPath));
  fs.writeFileSync(outputPath, html);
  console.log(`  ${htmlFile} — references updated`);
}

// --- Copy static assets (strip public/ prefix for dist) ---

for (const file of STATIC) {
  const srcPath = path.join(SRC, file);
  if (!fs.existsSync(srcPath)) continue;
  const destName = file.startsWith('public/') ? file.slice(7) : file;
  copyFile(srcPath, path.join(DIST, destName));
}

fs.cpSync(path.join(SRC, 'public/founders'), path.join(DIST, 'founders'), { recursive: true });
fs.cpSync(path.join(SRC, 'public/fonts'), path.join(DIST, 'fonts'), { recursive: true });

fs.cpSync(path.join(SRC, 'public/product-demo'), path.join(DIST, 'product-demo'), { recursive: true });
fs.cpSync(path.join(SRC, 'public/brand'), path.join(DIST, 'brand'), { recursive: true });

require('./scripts/build-discovery.cjs')({src:SRC,dist:DIST,replacements});
console.log(`\nBuild complete → dist/`);
