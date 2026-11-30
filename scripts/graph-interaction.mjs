import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',headless:true});
const report={environment:'Headless Chromium, local production export; browser emulation, not a physical device',measurements:[]};
try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await context.addInitScript(()=>localStorage.setItem('threemelo-consent',JSON.stringify({analytics:false})));
  const page=await context.newPage();await page.goto(`${process.env.GRAPH_URL||'http://127.0.0.1:4186'}/3d-graphing-calculator/`);await expect(page.locator('.graph-results')).toContainText('visible triangles');
  report.initialWebglCanvasCount=await page.locator('.graph-viewport canvas').count();let start=performance.now();await page.locator('.graph-viewport').scrollIntoViewIfNeeded();await expect(page.getByRole('button',{name:'Fit all',exact:true})).toBeEnabled();report.measurements.push({name:'Cold mobile scroll to WebGL ready',ms:Math.round(performance.now()-start)});
  for(const expression of ['x+y','sin(x)*cos(y)','exp(-(x^2+y^2))']){await page.getByLabel('Quick z expression',{exact:true}).fill(expression);start=performance.now();await page.getByRole('button',{name:'Plot quick input',exact:true}).click();await expect(page.locator('.graph-results')).toContainText('Processing');await expect(page.locator('.graph-results')).toContainText('visible triangles');report.measurements.push({name:'Explicit plot at resolution 60',ms:Math.round(performance.now()-start)});}
  await page.setViewportSize({width:1440,height:1000});await page.getByLabel('Plot action',{exact:true}).selectOption('replace');start=performance.now();await page.getByRole('button',{name:'Plot Implicit sphere',exact:true}).click();await expect(page.locator('.graph-results')).toContainText('Processing');await expect(page.locator('.graph-results')).toContainText('visible triangles');report.measurements.push({name:'Implicit sphere at resolution 28',ms:Math.round(performance.now()-start)});
}finally{fs.writeFileSync('.audit/graph/interaction.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report,null,2));
