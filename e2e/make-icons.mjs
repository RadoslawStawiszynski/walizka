// Renders PNG icons from the SVG sources using system Chrome (playwright-core, no browser download).
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const jobs = [
  ['public/icon.svg', 'public/icons/icon-192.png', 192],
  ['public/icon.svg', 'public/icons/icon-512.png', 512],
  ['public/icon-maskable.svg', 'public/icons/icon-maskable-512.png', 512],
];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [src, out, size] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const svg = readFileSync(src, 'utf8');
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: out, omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons done');
