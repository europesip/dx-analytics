// SPDX-License-Identifier: MIT
// Copyright (c) 2026 EuropeSIP Communications, S.L.
// Unit tests of the pure helpers, in Node without a browser (the module runs in a vm with a minimal window).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(ROOT, 'src/dx-analytics.js'), 'utf8');
const window = { DXAnalyticsConfig: { autoInit: false }, location: { href: 'https://www.example.com/', pathname: '/' } };
const document = { getElementById: () => null, readyState: 'complete' };
vm.runInNewContext(code, { window, document, setTimeout, console });
const u = window.DXAnalytics._util;

test('scrub removes e-mails and long numbers and truncates', () => {
  assert.equal(u.scrub('mail ana@example.com now'), 'mail [email] now');
  assert.equal(u.scrub('tel 600 123 456'), 'tel [number]');
  assert.equal(u.scrub('dni 12345678Z'), 'dni [number]Z');
  assert.equal(u.scrub('x'.repeat(300)).length, 100);
  assert.equal(u.scrub('  a   b  '), 'a b');
});

test('cleanPath drops the DX navigational state', () => {
  assert.equal(u.cleanPath('/wps/portal/site/home/!ut/p/z1/04_Sj9CPykssy0xPLMnMz0vMAfI/dz/d5/L2dBISEvZ0FBIS9nQSEh/'), '/wps/portal/site/home');
  assert.equal(u.cleanPath('/es/europesip/productos'), '/es/europesip/productos');
  assert.equal(u.cleanPath('//a//b'), '/a/b');
});

test('clean treats empty and unresolved WCM tags as unknown', () => {
  assert.equal(u.clean(''), undefined);
  assert.equal(u.clean('[Property context="current" type="content" field="title"]'), undefined);
  assert.equal(u.clean('[Plugin:Locale]'), undefined);
  assert.equal(u.clean(' Inicio '), 'Inicio');
});

test('merge is deep and does not mutate', () => {
  const a = { x: { y: 1, z: 2 } };
  const m = u.merge(a, { x: { z: 3 } });
  assert.deepEqual(JSON.parse(JSON.stringify(m)), { x: { y: 1, z: 3 } });
  assert.equal(a.x.z, 2);
});

test('API surface', () => {
  const api = window.DXAnalytics;
  for (const k of ['init', 'track', 'page', 'setContext', 'getContext', 'getConsentState', 'getLog', 'getQueue', 'registerDestination', 'on', 'version']) assert.ok(k in api, k);
  assert.equal(api.track('x'), null, 'nothing before init');
});

test('scrub keeps digits of URLs (hosts, ports, ids) but still removes e-mails', () => {
  assert.equal(u.scrub('http://127.0.0.1:8080/demo/app/123456789', 500, true), 'http://127.0.0.1:8080/demo/app/123456789');
  assert.equal(u.scrub('https://x.example/a/ana@example.com', 500, true), 'https://x.example/a/[email]');
});
