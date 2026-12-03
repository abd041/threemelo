// Bake the existing Three.js RoomEnvironment once, rather than on every visit.
import {chromium} from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
const root = path.resolve('node_modules/three');
const server = http.createServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); res.end('<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>'); return; }
  const file = path.resolve(root, '.' + req.url);
  if (!file.startsWith(root + path.sep) || !file.endsWith('.js') || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(file));
});
await new Promise(resolve => server.listen(4197, '127.0.0.1', resolve));
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
try {
  const page = await browser.newPage(); await page.goto('http://127.0.0.1:4197/');
  const result = await page.evaluate(async () => {
    const T = await import('/build/three.module.js'), {RoomEnvironment} = await import('/examples/jsm/environments/RoomEnvironment.js');
    const renderer = new T.WebGLRenderer(), room = new RoomEnvironment(), generator = new T.PMREMGenerator(renderer), target = generator.fromScene(room, .04, .1, 100, {size: 64});
    const data = new Uint16Array(target.width * target.height * 4); renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, data);
    const bytes = new Uint8Array(data.buffer); let binary = ''; for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const result = {width: target.width, height: target.height, data: btoa(binary)}; target.dispose(); generator.dispose(); room.dispose(); renderer.dispose(); renderer.forceContextLoss(); return result;
  });
  fs.mkdirSync('public/environments', {recursive: true}); const raw = Buffer.from(result.data, 'base64'), packed = gzipSync(raw, {level: 9}); fs.writeFileSync('public/environments/logo-studio.bin', raw); fs.writeFileSync('public/environments/logo-studio.bin.gz', packed); fs.writeFileSync('public/environments/logo-studio.json', JSON.stringify({width: result.width, height: result.height, format: 'RGBA16F', mapping: 'CubeUVReflectionMapping', generator: 'Three.js 0.180 RoomEnvironment PMREM, size 64'})); fs.copyFileSync('node_modules/three/LICENSE', 'public/environments/LICENSE.txt'); console.log({width: result.width, height: result.height, packedBytes: packed.length});
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
