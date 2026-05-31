#!/usr/bin/env node
// ──────────────────────────────────────────────────────────────────────────
// Finance Dashboard — interactive setup
//
// Zero-dependency Node script. Walks you through creating `.env.local`:
//   • app name + login password
//   • Teller bank-sync credentials (optional, can add later)
//   • a strong auto-generated JWT_SECRET
//
// Run with:  npm run setup   (or: node scripts/setup.mjs)
// ──────────────────────────────────────────────────────────────────────────

import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ENV_PATH = resolve(process.cwd(), '.env.local');

// Small ANSI helpers (degrade gracefully if a terminal ignores them).
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
};
const b = (s) => `${c.bold}${s}${c.reset}`;
const dim = (s) => `${c.dim}${s}${c.reset}`;
const ok = (s) => `${c.green}${s}${c.reset}`;
const warn = (s) => `${c.yellow}${s}${c.reset}`;

const rl = createInterface({ input, output });

// Drive readline via the 'line' event with a small queue. This works for both
// an interactive TTY and piped/redirected stdin (where `rl.question` can hang
// or mis-fire on EOF). `prompt()` resolves to '' once input ends, so piping
// answers in or hitting Ctrl-D degrades gracefully instead of hanging.
const lineQueue = [];      // buffered input lines not yet consumed
const waiters = [];        // pending prompt() resolvers awaiting a line
let inputClosed = false;

rl.on('line', (line) => {
  const waiter = waiters.shift();
  if (waiter) waiter(line);
  else lineQueue.push(line);
});
rl.on('close', () => {
  inputClosed = true;
  while (waiters.length) waiters.shift()(null); // unblock anything still waiting
});

async function prompt(text) {
  output.write(text);
  let line;
  if (lineQueue.length) {
    line = lineQueue.shift();
  } else if (inputClosed) {
    line = null;
  } else {
    line = await new Promise((resolve) => waiters.push(resolve));
  }
  if (line === null) {
    output.write('\n');
    return '';
  }
  return line.trim();
}

// Ask a question; fall back to `fallback` on empty input.
async function ask(question, fallback = '') {
  const suffix = fallback ? dim(` (${fallback})`) : '';
  const answer = await prompt(`${question}${suffix}: `);
  return answer || fallback;
}

// Ask until we get a non-empty answer (giving up if stdin ends).
async function askRequired(question) {
  for (;;) {
    const answer = await prompt(`${question}: `);
    if (answer) return answer;
    if (inputClosed) {
      throw new Error('no value provided for a required field (input ended)');
    }
    console.log(warn('  This one is required — please enter a value.'));
  }
}

// Simple yes/no, defaulting to `defaultYes`.
async function confirm(question, defaultYes = false) {
  const hint = defaultYes ? 'Y/n' : 'y/N';
  const answer = (await prompt(`${question} ${dim(`[${hint}]`)} `)).toLowerCase();
  if (!answer) return defaultYes;
  return answer === 'y' || answer === 'yes';
}

// Quote a value for the .env file and escape embedded double quotes.
function envValue(value) {
  return `"${String(value).replace(/"/g, '\\"')}"`;
}

async function main() {
  console.log('');
  console.log(b('  Finance Dashboard — setup'));
  console.log(dim('  This will create a .env.local file with your configuration.'));
  console.log(dim('  Press Enter to accept the default shown in parentheses.'));
  console.log('');

  // Bail early (or back up) if .env.local already exists.
  if (existsSync(ENV_PATH)) {
    console.log(warn('  .env.local already exists.'));
    const overwrite = await confirm('  Overwrite it?', false);
    if (!overwrite) {
      console.log(dim('\n  Left your existing .env.local untouched. Nothing changed.\n'));
      rl.close();
      return;
    }
    console.log('');
  }

  // ── App branding ──────────────────────────────────────────────────────
  const appName = await ask('  App name', 'Finance Dashboard');

  // ── Auth ──────────────────────────────────────────────────────────────
  console.log('');
  console.log(dim('  Set the password you will use to log in.'));
  const password = await askRequired('  Login password');

  // Strong, auto-generated session signing secret.
  const jwtSecret = randomBytes(48).toString('hex');

  // ── Teller (optional) ─────────────────────────────────────────────────
  console.log('');
  console.log(dim('  Teller (teller.io) connects your bank. You can skip this now'));
  console.log(dim('  and add it later — the demo at /demo works without a bank.'));
  const tellerAppId = await ask('  Teller Application ID (leave blank to skip)', '');

  let tellerEnv = 'sandbox';
  if (tellerAppId) {
    console.log(dim('  Environment: sandbox (fake banks) · development (your real banks) · production'));
    tellerEnv = await ask('  Teller environment', 'sandbox');
  }

  // ── Compose .env.local ────────────────────────────────────────────────
  const lines = [
    '# Generated by `npm run setup`. Edit freely; this file is git-ignored.',
    '',
    '# App',
    `NEXT_PUBLIC_APP_NAME=${envValue(appName)}`,
    '',
    '# Auth',
    `AUTH_PASSWORD=${envValue(password)}`,
    `JWT_SECRET=${envValue(jwtSecret)}`,
    '',
    '# Teller (bank sync)',
    `NEXT_PUBLIC_TELLER_APP_ID=${envValue(tellerAppId)}`,
    `NEXT_PUBLIC_TELLER_ENV=${envValue(tellerEnv)}`,
    'TELLER_CERT_PATH="./certs/certificate.pem"',
    'TELLER_KEY_PATH="./certs/private_key.pem"',
    '',
  ];

  writeFileSync(ENV_PATH, lines.join('\n'), { encoding: 'utf-8' });

  // ── Summary + next steps ──────────────────────────────────────────────
  console.log('');
  console.log(ok('  Wrote .env.local'));
  console.log(dim('  A strong JWT_SECRET was generated for you.'));
  console.log('');
  console.log(b('  Next steps'));
  if (!tellerAppId) {
    console.log(`    ${dim('•')} ${ok('1.')} Start the app:        ${b('npm run dev')}`);
    console.log(`    ${dim('•')} ${ok('2.')} Open:                 ${b('http://localhost:3000')}`);
    console.log(`    ${dim('•')} ${ok('3.')} Log in with the password you just set.`);
    console.log(`    ${dim('•')} ${ok('4.')} Try ${b('/demo')} for sample data, or add Teller later to sync a real bank.`);
  } else {
    console.log(`    ${dim('•')} ${ok('1.')} Download your Teller cert + key from the Teller dashboard.`);
    console.log(`    ${dim('•')} ${ok('2.')} Place them in a ${b('certs/')} folder at the project root:`);
    console.log(`         ${dim('certs/certificate.pem')}`);
    console.log(`         ${dim('certs/private_key.pem')}`);
    console.log(`    ${dim('•')} ${ok('3.')} Start the app:        ${b('npm run dev')}`);
    console.log(`    ${dim('•')} ${ok('4.')} Open:                 ${b('http://localhost:3000')}`);
    console.log(`    ${dim('•')} ${ok('5.')} Log in, then go to ${b('Settings → Connect bank')}.`);
  }
  console.log('');
  console.log(dim('  Tip: keep your fork/deployment PRIVATE — your synced data lives in src/data/.'));
  console.log('');

  rl.close();
}

main().catch((err) => {
  console.error('\n  Setup failed:', err?.message || err);
  rl.close();
  process.exit(1);
});
