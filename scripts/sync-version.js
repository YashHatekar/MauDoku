'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const ver = typeof pkg.version === 'string' ? pkg.version.trim() : '';
if (!ver) {
  throw new Error('Version sync failed: package.json "version" must be a non-empty string.');
}

function replaceAndCount(source, pattern, replacer, label, minCount = 1, maxCount = null) {
  let count = 0;
  const result = source.replace(pattern, (...args) => {
    count++;
    return typeof replacer === 'function' ? replacer(...args) : replacer;
  });
  if (count < minCount || (maxCount !== null && count > maxCount)) {
    const expected = maxCount === minCount ? `${minCount}` : `${minCount}..${maxCount ?? 'inf'}`;
    throw new Error(`Version sync failed: expected ${expected} match(es) for ${label}, got ${count}.`);
  }
  return result;
}

// 1. Sync ?v=<ver> query strings & #appVersion badge in public/index.html
const indexPath = path.join(root, 'public', 'index.html');
let indexHtml = fs.readFileSync(indexPath, 'utf8');
const expectedAssets = [
  'icon.svg',
  'apple-touch-icon.png',
  'manifest.json',
  'styles.css',
  'cats.js',
  'puzzle.js',
  'app.js',
];
const matchedAssets = new Set();
indexHtml = replaceAndCount(
  indexHtml,
  /(href|src)="(icon\.svg|apple-touch-icon\.png|manifest\.json|styles\.css|cats\.js|puzzle\.js|app\.js)(?:\?v=[^"]*)?"/g,
  (_match, attr, asset) => {
    matchedAssets.add(asset);
    return `${attr}="${asset}?v=${ver}"`;
  },
  'public/index.html asset ?v= references',
  expectedAssets.length
);
for (const asset of expectedAssets) {
  if (!matchedAssets.has(asset)) {
    throw new Error(`Version sync failed: missing asset reference for "${asset}" in public/index.html.`);
  }
}
indexHtml = replaceAndCount(
  indexHtml,
  /(<span class="version-tag" id="appVersion">)v[^<]*(<\/span>)/g,
  (_match, open, close) => `${open}v${ver}${close}`,
  'public/index.html #appVersion',
  1,
  1
);
fs.writeFileSync(indexPath, indexHtml, 'utf8');

// 2. Sync .mini-cat icon.svg?v=<ver> in public/styles.css
const cssPath = path.join(root, 'public', 'styles.css');
let stylesCss = fs.readFileSync(cssPath, 'utf8');
stylesCss = replaceAndCount(
  stylesCss,
  /url\("icon\.svg(?:\?v=[^"]*)?"\)/g,
  () => `url("icon.svg?v=${ver}")`,
  'public/styles.css icon.svg',
  1,
  1
);
fs.writeFileSync(cssPath, stylesCss, 'utf8');

// 3. Sync CACHE_NAME in public/sw.js
const swPath = path.join(root, 'public', 'sw.js');
let swJs = fs.readFileSync(swPath, 'utf8');
swJs = replaceAndCount(
  swJs,
  /const CACHE_NAME = '[^']+';/g,
  () => `const CACHE_NAME = 'maudoku-offline-v${ver}';`,
  'public/sw.js CACHE_NAME',
  1,
  1
);
fs.writeFileSync(swPath, swJs, 'utf8');

// 4. Sync Current Version in README.md
const readmePath = path.join(root, 'README.md');
let readme = fs.readFileSync(readmePath, 'utf8');
readme = replaceAndCount(
  readme,
  /\*\*Current Version:\*\* `v[^`]+`/g,
  () => `**Current Version:** \`v${ver}\``,
  'README.md Current Version',
  1,
  1
);
fs.writeFileSync(readmePath, readme, 'utf8');

console.log(`Synced MauDoku version v${ver} across index.html, styles.css, sw.js, and README.md`);
