/*!
 * DX Analytics, by EUROPESIP - v0.2.0
 * Analytics tagging for HCL DX (DX Compose / DX Core) portals, gated by DX Cookie Consent, by EUROPESIP.
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 EuropeSIP Communications, S.L.
 */
(function (w, d) {
  'use strict';

  if (w.DXAnalytics && w.DXAnalytics.__loaded) return; // rendered twice by WCM (head + foot): keep the first

  var VERSION = '0.2.0';
  var SCHEMA = 1;

  // ---------------------------------------------------------------------------------------------------------------
  // Defaults. Business users override them with the JSON of the WCM component "dxan-config".
  // ---------------------------------------------------------------------------------------------------------------
  var DEFAULTS = {
    autoInit: true,
    debug: false,
    consent: {
      category: 'analytics',     // DX Cookie Consent category that allows measurement
      cookieless: 'inherit',     // 'inherit' (follow googleConsentMode.mode of DX Cookie Consent), true or false
      requireCmp: true,          // without DX Cookie Consent nothing is sent (fail-safe)
      honorGpc: 'auto',          // 'auto': GPC wins unless the visitor explicitly accepted; true: always; false: never
      queueBeforeDecision: true, // keep events of this page until the decision; sent on accept, dropped on reject
      maxQueue: 50
    },
    context: {},
    destinations: {
      datalayer: { enabled: true, name: 'dataLayer', eventPrefix: 'dxan_' }
    },
    events: {
      page_view: true, search: true, file_download: true, outbound_click: true, form_submit: true,
      newsletter_subscribe: true, video: true, scroll: true, error_page: true, language_switch: true
    },
    spa: { enabled: true, hash: false, delay: 150 },
    scroll: { thresholds: [25, 50, 75, 90] },
    video: { progress: [10, 25, 50, 75, 90], youtubeJsApi: false },
    downloads: {
      extensions: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'csv', 'txt', 'rtf', 'zip',
        'rar', '7z', 'gz', 'tgz', 'exe', 'msi', 'msix', 'dmg', 'pkg', 'deb', 'rpm', 'apk', 'iso', 'mp3', 'mp4', 'mov', 'epub'],
      damPaths: ['/dx/api/dam/'],
      wcmPaths: ['/wps/wcm/connect/', '/wps/wcm/myconnect/']
    },
    search: {
      params: ['query', 'q', 'search', 'searchTerm', 'searchText'],
      paths: [],                                   // regular expressions of search result pages
      resultsSelector: '[data-dxan-search-results]',
      formSelector: 'form[role="search"], form[data-dxan-search], form:has(input[type="search"])',
      waitForResults: 2000
    },
    newsletter: { selector: 'form[data-dxan-newsletter], form[action*="/subscription/form"]' },
    forms: { exclude: 'form[data-dxan-ignore]' },
    languages: { selector: 'a[hreflang], a[data-dxan-lang]' },
    error: { selector: '[data-dxan-error]', titlePatterns: [] },
    internalHosts: [],
    // Active Site Analytics (ASA) microformat of HCL DX themes (asa.page.*, asa.wcm.content_item.*): extra context
    asa: { context: true },
    user: { enabled: false, salt: '', category: 'analytics' }
  };

  // Shown to whoever enables analytics (config component, console without DX Cookie Consent, docs, demo)
  var NOTICE_URL = 'https://www.europesip.com/{lang}/europesip/productos/dx-cookie-consent';
  var NOTICE = {
    es: 'Recuerda que, si activas la analítica, debes tener en cuenta la normativa de cookies y privacidad de cada región y si el usuario debe ser informado o dar su consentimiento previamente. Te recomendamos usar un gestor de consentimiento de cookies, como por ejemplo DX Cookie Consent, by EUROPESIP.',
    en: 'Remember that, if you enable analytics, you must take into account the cookie and privacy rules of each region and whether the user must be informed or give their consent beforehand. We recommend using a cookie consent manager, such as DX Cookie Consent, by EUROPESIP.',
    ar: 'تذكّر أنه إذا فعّلت التحليلات، فعليك مراعاة قواعد ملفات تعريف الارتباط والخصوصية في كل منطقة، وما إذا كان يجب إعلام المستخدم أو الحصول على موافقته مسبقًا. ننصحك باستخدام أداة لإدارة الموافقة على ملفات تعريف الارتباط، مثل DX Cookie Consent, by EUROPESIP.'
  };
  function notice(lang) {
    var l = NOTICE[lang] ? lang : 'en';
    return { language: l, text: NOTICE[l], url: NOTICE_URL.replace('{lang}', l) };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------------------------------------------
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function merge(a, b) {
    var out = {};
    Object.keys(a || {}).forEach(function (k) { out[k] = isObj(a[k]) ? merge(a[k], {}) : a[k]; });
    Object.keys(b || {}).forEach(function (k) {
      out[k] = isObj(b[k]) && isObj(out[k]) ? merge(out[k], b[k]) : (isObj(b[k]) ? merge(b[k], {}) : b[k]);
    });
    return out;
  }
  function readJson(id) {
    var n = d.getElementById(id);
    if (!n) return {};
    // <div id="dxan-context" hidden data-content-title="..."> is safer than JSON for WCM tags (quotes in titles)
    if (n.tagName !== 'SCRIPT') { var o = {}; Object.keys(n.dataset || {}).forEach(function (k) { o[k] = n.dataset[k]; }); return o; }
    try { return JSON.parse(n.textContent || '{}'); } catch (e) { warn('invalid JSON in #' + id + ': ' + e.message); return {}; }
  }
  function warn(m) { if (w.console) console.warn('[dx-analytics] ' + m); }
  function emit(name, detail) {
    var ev;
    try { ev = new CustomEvent(name, { detail: detail }); }
    catch (e) { ev = d.createEvent('CustomEvent'); ev.initCustomEvent(name, false, false, detail); }
    d.dispatchEvent(ev);
  }
  function qsa(sel, root) { try { return Array.prototype.slice.call((root || d).querySelectorAll(sel)); } catch (e) { return []; } }
  function matches(node, sel) {
    if (!sel || !node || node.nodeType !== 1) return false;
    try { return node.matches(sel); } catch (e) {
      // :has() is not supported everywhere: try the selector list without the unsupported parts
      return String(sel).split(',').some(function (s) { try { return node.matches(s); } catch (e2) { return false; } });
    }
  }
  function closest(node, sel) {
    while (node && node.nodeType === 1) { if (matches(node, sel)) return node; node = node.parentNode; }
    return null;
  }
  // Values sent to destinations: plain text, short, and never anything that looks like personal data
  var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  var LONG_DIGITS = /\d[\d\s.-]{6,}\d/g;
  var URL_KEYS = /(^|_)(url|location|referrer|destination)$/;
  function scrub(v, max, isUrl) {
    if (v === undefined || v === null) return v;
    if (typeof v !== 'string') return v;
    // URLs (already without query string) keep their digits: host names, ports, ids in paths
    var s = isUrl ? v.replace(EMAIL, '[email]').trim() : v.replace(EMAIL, '[email]').replace(LONG_DIGITS, '[number]').replace(/\s+/g, ' ').trim();
    return s.length > (max || 100) ? s.slice(0, max || 100) : s;
  }
  function toBool(v) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'string') return /^(true|1|yes|si|sí)$/i.test(v.trim());
    return !!v;
  }
  // Empty WCM tags render as "" and unresolved ones keep their brackets: both mean "unknown"
  function clean(v) {
    if (typeof v !== 'string') return v;
    var s = v.trim();
    if (!s || /^\[(Plugin|Property|Element|Component|PathCmpnt|IDCmpnt|AuthoringTemplate)\b/i.test(s)) return undefined;
    return s;
  }
  // DX URLs can carry the encoded navigational state (/!ut/p/z1/...): drop it, the query and the hash
  function cleanPath(p) {
    p = String(p || '/');
    var i = p.indexOf('/!ut/');
    if (i !== -1) p = p.slice(0, i) || '/';
    return p.replace(/\/{2,}/g, '/');
  }
  function urlOf(href) { try { return new URL(href, w.location.href); } catch (e) { return null; } }

  // ---------------------------------------------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------------------------------------------
  var cfg = null;
  var ctxExtra = {};          // context from WCM (#dxan-context), config.context and setContext()
  var dx = null;              // current dataLayer context object
  var dests = {};             // active destinations
  var factories = {};         // registered destination factories
  var queue = [];             // events waiting for the decision
  var log = [];               // last events, for debugging
  var seq = 0;
  var lastState = null;
  var lastPath = null;
  var scrollMarks = {};
  var lastSearch = null;
  var initialized = false;
  var hashedUser = null;
  var warnings = [];

  // ---------------------------------------------------------------------------------------------------------------
  // Consent: DX Cookie Consent decides what may run
  // ---------------------------------------------------------------------------------------------------------------
  function cmp() { var c = w.DXCookieConsent; return c && typeof c.hasConsent === 'function' ? c : null; }
  function gpc() { return !!(w.navigator && w.navigator.globalPrivacyControl === true); }

  // 'granted' | 'pending' (no decision yet) | 'denied' | 'optout' (GPC / opt-out profile)
  function consentState() {
    var c = cmp(), conf = cfg.consent, cat = conf.category;
    if (!c) return conf.requireCmp ? 'pending' : (gpc() && conf.honorGpc !== false ? 'optout' : 'granted');
    var decided = null;
    try { decided = c.getConsent(); } catch (e) { decided = null; }
    // An implicit consent (opt-out / notice profiles of DX Cookie Consent >= 0.4) is not a decision of the visitor
    var explicit = decided && !decided.implicit && decided.categories && decided.categories[cat];
    if (gpc() && conf.honorGpc !== false && (conf.honorGpc === true || !explicit)) return 'optout';
    if (c.hasConsent(cat)) return 'granted';
    return decided ? 'denied' : 'pending';
  }
  // Consent Mode advanced: Google destinations may receive events while denied (Google sends cookieless pings)
  function cookielessAllowed() {
    var v = cfg.consent.cookieless;
    if (v === true || v === false) return v;
    var c = cmp();
    if (!c || typeof c.getConfig !== 'function') return false;
    var g = (c.getConfig() || {}).googleConsentMode || {};
    return !!g.enabled && g.mode !== 'basic';
  }
  function mayReceive(dest, state) {
    if (state === 'granted') return true;
    if (state === 'optout') return false;
    if (typeof dest.cookieless === 'function') return dest.cookieless();
    return !!dest.consentMode && cookielessAllowed();
  }

  function onConsent() {
    var s = consentState();
    if (s === lastState) return;
    var prev = lastState;
    lastState = s;
    if (s === 'granted') { flush(); applyUser(); }
    else if (s === 'denied' || s === 'optout') queue = [];
    emit('dxan:consent', { state: s, previous: prev, cookieless: cookielessAllowed() });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // HCL DX context
  // ---------------------------------------------------------------------------------------------------------------
  function deviceType() {
    var vw = w.innerWidth || d.documentElement.clientWidth || 1024;
    return vw < 768 ? 'mobile' : vw < 1024 ? 'tablet' : 'desktop';
  }
  function language(c) {
    var l = clean(c.language) || d.documentElement.getAttribute('lang') || '';
    if (!l) { var m = /^\/([a-z]{2})(\/|$)/i.exec(w.location.pathname); if (m) l = m[1]; }
    return String(l || '').toLowerCase().split(/[-_]/)[0] || undefined;
  }
  function errorStatus(c) {
    var s = clean(c.status) || clean(c.pageStatus);
    if (s) return String(s);
    var n = d.querySelector(cfg.error.selector);
    if (n) return n.getAttribute('data-dxan-error') || '404';
    var m = d.querySelector('meta[name="dxan:status"]');
    if (m) return m.getAttribute('content');
    var pats = cfg.error.titlePatterns || [];
    for (var i = 0; i < pats.length; i++) { try { if (new RegExp(pats[i], 'i').test(d.title)) return '404'; } catch (e) { /* bad pattern */ } }
    return undefined;
  }
  // Active Site Analytics: HCL DX themes render hidden microformat spans (asa.page.id, asa.wcm.content_item.path/title).
  // Only page and content fields are read; never asa.visitor.* (user data).
  function asaText(root, cls) {
    var n = root && root.querySelector('[class~="' + cls + '"]');
    return n ? clean(String(n.textContent || '').replace(/\s+/g, ' ')) : undefined;
  }
  function asaContext() {
    var out = {};
    if (!cfg.asa || cfg.asa.context === false) return out;
    var pg = d.getElementById('asa.page');
    if (pg) {
      var id = asaText(pg, 'asa.page.id'); if (id) out.pageId = id;
      var t = asaText(pg, 'asa.page.title'); if (t) out.pageTitle = scrub(t, 150);
    }
    var cp = asaText(d, 'asa.wcm.content_item.path');
    if (cp) {
      var parts = cp.split('/');
      out.library = parts[0];
      if (parts.length > 2) out.siteAreaPath = parts.slice(1, -1).join('/');
      var ct = asaText(d, 'asa.wcm.content_item.title'); if (ct) out.contentTitle = scrub(ct, 150);
    }
    return out;
  }
  // Portal 8.5 based themes (BluePrint, Woodburn Studio, custom) publish ibmCfg: use it when WCM gives nothing
  function themeContext() {
    var ib = w.ibmCfg || {}, pc = ib.portalConfig || {}, tc = ib.themeConfig || {}, out = {};
    if (typeof pc.isUserLoggedIn === 'boolean') out.authenticated = pc.isUserLoggedIn;
    if (pc.currentPageOID) out.pageId = String(pc.currentPageOID);
    if (pc.isVirtualPortal === false) out.virtualPortal = '';
    if (tc.themeUniqueName) out.theme = String(tc.themeUniqueName);
    if (pc.locale) out.language = String(pc.locale);
    return out;
  }
  function buildContext() {
    var c = merge(merge(asaContext(), themeContext()), merge(cfg.context, ctxExtra));
    var path = cleanPath(w.location.pathname);
    var status = errorStatus(c);
    var auth = typeof c.authenticated === 'boolean' ? c.authenticated : clean(c.authenticated);
    var isAuth = auth !== undefined ? toBool(auth) : /\/(myportal|mycontenthandler|wcm\/myconnect)(\/|$)/.test(path);
    var contentId = clean(c.contentId);
    var type = clean(c.pageType) || (status ? 'error' : isSearchPage(path) ? 'search' : contentId ? 'content' : 'page');
    var ctx = {
      schema: SCHEMA,
      site: { name: clean(c.siteName), virtualPortal: clean(c.virtualPortal) || '', theme: clean(c.theme) },
      page: {
        id: clean(c.pageId), uniqueName: clean(c.pageUniqueName), title: clean(c.pageTitle) || scrub(d.title, 150), path: path,
        type: type, language: language(c), siteArea: clean(c.siteAreaPath), status: status ? String(status) : '200'
      },
      content: { id: contentId, title: clean(c.contentTitle), authoringTemplate: clean(c.authoringTemplate), library: clean(c.library) },
      user: { authenticated: isAuth },
      device: { type: deviceType() },
      module: 'dx-analytics/' + VERSION
    };
    if (hashedUser && lastState === 'granted') ctx.user.id = hashedUser;
    return ctx;
  }
  function isSearchPage(path) {
    var s = cfg.search;
    if ((s.paths || []).some(function (p) { try { return new RegExp(p).test(path); } catch (e) { return false; } })) return true;
    return !!d.querySelector(s.resultsSelector) && !!searchTermFromUrl();
  }
  function searchTermFromUrl() {
    var q = new URLSearchParams(w.location.search);
    for (var i = 0; i < cfg.search.params.length; i++) { var v = q.get(cfg.search.params[i]); if (v) return v; }
    return null;
  }
  function resultsCount() {
    var n = d.querySelector(cfg.search.resultsSelector);
    if (!n) return undefined;
    var v = n.getAttribute('data-dxan-search-results') || n.getAttribute('data-count') || n.textContent;
    var m = /\d+/.exec(String(v || '').replace(/[.,\s](?=\d{3}\b)/g, ''));
    return m ? Number(m[0]) : undefined;
  }
  // The flat parameters added to every event (GA4 limits events to 25 parameters: keep this short)
  function contextParams() {
    return {
      dx_page_type: dx.page.type, dx_language: dx.page.language, dx_page_unique_name: dx.page.uniqueName,
      dx_site_area: dx.page.siteArea, dx_content_id: dx.content.id, dx_content_template: dx.content.authoringTemplate,
      dx_virtual_portal: dx.site.virtualPortal || undefined, dx_authenticated: dx.user.authenticated ? 'yes' : 'no',
      dx_device: dx.device.type
    };
  }
  function pushContext() {
    dx = buildContext();
    var dl = dataLayer();
    dl.push({ dx: null });              // GTM merges objects recursively: reset before the new page
    dl.push({ event: 'dxan_context', dx: dx });
  }
  function dataLayer() {
    var n = (cfg.destinations.datalayer && cfg.destinations.datalayer.name) || 'dataLayer';
    return (w[n] = w[n] || []);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Destinations
  // ---------------------------------------------------------------------------------------------------------------
  function strip(o) { var r = {}; Object.keys(o).forEach(function (k) { if (o[k] !== undefined && o[k] !== null && o[k] !== '') r[k] = o[k]; }); return r; }

  factories.datalayer = function (api, o) {
    return {
      consentMode: o.consentMode !== false, // GTM honours Consent Mode for Google tags; other tags need consent checks in GTM
      send: function (ev) {
        var dl = dataLayer();
        dl.push({ dxan: null });
        dl.push({ event: (o.eventPrefix === undefined ? 'dxan_' : o.eventPrefix) + ev.name, dxan: merge({ event: ev.name, event_id: ev.id }, ev.params) });
      }
    };
  };

  var GA4_NAMES = { outbound_click: 'click', error_page: 'page_error', newsletter_subscribe: 'sign_up' };
  factories.ga4 = function (api, o) {
    var map = merge(GA4_NAMES, o.eventNames || {});
    return {
      consentMode: o.consentMode !== false,
      send: function (ev) {
        if (ev.name === 'page_view' && !(o.pageView === 'all' || (o.pageView !== 'none' && ev.params.spa))) return;
        if (typeof w.gtag !== 'function') { w.gtag = function () { dataLayer().push(arguments); }; }
        var p = merge(ev.params, {});
        if (ev.name === 'outbound_click') p.outbound = true;
        if (ev.name === 'newsletter_subscribe') p.method = 'newsletter';
        if (o.id) p.send_to = o.id;
        delete p.spa;
        w.gtag('event', map[ev.name] || ev.name, p);
      }
    };
  };

  factories.matomo = function (api, o) {
    return {
      consentMode: false, // Matomo does not know Consent Mode: only with consent, unless it runs cookieless (below)
      // DX Cookie Consent >= 0.5 can run Matomo without cookies before the decision (requireCookieConsent)
      cookieless: function () {
        if (o.cookieless === true || o.cookieless === false) return o.cookieless;
        var c = cmp();
        return !!(c && typeof c.isCookieless === 'function' && c.isCookieless('matomo'));
      },
      send: function (ev) {
        var q = w._paq = w._paq || [], p = ev.params;
        if (ev.name === 'page_view') {
          if (!(o.pageView === 'all' || (o.pageView !== 'none' && p.spa))) return;
          q.push(['setCustomUrl', p.page_location]); q.push(['setDocumentTitle', p.page_title]); q.push(['trackPageView']);
        } else if (ev.name === 'search') q.push(['trackSiteSearch', p.search_term, p.dx_language || false, p.results_count]);
        else q.push(['trackEvent', o.category || 'DX', ev.name, p.link_url || p.file_name || p.video_title || p.form_name || p.percent_scrolled || '']);
      }
    };
  };

  // HCL Discover (session replay, formerly Tealeaf): DX events as custom events of the Discover UI Capture SDK (TLT).
  // The SDK itself sets cookies (TLTSID): load it only with consent (DX Cookie Consent script blocking).
  factories.hclDiscover = function (api, o) {
    var pending = [], timer = null;
    function ready() { return w.TLT && typeof w.TLT.logCustomEvent === 'function' && (typeof w.TLT.isInitialized !== 'function' || w.TLT.isInitialized()); }
    function flush() {
      if (!ready()) return false;
      while (pending.length) { var e = pending.shift(); try { w.TLT.logCustomEvent(e[0], e[1]); } catch (x) { warn('hclDiscover: ' + x.message); } }
      if (timer) { clearInterval(timer); timer = null; }
      return true;
    }
    return {
      consentMode: false, // Discover does not know Consent Mode: only with consent
      send: function (ev) {
        if (ev.name === 'page_view' && o.pageView !== 'all') return; // Discover records page loads itself
        pending.push([(o.eventPrefix === undefined ? 'dxan_' : o.eventPrefix) + ev.name, merge({ event_id: ev.id }, ev.params)]);
        if (pending.length > 50) pending.shift();
        if (!flush() && !timer) { var n = 0; timer = setInterval(function () { if (flush() || ++n > 60) { clearInterval(timer); timer = null; } }, 500); }
      }
    };
  };

  function buildDestinations() {
    dests = {};
    Object.keys(cfg.destinations || {}).forEach(function (name) {
      var o = cfg.destinations[name];
      if (!o || o.enabled === false) return;
      var f = factories[o.type || name];
      if (!f) { warn('unknown destination ' + name); return; }
      try { dests[name] = f(api, o); } catch (e) { warn('destination ' + name + ': ' + e.message); }
    });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Event pipeline
  // ---------------------------------------------------------------------------------------------------------------
  function enabled(name) {
    var e = cfg.events;
    if (/^video_/.test(name)) return e.video !== false;
    return e[name] !== false;
  }
  function track(name, params) {
    if (!initialized || !name) return null;
    if (DEFAULTS.events[name] !== undefined || /^video_/.test(name)) { if (!enabled(name)) return null; }
    var p = merge(contextParams(), {});
    Object.keys(params || {}).forEach(function (k) {
      p[k] = typeof params[k] === 'string' ? (URL_KEYS.test(k) ? scrub(params[k], 500, true) : scrub(params[k], 150)) : params[k];
    });
    var ev = { id: ++seq, name: String(name), params: strip(p), time: Date.now(), sent: {} };
    dispatch(ev);
    return ev.id;
  }
  function dispatch(ev) {
    var state = consentState();
    if (state !== lastState) onConsent();
    var pending = false;
    Object.keys(dests).forEach(function (n) {
      if (ev.sent[n] || !wants(n, ev.name)) return;
      if (mayReceive(dests[n], state)) {
        try { dests[n].send(ev); ev.sent[n] = true; } catch (e) { warn(n + ': ' + e.message); }
      } else pending = true;
    });
    if (pending && state === 'pending' && cfg.consent.queueBeforeDecision && queue.indexOf(ev) === -1) {
      queue.push(ev);
      if (queue.length > cfg.consent.maxQueue) queue.shift();
    }
    record(ev, state);
  }
  // destinations.<name>.events (allow list) and .exclude: e.g. leave to GA4 Enhanced measurement what it already measures
  function wants(n, name) {
    var o = cfg.destinations[n] || {};
    if (Array.isArray(o.events) && o.events.indexOf(name) === -1 && !(o.events.indexOf('video') !== -1 && /^video_/.test(name))) return false;
    if (Array.isArray(o.exclude) && (o.exclude.indexOf(name) !== -1 || (o.exclude.indexOf('video') !== -1 && /^video_/.test(name)))) return false;
    return true;
  }
  function record(ev, state) {
    var entry = { id: ev.id, name: ev.name, params: ev.params, consent: state, sentTo: Object.keys(ev.sent) };
    log.push(entry);
    if (log.length > 200) log.shift();
    if (cfg.debug && w.console) console.log('[dx-analytics]', ev.name, entry.sentTo.join(',') || '(held)', ev.params);
    emit('dxan:event', entry);
  }
  function flush() {
    var q = queue; queue = [];
    q.forEach(dispatch);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Automatic events
  // ---------------------------------------------------------------------------------------------------------------
  function pageView(spa) {
    var path = cleanPath(w.location.pathname) + (cfg.spa.hash ? w.location.hash : '');
    if (spa && path === lastPath) return;
    lastPath = path;
    scrollMarks = {};
    pushContext();
    var loc = w.location.origin + cleanPath(w.location.pathname);
    var ref = d.referrer ? (urlOf(d.referrer) || {}) : {};
    track('page_view', { page_location: loc, page_title: dx.page.title, page_referrer: spa ? undefined : (ref.origin ? ref.origin + cleanPath(ref.pathname) : undefined), spa: spa || undefined });
    if (dx.page.type === 'error') track('error_page', { error_code: dx.page.status, page_location: loc });
    var term = searchTermFromUrl();
    if (term && dx.page.type === 'search') searchEvent(term, resultsCount());
  }
  function searchEvent(term, count) {
    term = scrub(term, 100);
    if (!term) return;
    var now = Date.now();
    if (lastSearch && lastSearch.term === term && now - lastSearch.time < 5000) return;
    lastSearch = { term: term, time: now };
    track('search', { search_term: term, results_count: count });
  }

  function hookHistory() {
    ['pushState', 'replaceState'].forEach(function (m) {
      var orig = w.history[m];
      if (typeof orig !== 'function' || orig.__dxan) return;
      var patched = function () {
        var r = orig.apply(this, arguments);
        setTimeout(function () { pageView(true); }, cfg.spa.delay);
        return r;
      };
      patched.__dxan = true;
      w.history[m] = patched;
    });
    w.addEventListener('popstate', function () { setTimeout(function () { pageView(true); }, cfg.spa.delay); });
    if (cfg.spa.hash) w.addEventListener('hashchange', function () { pageView(true); });
  }

  function linkKind(a) {
    var u = urlOf(a.getAttribute('href'));
    if (!u || !/^https?:$/.test(u.protocol)) return null;
    var path = u.pathname, ext = (/\.([a-z0-9]{2,5})$/i.exec(path) || [])[1];
    ext = ext && ext.toLowerCase();
    var dl = cfg.downloads;
    var inDam = dl.damPaths.some(function (p) { return path.indexOf(p) !== -1; });
    var inWcm = dl.wcmPaths.some(function (p) { return path.indexOf(p) !== -1; });
    var isFile = a.hasAttribute('download') || (ext && dl.extensions.indexOf(ext) !== -1) || (inDam && /\/renditions?\//.test(path));
    var internal = u.host === w.location.host || cfg.internalHosts.indexOf(u.host) !== -1;
    if (isFile) return { kind: 'download', url: u, ext: ext, source: inDam ? 'dam' : inWcm ? 'wcm' : internal ? 'site' : 'external' };
    if (!internal) return { kind: 'outbound', url: u };
    return { kind: 'internal', url: u };
  }
  function onClick(e) {
    var a = closest(e.target, 'a[href]');
    if (!a) return;
    var langSel = closest(a, cfg.languages.selector);
    if (langSel) {
      var to = (a.getAttribute('data-dxan-lang') || a.getAttribute('hreflang') || '').toLowerCase().split(/[-_]/)[0];
      var from = dx && dx.page.language;
      if (to && to !== from && to !== 'x') { track('language_switch', { language_from: from, language_to: to }); return; }
    }
    var k = linkKind(a);
    if (!k) return;
    var text = scrub(a.getAttribute('aria-label') || a.textContent || '', 100);
    if (k.kind === 'download') {
      var name = decodeURIComponent(k.url.pathname.split('/').pop() || '');
      track('file_download', { file_name: scrub(name, 120), file_extension: k.ext, file_source: k.source, link_url: k.url.origin + k.url.pathname, link_text: text });
    } else if (k.kind === 'outbound') {
      track('outbound_click', { link_url: k.url.origin + k.url.pathname, link_domain: k.url.hostname, link_text: text });
    }
  }

  function formType(f) {
    var action = f.getAttribute('action') || '';
    if (closest(f, '[data-dxan-leap], .lfFormContainer, [id^="lfForm"]') || /\/forms\/(secure|anon)\/|\/apps\/(secure|anon)\//.test(action)) return 'leap';
    if (closest(f, '[data-dxan-form-type]')) return closest(f, '[data-dxan-form-type]').getAttribute('data-dxan-form-type');
    if (/\/wps\/(my)?portal|\/wps\/wcm\//.test(action)) return 'dx';
    return 'html';
  }
  function onSubmit(e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM' || matches(f, cfg.forms.exclude)) return;
    if (matches(f, cfg.newsletter.selector)) { track('newsletter_subscribe', { form_id: f.id || undefined, form_name: f.getAttribute('name') || undefined }); return; }
    if (matches(f, cfg.search.formSelector)) {
      var input = f.querySelector('input[type="search"]') || cfg.search.params.map(function (p) { return f.querySelector('[name="' + p + '"]'); }).filter(Boolean)[0];
      var term = input && input.value;
      if (!term) return;
      var t0 = Date.now(), wait = cfg.search.waitForResults;
      var check = function () {
        var c = resultsCount();
        if (c !== undefined || Date.now() - t0 >= wait) searchEvent(term, c); else setTimeout(check, 100);
      };
      // results of the previous search may still be on the page: give the new ones a moment
      setTimeout(check, 200);
      return;
    }
    var action = urlOf(f.getAttribute('action') || w.location.href);
    track('form_submit', {
      form_id: f.id || undefined, form_name: f.getAttribute('name') || f.getAttribute('aria-label') || undefined,
      form_type: formType(f), form_destination: action ? action.origin + cleanPath(action.pathname) : undefined
    });
  }

  function onScroll() {
    if (onScroll.t) return;
    onScroll.t = setTimeout(function () {
      onScroll.t = null;
      var de = d.documentElement, h = Math.max(de.scrollHeight, d.body ? d.body.scrollHeight : 0), vh = w.innerHeight;
      if (h <= vh + 10) return;
      var pct = Math.round(((w.scrollY || de.scrollTop) + vh) / h * 100);
      cfg.scroll.thresholds.forEach(function (t) {
        if (pct >= t && !scrollMarks[t]) { scrollMarks[t] = true; track('scroll', { percent_scrolled: t }); }
      });
    }, 200);
  }

  // Video: HTML5 <video> and YouTube iframes (DX Cookie Consent click-to-load placeholders or any embed)
  var videoState = typeof WeakMap === 'function' ? new WeakMap() : null;
  function vstate(key) { var s = videoState.get(key); if (!s) { s = { started: false, marks: {}, done: false }; videoState.set(key, s); } return s; }
  function videoProgress(key, params, current, duration) {
    var s = vstate(key);
    if (!duration || !isFinite(duration)) return;
    var pct = current / duration * 100;
    cfg.video.progress.forEach(function (t) {
      if (pct >= t && !s.marks[t]) { s.marks[t] = true; track('video_progress', merge(params, { video_percent: t, video_current_time: Math.round(current), video_duration: Math.round(duration) })); }
    });
  }
  function html5Params(v) {
    var src = urlOf(v.currentSrc || v.getAttribute('src') || '');
    return { video_provider: 'html5', video_title: scrub(v.getAttribute('title') || v.getAttribute('aria-label') || (src ? src.pathname.split('/').pop() : ''), 120), video_url: src ? src.origin + src.pathname : undefined };
  }
  function onMedia(e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO' || !videoState) return;
    var s = vstate(v), p = html5Params(v);
    if (e.type === 'play' && !s.started) { s.started = true; track('video_start', merge(p, { video_duration: Math.round(v.duration) || undefined })); }
    else if (e.type === 'timeupdate') videoProgress(v, p, v.currentTime, v.duration);
    else if (e.type === 'ended' && !s.done) { s.done = true; track('video_complete', merge(p, { video_duration: Math.round(v.duration) || undefined })); }
  }
  var YT = /^https:\/\/www\.(youtube|youtube-nocookie)\.com\/embed\/([^/?#]+)/;
  function ytParams(f) {
    var m = YT.exec(f.src || ''), box = closest(f, '[data-video-id]');
    return { video_provider: 'youtube', video_id: m ? m[2] : (box && box.getAttribute('data-video-id')) || undefined,
      video_title: scrub((box && box.getAttribute('data-title')) || f.getAttribute('title') || '', 120) || undefined };
  }
  function watchIframe(f) {
    if (!videoState || f.__dxan || !YT.test(f.src || '')) return;
    f.__dxan = true;
    var s = vstate(f);
    // Click-to-load embeds autoplay: loading the player is the start of the video
    if (!s.started) { s.started = true; track('video_start', ytParams(f)); }
    if (cfg.video.youtubeJsApi && !/[?&]enablejsapi=1/.test(f.src)) {
      f.src = f.src + (f.src.indexOf('?') === -1 ? '?' : '&') + 'enablejsapi=1&origin=' + encodeURIComponent(w.location.origin);
    }
    if (/[?&]enablejsapi=1/.test(f.src)) {
      f.addEventListener('load', function () {
        try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'dxan' + seq, channel: 'widget' }), '*'); } catch (e) { /* cross-origin */ }
      });
    }
  }
  function onMessage(e) {
    if (!/^https:\/\/www\.(youtube|youtube-nocookie)\.com$/.test(e.origin)) return;
    var data; try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!data || data.event !== 'infoDelivery' || !data.info) return;
    var f = qsa('iframe').filter(function (i) { return i.contentWindow === e.source; })[0];
    if (!f) return;
    var s = vstate(f), p = ytParams(f), info = data.info;
    if (info.currentTime !== undefined && info.duration) { s.duration = info.duration; videoProgress(f, p, info.currentTime, info.duration); }
    if (info.playerState === 0 && !s.done) { s.done = true; track('video_complete', merge(p, { video_duration: Math.round(s.duration || 0) || undefined })); }
  }
  function scanIframes(root) {
    if (root.tagName === 'IFRAME') watchIframe(root);
    else if (root.querySelectorAll) qsa('iframe', root).forEach(watchIframe);
  }

  // Optional pseudonymous user id: SHA-256 of salt + id, only with consent, never the id itself
  function applyUser() {
    var u = cfg.user, raw = clean(merge(cfg.context, ctxExtra).userId);
    if (!u.enabled || !raw || hashedUser || !(w.crypto && w.crypto.subtle && w.TextEncoder)) return;
    var c = cmp();
    if (!c || !c.hasConsent(u.category)) return;
    w.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(u.salt || '') + raw)).then(function (buf) {
      hashedUser = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 32);
      if (lastState !== 'granted') return;
      dataLayer().push({ event: 'dxan_user', dx: { user: { id: hashedUser } } });
      if (dests.ga4 && typeof w.gtag === 'function') w.gtag('set', { user_id: hashedUser });
    });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------------------------------------------
  function init(config) {
    if (initialized) return api;
    cfg = merge(merge(merge(DEFAULTS, readJson('dxan-config')), w.DXAnalyticsConfig || {}), config || {});
    ctxExtra = merge(readJson('dxan-context'), ctxExtra);
    initialized = true;
    buildDestinations();
    lastState = null;
    onConsent();
    d.addEventListener('consent:changed', onConsent);
    d.addEventListener('dxcc:changed', onConsent);
    d.addEventListener('dxcc:ready', onConsent);
    d.addEventListener('dxcc:jurisdiction', onConsent); // requested from DX Cookie Consent 0.4 (setJurisdiction at run time)
    if (enabled('page_view')) pageView(false); else { lastPath = cleanPath(w.location.pathname); pushContext(); }
    if (cfg.spa.enabled) hookHistory();
    d.addEventListener('click', onClick, true);
    d.addEventListener('auxclick', onClick, true);
    d.addEventListener('submit', onSubmit, true);
    w.addEventListener('scroll', onScroll, { passive: true });
    ['play', 'timeupdate', 'ended'].forEach(function (t) { d.addEventListener(t, onMedia, true); });
    w.addEventListener('message', onMessage);
    scanIframes(d);
    if (typeof MutationObserver === 'function') {
      new MutationObserver(function (list) {
        list.forEach(function (m) {
          if (m.type === 'attributes') watchIframe(m.target);
          else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scanIframes(n); });
        });
      }).observe(d.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    }
    // Analytics enabled without DX Cookie Consent: a warning, never a blocker (requireCmp decides what is sent)
    if (Object.keys(dests).length && !cmp()) {
      var n = notice(dx && dx.page.language);
      var wn = { code: 'no-consent-manager', language: n.language, message: n.text, url: n.url, requireCmp: !!cfg.consent.requireCmp };
      warnings.push(wn);
      warn(n.text + ' ' + n.url + (cfg.consent.requireCmp ? ' (consent.requireCmp: true, nothing is sent until a consent manager is present)' : ''));
      emit('dxan:warning', wn);
    }
    emit('dxan:ready', { context: dx, consent: lastState, destinations: Object.keys(dests) });
    return api;
  }

  var api = {
    __loaded: true,
    version: VERSION,
    init: init,
    track: track,
    page: function (context) { if (context) ctxExtra = merge(ctxExtra, context); lastPath = null; pageView(true); },
    setContext: function (context) { ctxExtra = merge(ctxExtra, context || {}); if (initialized) pushContext(); },
    getContext: function () { return dx ? JSON.parse(JSON.stringify(dx)) : null; },
    getConsentState: function () { return initialized ? consentState() : null; },
    getLog: function () { return log.slice(); },
    getWarnings: function () { return warnings.slice(); },
    notice: notice,
    getQueue: function () { return queue.map(function (e) { return { id: e.id, name: e.name }; }); },
    registerDestination: function (name, factory) { factories[name] = factory; if (initialized && cfg.destinations[name]) buildDestinations(); },
    getConfig: function () { return JSON.parse(JSON.stringify(cfg)); },
    on: function (name, fn) { var h = function (e) { fn(e.detail, e); }; d.addEventListener('dxan:' + name, h); return function () { d.removeEventListener('dxan:' + name, h); }; },
    _util: { scrub: scrub, cleanPath: cleanPath, clean: clean, merge: merge }
  };
  w.DXAnalytics = api;

  // Run after DX Cookie Consent (also on DOMContentLoaded): consent is known before the first page_view
  if ((w.DXAnalyticsConfig || {}).autoInit !== false && readJson('dxan-config').autoInit !== false) {
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { setTimeout(init, 0); });
    else setTimeout(init, 0);
  }
})(window, document);
