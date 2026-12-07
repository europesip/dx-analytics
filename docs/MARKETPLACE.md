# HCL Marketplace listing (draft, not submitted)

Draft for EUROPESIP to submit. Status: **not submitted**. Check the current Marketplace form fields and limits before
pasting; HCL reviews every listing. Submit together with (or after) DX Cookie Consent, by EUROPESIP.

## Title

**DX Analytics, by EUROPESIP**

## Short description

- **EN** (≤ 160 chars): Open-source analytics tagging for HCL DX: portal context in the dataLayer and built-in events
  for GA4, GTM or Matomo, only with consent.
- **ES** (≤ 160 caracteres): Analítica de código abierto para HCL DX: contexto del portal en el dataLayer y eventos de
  serie para GA4, GTM o Matomo, solo con consentimiento.

## Long description

### EN

DX Analytics, by EUROPESIP gives every HCL DX portal (DX Compose or DX Core) a measurement layer that understands the
portal. On every page it publishes a standard dataLayer with the HCL DX context — page type, portal page id and unique
name, WCM site area, content id, title and authoring template, language, virtual portal, anonymous or authenticated,
theme and device — written by WCM tags and the theme, never personal data.

It measures the events of a portal out of the box: page views (also Script Application route changes), DX Search
searches with their number of results, DAM and WCM file downloads, outbound links, form submissions and newsletter
sign-ups (never field values), click-to-load YouTube and HTML5 videos, reading depth, language switches and 404 pages.
Events go to the Google Tag Manager dataLayer, to Google Analytics 4 with Google's recommended event names, to Matomo,
or to custom destinations.

It is built on top of DX Cookie Consent, by EUROPESIP: Cookie Consent decides what may run; DX Analytics decides what
to measure and sends it only when consent allows it. Events wait for the visitor's decision, withdrawal stops
everything, Consent Mode advanced only lets cookieless measurements reach Google, and Global Privacy Control and the
US «Do Not Sell or Share» choice are honoured. When analytics is enabled without a consent manager, nothing is sent by
default and a notice in Spanish, English and Arabic reminds the site owner of the cookie and privacy rules of each
region.

Delivered as WCM components (file component, business-editable configuration, context component) injected by the
theme, with a helper for Script Applications; deployable with DX Delivery Operator or DX Transfer Studio. No
dependencies. Tested on www.europesip.com with its Google Tag Manager and GA4. MIT licensed; source code, tests, demo
and documentation on GitLab and GitHub.

### ES

DX Analytics, by EUROPESIP da a cada portal HCL DX (DX Compose o DX Core) una capa de medición que entiende el portal:
en cada página publica un dataLayer estándar con el contexto de HCL DX (tipo de página, identificador y nombre único de
la página, área del sitio de WCM, contenido y plantilla de autoría, idioma, portal virtual, sesión, tema y dispositivo),
escrito por etiquetas de WCM y el tema, sin datos personales.

Mide de serie páginas vistas (también rutas de Script Applications), búsquedas de DX Search con su número de
resultados, descargas de DAM y WCM, enlaces salientes, formularios y suscripciones (nunca los valores), vídeos,
profundidad de lectura, cambios de idioma y páginas 404, y los envía a Google Tag Manager, Google Analytics 4, Matomo o
destinos propios, solo cuando DX Cookie Consent lo permite. Componentes WCM, sin dependencias, licencia MIT.

## Category and tags

- Category: Digital Experience → Add-ons / Analytics
- Tags: analytics, dataLayer, Google Analytics 4, Google Tag Manager, Matomo, consent, Consent Mode v2, WCM, Script
  Applications, DX Compose

## Links

- Product page: https://www.europesip.com/en/europesip/productos/dx-analytics
- Source: https://gitlab.k3s.europesip.com/opensource/dx-analytics (mirror https://github.com/europesip/dx-analytics)
- Related: https://www.europesip.com/en/europesip/productos/dx-cookie-consent

## Compatibility

HCL DX Compose (CF239 tested) and HCL DX 9.5 with Portal 8.5 based themes (BluePrint, Woodburn Studio or custom).
Requires DX Cookie Consent, by EUROPESIP 0.3 or later (0.4 for jurisdiction profiles), or another consent manager.

## Notes for the reviewer

- Not an HCL product; HCL, HCL DX and HCL DX Compose are trademarks of HCL Technologies.
- No server-side component; no data leaves the browser except to the destinations the site owner configures, and only
  with the consent state required.
- Screenshots: demo page (context, dataLayer and event log), www.europesip.com dataLayer in the browser tools.
