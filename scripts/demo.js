#!/usr/bin/env node
'use strict';
// Opens Fizexte on a separate demo data folder, filled with mock data. Your real data is not touched.
//   npm run demo          create demo-data/ if missing, then start the app on it
//   npm run demo:reset    regenerate demo-data/ (dates relative to today), then start
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const electron = require('electron'); // path to the Electron binary when required from Node
const { generateDemoData } = require('./demo/generateDemoData');

const ROOT = path.join(__dirname, '..');
const DEMO_DIR = path.join(ROOT, 'demo-data');
const reset = process.argv.includes('--reset');

function seed() {
  fs.rmSync(DEMO_DIR, { recursive: true, force: true });
  fs.mkdirSync(DEMO_DIR, { recursive: true });
  const data = generateDemoData();
  for (const [name, content] of Object.entries(data)) {
    fs.writeFileSync(path.join(DEMO_DIR, `${name}.json`), JSON.stringify(content, null, 2));
  }
  const hours = data.sessions.reduce((sum, s) => sum + s.durationSec, 0) / 3600;
  console.log(`Demo data: ${data.types.length} types, ${data.timers.length} timers, ${data.sessions.length} sessions (${hours.toFixed(0)} h) in ${DEMO_DIR}`);
}

if (reset || !fs.existsSync(path.join(DEMO_DIR, 'sessions.json'))) seed();
else console.log(`Using existing demo data in ${DEMO_DIR} (npm run demo:reset to regenerate)`);

const args = [ROOT, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];
const child = spawn(electron, args, { stdio: 'inherit', env: { ...process.env, FIZEXTE_DATA_DIR: DEMO_DIR } });
child.on('exit', (code) => process.exit(code ?? 0));
