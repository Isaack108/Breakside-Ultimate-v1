// Makes the PNG icons in brand/ from the SVGs beside them. Run it after replacing
// one of those SVGs: phones and browser tabs use the PNGs. It needs npm install,
// and once on a new computer: npx playwright install chromium
//
// Usage: npm run icons

import fs from 'node:fs';
import { chromium } from 'playwright';

const BRAND = new URL('../brand/', import.meta.url);
const SIZES = { 'tab-icon': [16, 32], 'app-icon': [180, 192, 512], 'app-icon-maskable': [512] };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for(const [name, sizes] of Object.entries(SIZES)){
  const svg = fs.readFileSync(new URL(name + '.svg', BRAND)).toString('base64');
  for(const size of sizes){
    await page.setViewportSize({ width: size, height: size });
    await page.setContent('<body style="margin:0"><img style="display:block;width:100%" src="data:image/svg+xml;base64,' + svg + '">');
    await page.screenshot({ path: new URL(name + '-' + size + '.png', BRAND).pathname, omitBackground: true });
    console.log('brand/' + name + '-' + size + '.png');
  }
}
await browser.close();
