# Changelog

All notable changes to DX Analytics, by EUROPESIP. Format: [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Added
- Optional HCL integrations: the Active Site Analytics microformat of HCL DX themes (`asa.page.id`,
  `asa.wcm.content_item.*`) as a lower-priority context source (`asa.context`, on by default, never `asa.visitor.*`),
  and the `hclDiscover` destination (HCL Discover UI Capture SDK, `TLT.logCustomEvent`, consent only, no `page_view` by
  default, buffers until the SDK loads). Demo `?discover=1` and tests.

## [0.1.0] - 2026-12-07

### Added
- Browser module `src/dx-analytics.js` (no dependencies, ES2017): HCL DX context in the `dataLayer` (`dxan_context`)
  from WCM tags (`#dxan-context` as JSON or `data-*` attributes), configuration and the Portal 8.5 theme `ibmCfg`.
- Automatic events: `page_view` (also SPA / Script Application routes), `search`, `file_download` (DAM, WCM, site),
  `outbound_click`, `form_submit`, `newsletter_subscribe`, `video_start/progress/complete` (HTML5, YouTube incl. the
  click-to-load placeholders of DX Cookie Consent), `scroll`, `error_page`, `language_switch`; `track()` and `page()`.
- Destinations: GTM `dataLayer`, GA4 (`gtag`), Matomo, custom (`registerDestination`), with per-destination
  `events` / `exclude`.
- Consent gate on top of DX Cookie Consent 0.3 / 0.4: queue until the decision, cookieless events only to Consent Mode
  aware destinations in advanced mode, withdrawal, GPC, `us-opt-out` implicit consent, fail-safe without a consent
  manager.
- Regulatory notice (ES/EN/AR) when analytics is enabled without DX Cookie Consent (console, `dxan:warning`,
  `getWarnings()`, `notice()`), also in the `dxan-config` component, the docs and the demo.
- Text scrubbing (e-mails, long numbers), URLs without query strings, optional salted SHA-256 user id.
- Demo with DX Cookie Consent 0.3.0 and fake GA4; 23 tests (`node --test` + Playwright).
- HCL DX packaging: WCM components, Script Application helper, DX Delivery Operator sketch; www.europesip.com example.
- Docs: analysis, specification, product page texts (ES/EN/AR), HCL Marketplace draft.
