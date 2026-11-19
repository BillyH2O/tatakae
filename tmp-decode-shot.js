const fs = require('fs');
const p =
  'C:/Users/MrFruit/.cursor/browser-logs/cdp-response-Page.captureScreenshot-2026-10-29T08-58-45-116Z.json';
const j = JSON.parse(fs.readFileSync(p, 'utf8'));
const data = j.data || (j.result && j.result.data);
const out = 'C:/Users/MrFruit/AppData/Local/Temp/cursor/screenshots/wide-home.jpg';
fs.writeFileSync(out, Buffer.from(data, 'base64'));
console.log('ok', data.length);
