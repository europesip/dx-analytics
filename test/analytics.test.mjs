// SPDX-License-Identifier: MIT
// Copyright (c) 2026 EuropeSIP Communications, S.L.
// End-to-end tests in headless Chromium (Playwright) with DX Cookie Consent. Run: node --test test/
// PLAYWRIGHT can point to any Playwright install: PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs
// DXCC_SRC can point to another DX Cookie Consent build (directory with dx-cookie-consent.js/.css), e.g. a 0.4 branch.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(process.env.PLAYWRIGHT ? pathToFileURL(process.env.PLAYWRIGHT).href : 'playwright');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.pdf': 'application/pdf' };
const DXCC = process.env.DXCC_SRC ? path.resolve(process.env.DXCC_SRC) : path.join(ROOT, 'demo/vendor/dx-cookie-consent');

let server, base, browser;

before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let file;
    if (url.pathname.startsWith('/demo/vendor/dx-cookie-consent/')) file = path.join(DXCC, path.basename(url.pathname));
    else if (url.pathname.startsWith('/demo/app/')) file = path.join(ROOT, 'demo/index.html'); // SPA routes
    else file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) && !file.startsWith(DXCC)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

// A fresh context per test; requests outside the local server are blocked and recorded (no tracking leaves the box)
async function open(query = '', { init, page: pg = 'index.html' } = {}) {
  const context = await browser.newContext();
  const external = [];
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(base)) return route.continue();
    external.push(u);
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (init) await page.addInitScript(init);
  await page.goto(`${base}/demo/${pg}${query}`);
  await page.waitForFunction(() => window.DXAnalytics && window.DXAnalytics.getContext() !== null);
  return { context, page, external, errors };
}
// Events that reached each destination
const dxanEvents = (page) => page.evaluate(() => (window.dataLayer || []).filter((e) => e && typeof e.event === 'string' && e.event.startsWith('dxan_') && e.event !== 'dxan_context').map((e) => ({ ...e.dxan, event: e.event })));
const gtagEvents = (page) => page.evaluate(() => (window.dataLayer || []).filter((e) => e && e[0] === 'event').map((e) => ({ name: e[1], ...e[2] })));
const paq = (page) => page.evaluate(() => (window._paq || []).map((e) => Array.from(e)));
const state = (page) => page.evaluate(() => DXAnalytics.getConsentState());
const settle = (page, ms = 400) => page.waitForTimeout(ms);
// Click a link without leaving the page: DX Analytics measures in the capture phase, the demo then cancels navigation
async function clickNoNav(page, sel) {
  await page.evaluate((s) => { const a = document.querySelector(s); a.addEventListener('click', (e) => e.preventDefault(), { once: true }); }, sel);
  await page.click(sel);
}
async function acceptAll(page) { await page.evaluate(() => DXCookieConsent.acceptAll()); await settle(page); }

test('context: HCL DX dataLayer on every page, no personal data', async () => {
  const { context, page, errors } = await open();
  const ctx = await page.evaluate(() => (window.dataLayer || []).find((e) => e && e.event === 'dxan_context').dx);
  assert.equal(ctx.page.uniqueName, 'demo.home');
  assert.equal(ctx.page.type, 'content');
  assert.equal(ctx.page.language, 'es');
  assert.equal(ctx.page.siteArea, '/Demo/Inicio');
  assert.equal(ctx.content.authoringTemplate, 'Pagina Landing');
  assert.equal(ctx.site.theme, 'Woodburn Studio');
  assert.equal(ctx.user.authenticated, false);
  assert.equal(ctx.user.id, undefined);
  assert.match(ctx.device.type, /^(desktop|tablet|mobile)$/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('basic mode: no event reaches any destination before consent, nothing leaves the browser', async () => {
  const { context, page, external } = await open('?gcm=basic');
  assert.equal(await state(page), 'pending');
  await clickNoNav(page, '#dl-pdf');
  await clickNoNav(page, '#out');
  await page.click('#search button');
  await settle(page, 800);
  assert.deepEqual(await dxanEvents(page), []);
  assert.deepEqual(await gtagEvents(page), []);
  assert.ok((await page.evaluate(() => DXAnalytics.getQueue().length)) >= 3, 'events wait in the queue');
  assert.equal(await page.evaluate(() => !!(window.__dxccDemo || {}).ga4), false, 'GA4 not loaded');
  assert.deepEqual(external, []);
  await context.close();
});

test('after consent: queued events are sent, new events flow to dataLayer and GA4', async () => {
  const { context, page } = await open('?gcm=basic');
  await clickNoNav(page, '#dl-pdf');
  await acceptAll(page);
  assert.equal(await state(page), 'granted');
  let ev = await dxanEvents(page);
  assert.deepEqual(ev.map((e) => e.event).slice(0, 2), ['dxan_page_view', 'dxan_file_download'], 'queue flushed in order');
  assert.equal(ev[0].dx_page_unique_name, 'demo.home');
  await clickNoNav(page, '#out');
  await settle(page);
  ev = await dxanEvents(page);
  const out = ev.find((e) => e.event === 'dxan_outbound_click');
  assert.equal(out.link_url, 'https://www.example.com/pagina', 'no query string');
  assert.equal(out.link_domain, 'www.example.com');
  const g = await gtagEvents(page);
  assert.ok(g.some((e) => e.name === 'click' && e.outbound === true && e.send_to === 'G-DEMO000000'));
  assert.ok(g.some((e) => e.name === 'file_download' && e.file_extension === 'pdf'));
  assert.equal(await page.evaluate(() => DXAnalytics.getQueue().length), 0);
  await context.close();
});

test('reject: queue dropped and nothing is ever sent', async () => {
  const { context, page } = await open('?gcm=basic');
  await page.evaluate(() => DXCookieConsent.rejectAll());
  await settle(page);
  assert.equal(await state(page), 'denied');
  await clickNoNav(page, '#out');
  await settle(page);
  assert.deepEqual(await dxanEvents(page), []);
  assert.deepEqual(await gtagEvents(page), []);
  assert.equal(await page.evaluate(() => DXAnalytics.getQueue().length), 0);
  await context.close();
});

test('withdrawal stops events at once and after the reload', async () => {
  const { context, page } = await open('?gcm=basic&reload=0');
  await acceptAll(page);
  const before = (await dxanEvents(page)).length;
  assert.ok(before >= 1);
  await page.evaluate(() => DXCookieConsent.accept([])); // keep only the necessary category
  await settle(page);
  assert.equal(await state(page), 'denied');
  await clickNoNav(page, '#out');
  await clickNoNav(page, '#dl-pdf');
  await settle(page);
  assert.equal((await dxanEvents(page)).length, before, 'no event after withdrawal');
  await page.reload();
  await page.waitForFunction(() => window.DXAnalytics && DXAnalytics.getContext());
  await settle(page);
  assert.equal(await state(page), 'denied');
  assert.deepEqual(await dxanEvents(page), []);
  await context.close();
});

test('SPA / Script Application route change sends page_view with the new path', async () => {
  const { context, page } = await open('?gcm=basic');
  await acceptAll(page);
  await page.click('#spa-servicios');
  await settle(page, 500);
  await page.click('#spa-servicios'); // same route again: no duplicate
  await settle(page, 500);
  const pv = (await dxanEvents(page)).filter((e) => e.event === 'dxan_page_view');
  assert.equal(pv.length, 2);
  assert.equal(pv[1].spa, true);
  assert.match(pv[1].page_location, /^http:\/\/127\.0\.0\.1:\d+\/demo\/app\/servicios$/, 'URL digits kept');
  assert.equal(await page.evaluate(() => DXAnalytics.getContext().page.path), '/demo/app/servicios');
  const g = (await gtagEvents(page)).filter((e) => e.name === 'page_view');
  assert.ok(g.length >= 1 && g.at(-1).page_location.endsWith('/demo/app/servicios'));
  await context.close();
});

test('file downloads: site file, WCM file component and DAM rendition', async () => {
  const { context, page } = await open('?gcm=basic');
  await acceptAll(page);
  for (const s of ['#dl-pdf', '#dl-wcm', '#dl-dam']) await clickNoNav(page, s);
  await settle(page);
  const dl = (await dxanEvents(page)).filter((e) => e.event === 'dxan_file_download');
  assert.deepEqual(dl.map((e) => e.file_source), ['site', 'wcm', 'dam']);
  assert.equal(dl[0].file_name, 'ficha-producto.pdf');
  assert.equal(dl[1].file_extension, 'docx');
  assert.ok(!dl[2].link_url.includes('?'), 'no query string');
  await context.close();
});

test('search: term and results count, personal data removed from the term', async () => {
  const { context, page } = await open('?gcm=basic');
  await acceptAll(page);
  await page.click('#search button');
  await settle(page, 900);
  await page.fill('#q', 'contacto persona@example.com 600 123 456');
  await page.click('#search button');
  await settle(page, 900);
  const s = (await dxanEvents(page)).filter((e) => e.event === 'dxan_search');
  assert.equal(s.length, 2);
  assert.equal(s[0].search_term, 'dx compose');
  assert.equal(s[0].results_count, 3);
  assert.equal(s[1].search_term, 'contacto [email] [number]');
  assert.ok((await gtagEvents(page)).some((e) => e.name === 'search' && e.search_term === 'dx compose'));
  await context.close();
});

test('forms: form_submit and newsletter_subscribe without field values', async () => {
  const { context, page } = await open('?gcm=basic');
  await acceptAll(page);
  await page.click('#contacto button');
  await page.click('#newsletter button');
  await settle(page);
  const ev = await dxanEvents(page);
  const f = ev.find((e) => e.event === 'dxan_form_submit');
  assert.equal(f.form_id, 'contacto');
  assert.equal(f.form_type, 'dx');
  assert.ok(ev.some((e) => e.event === 'dxan_newsletter_subscribe'));
  assert.ok(!JSON.stringify(await page.evaluate(() => window.dataLayer)).includes('persona@example.com'));
  await context.close();
});

test('Consent Mode advanced: Google destinations get cookieless events before consent, Matomo waits', async () => {
  const { context, page } = await open('?gcm=advanced&matomo=1');
  await settle(page);
  assert.equal(await state(page), 'pending');
  const ev = await dxanEvents(page);
  assert.ok(ev.some((e) => e.event === 'dxan_page_view'), 'dataLayer (GTM) gets it while denied');
  assert.deepEqual(await paq(page), [], 'Matomo gets nothing');
  const cm = await page.evaluate(() => window.dataLayer.filter((e) => e && e[0] === 'consent').map((e) => [e[1], e[2].analytics_storage]));
  assert.deepEqual(cm[0], ['default', 'denied'], 'Google tags see analytics_storage denied');
  await acceptAll(page);
  const p = await paq(page);
  assert.ok(p.some((e) => e[0] === 'trackPageView'), 'Matomo gets the queued page_view after consent');
  await context.close();
});

test('Matomo cookieless mode of DX Cookie Consent 0.5: Matomo gets events before consent and after a rejection', async () => {
  const { context, page } = await open('?gcm=basic&matomo=cookieless');
  await page.waitForFunction(() => window.__dxccDemo && window.__dxccDemo.matomo);
  assert.equal(await page.evaluate(() => DXCookieConsent.isCookieless('matomo')), true);
  await clickNoNav(page, '#out');
  await settle(page);
  const calls = () => page.evaluate(() => window.__dxccDemo.matomoCalls || []);
  assert.ok((await calls()).includes('trackEvent'), 'event sent to Matomo before the decision');
  assert.ok(!(await gtagEvents(page)).some((e) => e.name === 'click'), 'GA4 still waits (Consent Mode basic)');
  assert.ok(!(await context.cookies()).some((c) => c.name.startsWith('_pk_')), 'no Matomo cookie');
  await page.click('.dxcc-banner [data-dxcc-action=reject]');
  const before = (await calls()).filter((c) => c === 'trackEvent').length;
  await clickNoNav(page, '#out');
  await settle(page);
  assert.ok((await calls()).filter((c) => c === 'trackEvent').length > before, 'still measured without cookies after reject');
  assert.ok(!(await context.cookies()).some((c) => c.name.startsWith('_pk_')));
  await context.close();
});

test('Global Privacy Control: no events at all (not even cookieless) until an explicit accept', async () => {
  const { context, page } = await open('?gcm=advanced', { init: () => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }) });
  await settle(page);
  assert.equal(await state(page), 'optout');
  await clickNoNav(page, '#out');
  await settle(page);
  assert.deepEqual(await dxanEvents(page), []);
  await acceptAll(page);
  assert.equal(await state(page), 'granted', 'explicit consent wins over GPC in honorGpc "auto"');
  await context.close();
});

test('video: YouTube click-to-load placeholder and HTML5 progress', async () => {
  const { context, page } = await open('?gcm=basic');
  await page.evaluate(() => DXCookieConsent.accept(['analytics']));
  await settle(page);
  await page.click('#yt .dxcc-placeholder .dxcc-btn--primary'); // «Cargar solo este vídeo»
  await settle(page);
  await page.evaluate(() => {
    const v = document.getElementById('html5');
    let t = 0;
    Object.defineProperty(v, 'duration', { get: () => 100 });
    Object.defineProperty(v, 'currentTime', { get: () => t });
    v.dispatchEvent(new Event('play'));
    for (t of [10, 30, 60]) v.dispatchEvent(new Event('timeupdate'));
    t = 100; v.dispatchEvent(new Event('timeupdate')); v.dispatchEvent(new Event('ended'));
  });
  await settle(page);
  const ev = await dxanEvents(page);
  const yt = ev.find((e) => e.event === 'dxan_video_start' && e.video_provider === 'youtube');
  assert.equal(yt.video_id, 'llELFYA2Mkw');
  assert.equal(yt.video_title, 'DX Installer Wizard, by EuropeSIP');
  const h = ev.filter((e) => e.video_provider === 'html5').map((e) => e.event + (e.video_percent ? ':' + e.video_percent : ''));
  assert.deepEqual(h, ['dxan_video_start', 'dxan_video_progress:25', 'dxan_video_progress:50', 'dxan_video_progress:75', 'dxan_video_complete']);
  await context.close();
});

test('language switch, scroll depth and 404 page', async () => {
  const { context, page, errors } = await open('?gcm=basic');
  await acceptAll(page);
  await clickNoNav(page, '#lang-en');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await settle(page, 600);
  const ev = await dxanEvents(page);
  const ls = ev.find((e) => e.event === 'dxan_language_switch');
  assert.deepEqual([ls.language_from, ls.language_to], ['es', 'en']);
  assert.deepEqual(ev.filter((e) => e.event === 'dxan_scroll').map((e) => e.percent_scrolled), [25, 50, 75, 90]);
  assert.deepEqual(errors, []);
  await page.goto(`${base}/demo/404.html`); // same context: consent already given
  await page.waitForFunction(() => window.DXAnalytics && DXAnalytics.getContext());
  await settle(page);
  const e404 = await dxanEvents(page);
  assert.equal(await page.evaluate(() => DXAnalytics.getContext().page.type), 'error');
  assert.ok(e404.some((e) => e.event === 'dxan_error_page' && e.error_code === '404'));
  await context.close();
});

// DX Cookie Consent >= 0.4 only (jurisdiction profiles): run with DXCC_SRC=/path/to/dx-cookie-consent/src
test('us-opt-out profile: measured by default, GPC and «Do Not Sell or Share» stop it', async (t) => {
  const probe = await open('?gcm=basic');
  const has04 = await probe.page.evaluate(() => typeof DXCookieConsent.getJurisdiction === 'function');
  await probe.context.close();
  if (!has04) return t.skip('DX Cookie Consent < 0.4 (set DXCC_SRC to a 0.4 build)');
  const { context, page } = await open('?gcm=basic&jur=us-opt-out&reload=0');
  await settle(page);
  assert.equal(await state(page), 'granted', 'opt-out model: on until the visitor opts out');
  assert.ok((await dxanEvents(page)).some((e) => e.event === 'dxan_page_view'));
  await page.evaluate(() => (DXCookieConsent.doNotSell || DXCookieConsent.optOut || (() => DXCookieConsent.accept([])))());
  await settle(page);
  assert.notEqual(await state(page), 'granted');
  const n = (await dxanEvents(page)).length;
  await clickNoNav(page, '#out');
  await settle(page);
  assert.equal((await dxanEvents(page)).length, n, 'nothing after «Do Not Sell or Share»');
  await context.close();
  const gpc = await open('?gcm=basic&jur=us-opt-out', { init: () => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }) });
  await settle(gpc.page);
  assert.equal(await state(gpc.page), 'optout');
  assert.deepEqual(await dxanEvents(gpc.page), []);
  await gpc.context.close();
});

test('Portal 8.5 theme context (ibmCfg) fills what WCM does not give', async () => {
  const { context, page } = await open('?gcm=basic', { init: () => { window.ibmCfg = { portalConfig: { isUserLoggedIn: true, currentPageOID: 'Z6_TEST0000000000000000000', isVirtualPortal: false, locale: 'es' }, themeConfig: { themeUniqueName: 'ibm.portal.95BluePrintTheme' } }; } });
  const ctx = await page.evaluate(() => DXAnalytics.getContext());
  assert.equal(ctx.page.id, 'Z6_TEST0000000000000000000');
  assert.equal(ctx.site.theme, 'Woodburn Studio', 'WCM context wins over the theme');
  assert.equal(ctx.user.authenticated, false, 'WCM context wins over the theme');
  await context.close();
});

test('Active Site Analytics microformat (asa.page.id, asa.wcm.content_item) fills the context, never asa.visitor', async () => {
  const { context, page } = await open('?gcm=basic');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div class="asa.page asa-hidden" id="asa.page"><span class="asa.page.id">Z6_ASA0000000000000000000</span></div>'
      + '<span class="asa.wcm.content_item.path" style="display:none">europesip_es/europesip/home/seo</span>'
      + '<span class="asa.wcm.content_item.title" style="display:none">Inicio</span>'
      + '<span class="asa.visitor.id" style="display:none">uid=jdoe,o=people</span>');
    DXAnalytics.setContext({});
  });
  const ctx = await page.evaluate(() => DXAnalytics.getContext());
  assert.equal(ctx.page.id, 'Z6_ASA0000000000000000000');
  assert.ok(!JSON.stringify(ctx).includes('jdoe'), 'no visitor data');
  await context.close();
});

test('HCL Discover destination: DX events as TLT custom events, only after consent, no page_view by default', async () => {
  const { context, page } = await open('?gcm=advanced&discover=1');
  await clickNoNav(page, '#out');
  await settle(page);
  assert.equal((await page.evaluate(() => window.__tlt.length)), 0, 'nothing before consent, not even in advanced mode');
  await acceptAll(page);
  await clickNoNav(page, '#out');
  await settle(page);
  const tlt = await page.evaluate(() => window.__tlt);
  assert.ok(tlt.some((e) => e.name === 'dxan_outbound_click' && e.data.event_id), 'custom event logged');
  assert.ok(!tlt.some((e) => e.name === 'dxan_page_view'), 'Discover records page loads itself');
  assert.ok(!JSON.stringify(tlt).includes('@'), 'no e-mail addresses');
  await context.close();
});

test('context from data attributes (WCM tags with quotes) and per-destination event filters', async () => {
  const context = await browser.newContext();
  await context.route('**/*', async (route) => {
    const u = route.request().url();
    if (!u.startsWith(base)) return route.abort();
    if (!u.includes('/demo/index.html')) return route.continue();
    let html = fs.readFileSync(path.join(ROOT, 'demo/index.html'), 'utf8');
    html = html.replace(/<script type="application\/json" id="dxan-context">[\s\S]*?<\/script>/,
      '<div id="dxan-context" hidden data-content-title="Guía &quot;DX&quot; 2026" data-page-unique-name="demo.attrs" data-authenticated="false"></div>');
    html = html.replace('"ga4": { "enabled": true, "id": "G-DEMO000000", "pageView": "all" }', '"ga4": { "enabled": true, "id": "G-DEMO000000", "pageView": "all", "exclude": ["scroll", "outbound_click"] }');
    return route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
  });
  const page = await context.newPage();
  await page.goto(`${base}/demo/index.html?gcm=basic`);
  await page.waitForFunction(() => window.DXAnalytics && DXAnalytics.getContext());
  const ctx = await page.evaluate(() => DXAnalytics.getContext());
  assert.equal(ctx.content.title, 'Guía "DX" 2026');
  assert.equal(ctx.page.uniqueName, 'demo.attrs');
  await acceptAll(page);
  await clickNoNav(page, '#out');
  await settle(page);
  assert.ok((await dxanEvents(page)).some((e) => e.event === 'dxan_outbound_click'), 'dataLayer gets it');
  assert.ok(!(await gtagEvents(page)).some((e) => e.name === 'click'), 'GA4 excluded');
  assert.equal(await page.evaluate(() => DXAnalytics.getQueue().length), 0);
  await context.close();
});

test('analytics without DX Cookie Consent: ES/EN/AR warning in the console, nothing blocked', async () => {
  for (const [lang, word] of [['es', 'Recuerda'], ['en', 'Remember'], ['ar', 'تذكّر']]) {
    const context = await browser.newContext();
    await context.route('**/*', async (route) => {
      const u = route.request().url();
      if (!u.startsWith(base)) return route.abort();
      if (!u.includes('/demo/index.html')) return route.continue();
      let html = fs.readFileSync(path.join(ROOT, 'demo/index.html'), 'utf8');
      html = html.replace(/<script src="vendor\/dx-cookie-consent\/dx-cookie-consent\.js"><\/script>/, '')
        .replace(/DXCookieConsent\.[a-zA-Z]+\([^)]*\)/g, 'null')
        .replace('"search": { "paths": ["/buscar"] },', '"search": { "paths": ["/buscar"] }, "consent": { "requireCmp": false },');
      return route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
    });
    const page = await context.newPage();
    const warns = [], errors = [];
    page.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}/demo/index.html?lang=${lang}`);
    await page.waitForFunction(() => window.DXAnalytics && DXAnalytics.getContext());
    await settle(page);
    const w = warns.find((t) => t.includes('DX Cookie Consent, by EUROPESIP'));
    assert.ok(w && w.includes(word), `console warning in ${lang}`);
    assert.ok(w.includes(`https://www.europesip.com/${lang}/europesip/productos/dx-cookie-consent`));
    assert.equal((await page.evaluate(() => DXAnalytics.getWarnings()))[0].code, 'no-consent-manager');
    assert.equal(await state(page), 'granted', 'requireCmp: false');
    assert.ok((await dxanEvents(page)).some((e) => e.event === 'dxan_page_view'), 'events are not blocked by the warning');
    assert.ok((await page.textContent('#dxan-notice-text')).includes(word), 'the demo shows the notice');
    assert.deepEqual(errors.filter((e) => !/DXCookieConsent/.test(e)), []);
    await context.close();
  }
  const { context, page } = await open('?gcm=basic');
  assert.deepEqual(await page.evaluate(() => DXAnalytics.getWarnings()), [], 'no warning with DX Cookie Consent');
  await context.close();
});
