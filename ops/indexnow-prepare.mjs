#!/usr/bin/env node
// IndexNow readiness + payload builder. OFFLINE ONLY: this script never calls any API.
// It verifies the key files and writes the JSON a trusted host job could POST to
// https://api.indexnow.org/indexnow (spec: https://www.indexnow.org/documentation, max 10,000 URLs/post).
//   node ops/indexnow-prepare.mjs [--since YYYY-MM-DD] [--out file.json]
// Without --since, every sitemap URL is included. The key is public by design (it is served at
// /<key>.txt), but is read from the key file at run time and is not stored in the repo payload unless --out is given.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const host = 'digisciencetechsol.com';
const key = fs.readFileSync(path.join(root, 'indexnow-key.txt'), 'utf8').trim();
const errors = [];
if (!/^[A-Za-z0-9-]{8,128}$/.test(key)) errors.push('key must be 8-128 chars of a-z, A-Z, 0-9, dash');
const keyFile = path.join(root, `${key}.txt`);
if (!fs.existsSync(keyFile)) errors.push(`missing root key file ${key}.txt`);
else if (fs.readFileSync(keyFile, 'utf8').trim() !== key) errors.push('key file content does not equal the key');

const since = arg('--since');
const xml = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]*)<\/lastmod>)?/g)]
  .filter((m) => !since || (m[2] && m[2] >= since)).map((m) => m[1]);
for (const u of urls) if (new URL(u).host !== host) errors.push(`foreign host in urlList: ${u}`);
if (urls.length > 10000) errors.push('more than 10,000 URLs; split the post');
if (errors.length) { console.error('NOT READY:\n- ' + errors.join('\n- ')); process.exit(1); }

const payload = { host, key, keyLocation: `https://${host}/${key}.txt`, urlList: urls };
const out = arg('--out');
if (out) fs.writeFileSync(out, JSON.stringify(payload, null, 2) + '\n');
console.log(`IndexNow READY (offline check only, nothing sent): ${urls.length} URL(s)${since ? ` with lastmod >= ${since}` : ''}; keyLocation ${payload.keyLocation}${out ? `; wrote ${out}` : ''}`);
