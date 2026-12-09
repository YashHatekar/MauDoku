'use strict';

const fs = require('fs');
const path = require('path');

const pub = path.join(__dirname, 'public');
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
let css = fs.readFileSync(path.join(pub, 'styles.css'), 'utf8');
const catsJs = fs.readFileSync(path.join(pub, 'cats.js'), 'utf8');
const puzzleJs = fs.readFileSync(path.join(pub, 'puzzle.js'), 'utf8');
const appJs = fs.readFileSync(path.join(pub, 'app.js'), 'utf8');
const svg = fs.readFileSync(path.join(pub, 'icon.svg'), 'utf8');
const touchPng = fs.readFileSync(path.join(pub, 'apple-touch-icon.png'));

const svgDataUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
const touchPngDataUri = 'data:image/png;base64,' + touchPng.toString('base64');

function replaceRequired(source, pattern, replacer, label) {
  let matched = false;
  const result = source.replace(pattern, (...args) => {
    matched = true;
    return typeof replacer === 'function' ? replacer(...args) : replacer;
  });
  if (!matched) {
    throw new Error(`Offline build failed: expected pattern for ${label} did not match.`);
  }
  return result;
}

css = replaceRequired(css, /url\("icon\.svg(?:\?v=[^"]*)?"\)/g, () => `url("${svgDataUri}")`, 'styles.css icon.svg');
html = replaceRequired(html, /href="icon\.svg(?:\?v=[^"]*)?"/g, () => `href="${svgDataUri}"`, 'index.html href="icon.svg"');
html = replaceRequired(
  html,
  /href="apple-touch-icon\.png(?:\?v=[^"]*)?"/g,
  () => `href="${touchPngDataUri}"`,
  'index.html href="apple-touch-icon.png"'
);
html = replaceRequired(html, /src="icon\.svg(?:\?v=[^"]*)?"/g, () => `src="${svgDataUri}"`, 'index.html src="icon.svg"');
html = replaceRequired(
  html,
  /<link rel="manifest" href="manifest\.json(?:\?v=[^"]*)?" \/>\r?\n?/,
  () => '',
  'manifest.json'
);
html = replaceRequired(
  html,
  /<link rel="stylesheet" href="styles\.css(?:\?v=[^"]*)?" \/>/,
  () => `<style>\n${css}\n</style>`,
  'styles.css'
);
html = replaceRequired(
  html,
  /<script src="cats\.js(?:\?v=[^"]*)?"><\/script>/,
  () => `<script>\n${catsJs}\n</script>`,
  'cats.js'
);
html = replaceRequired(
  html,
  /<script src="puzzle\.js(?:\?v=[^"]*)?"><\/script>/,
  () => `<script>\n${puzzleJs}\n</script>`,
  'puzzle.js'
);
html = replaceRequired(
  html,
  /<script src="app\.js(?:\?v=[^"]*)?"><\/script>/,
  () => `<script>\n${appJs}\n</script>`,
  'app.js'
);

const outPath = path.join(__dirname, 'maudoku-offline.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built MauDoku offline bundle: ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
