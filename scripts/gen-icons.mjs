// Gera os PNGs de ícone a partir de SVG (usa Playwright/Chromium).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const svg = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><pattern id="g" width="32" height="32" patternUnits="userSpaceOnUse">
    <path d="M32 0H0V32" fill="none" stroke="#9db8e0" stroke-width="2"/></pattern></defs>
  <rect width="512" height="512" fill="#fbfaf5"/>
  <rect width="512" height="512" fill="url(#g)"/>
  <path d="M70 0V512" stroke="#e2483d" stroke-opacity=".5" stroke-width="5"/>
  <g transform="translate(256 262) scale(${1 - pad}) rotate(-7)">
    <rect x="-130" y="-170" width="260" height="340" rx="30" fill="#fff" stroke="#1f2a44" stroke-width="14"/>
    <rect x="-130" y="-170" width="260" height="340" rx="30" fill="none" stroke="#1f2a44" stroke-width="14" transform="translate(10 14)" opacity=".18"/>
    <text x="0" y="78" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="250" text-anchor="middle" fill="#e2483d">?</text>
  </g>
</svg>`;

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, pad] of [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['maskable-512.png', 512, 0.22],
  ['apple-touch-icon.png', 180, 0.08]
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg(pad)}`);
  await page.screenshot({ path: new URL(name, out).pathname });
}
await browser.close();
console.log('ícones gerados');
