# DX Analytics, by EUROPESIP

*Español · [English summary below](#english-summary)*

Etiquetado analítico de código abierto (licencia MIT) para portales **HCL DX** (DX Compose y DX Core). Publica en el
`dataLayer` el contexto de HCL DX de cada página y mide de serie los eventos propios de un portal (búsquedas,
descargas de DAM y WCM, formularios, vídeos, cambios de idioma, 404, rutas de Script Applications), y los envía a
Google Tag Manager, Google Analytics 4 o Matomo **solo cuando el consentimiento lo permite**.

Se construye sobre [DX Cookie Consent, by EUROPESIP](https://www.europesip.com/es/europesip/productos/dx-cookie-consent):
**DX Cookie Consent decide qué puede ejecutarse; DX Analytics aporta qué medir.** DX Cookie Consent (MIT):
[GitLab](https://gitlab.k3s.europesip.com/opensource/dx-cookie-consent) · [GitHub](https://github.com/europesip/dx-cookie-consent).
Páginas de producto: DX Analytics [ES](https://www.europesip.com/es/europesip/productos/dx-analytics) ·
[EN](https://www.europesip.com/en/europesip/productos/dx-analytics) · [AR](https://www.europesip.com/ar/europesip/productos/dx-analytics);
DX Cookie Consent [ES](https://www.europesip.com/es/europesip/productos/dx-cookie-consent) ·
[EN](https://www.europesip.com/en/europesip/productos/dx-cookie-consent) · [AR](https://www.europesip.com/ar/europesip/productos/dx-cookie-consent).

> Estado: **0.2.0**, prueba de concepto con demo y pruebas automáticas; verificado en www.europesip.com (ES, EN, AR)
> con su GTM y GA4 sin modificar elementos compartidos del portal. No es un producto de HCL. Este documento no es
> asesoramiento jurídico.

> **Antes de activar la analítica.** Recuerda que, si activas la analítica, debes tener en cuenta la normativa de
> cookies y privacidad de cada región y si el usuario debe ser informado o dar su consentimiento previamente. Te
> recomendamos usar un gestor de consentimiento de cookies, como por ejemplo
> [DX Cookie Consent, by EUROPESIP](https://www.europesip.com/es/europesip/productos/dx-cookie-consent).

## Qué hace

- **Contexto de HCL DX en el `dataLayer`** en cada página: tipo de página, identificador y nombre único de la página
  del portal, título, área de sitio de WCM, identificador, título y plantilla de autoría del contenido, idioma, portal
  virtual, anónimo o autenticado, tema y tipo de dispositivo. Sale de etiquetas WCM (`[Plugin:Locale]`,
  `[Property …]`) y de `ibmCfg` de los temas basados en Portal 8.5. **Nunca datos personales**; un identificador de
  usuario seudónimo (SHA-256 con sal) solo si se configura y hay consentimiento.
- **Eventos automáticos**: `page_view` (también cambios de ruta de Script Applications), `search` (término y número de
  resultados de DX Search), `file_download` (DAM, WCM, sitio), `outbound_click`, `form_submit` (WCM, HCL Leap si se
  detecta), `newsletter_subscribe`, `video_start/progress/complete` (YouTube con carga al hacer clic de DX Cookie
  Consent y HTML5), `scroll`, `error_page` (404), `language_switch`.
- **Destinos**: `dataLayer` de GTM, GA4 (`gtag`) y Matomo; otros con `registerDestination()`. Con el **modo sin cookies
  de Matomo** de DX Cookie Consent 0.5, Matomo recibe los eventos antes de decidir y tras rechazar (sin cookies).
- **Productos de HCL (opcional)**: lee el microformato de **Active Site Analytics** que ya pintan los temas de HCL DX
  (página y contenido WCM, nunca datos del visitante) y puede enviar los eventos a **HCL Discover** (antes Tealeaf)
  como eventos propios del SDK. La mayoría de sitios no lo necesita; ver la especificación, apartado 4.
- **Respeta el consentimiento**: nada sin la categoría `analytics`; con Consent Mode avanzado de DX Cookie Consent,
  solo eventos sin cookies a los destinos de Google; los eventos de la página esperan a la decisión (se envían al
  aceptar, se descartan al rechazar); al retirar el consentimiento se para todo; Global Privacy Control y «Do Not Sell
  or Share» del perfil `us-opt-out` (DX Cookie Consent 0.4).
- **Privacidad por diseño**: nunca valores de formularios; correos y números largos se quitan de los textos; URLs sin
  consulta; sin gestor de consentimiento no se envía nada (y se avisa en ES/EN/AR).
- **Empaquetado para HCL DX** como DX Cookie Consent: biblioteca WCM independiente del tema (componente de fichero,
  configuración editable por negocio, contexto con etiquetas WCM) inyectada en la cabecera o el pie; ayuda para Script
  Applications; despliegue con DX Delivery Operator o DX Transfer Studio. Ver [dx/README.md](dx/README.md).
- **Sin dependencias**, ES2017, unos 36 KB sin minificar (11 KB comprimido).

## Probarlo

```bash
cd dx-analytics
python3 -m http.server 8080       # o: npm run demo
# http://localhost:8080/demo/index.html                 Consent Mode básico (nada antes de aceptar)
# http://localhost:8080/demo/index.html?gcm=advanced    avanzado: eventos sin cookies a GTM/GA4 antes de decidir
# http://localhost:8080/demo/index.html?matomo=1        con el destino Matomo
# http://localhost:8080/demo/index.html?matomo=cookieless   Matomo sin cookies antes de decidir (DX Cookie Consent 0.5)
# http://localhost:8080/demo/index.html?discover=1      con el destino HCL Discover (SDK simulado)
# http://localhost:8080/demo/index.html?lang=ar         árabe
```

La demo carga una copia de DX Cookie Consent 0.5.0 (`demo/vendor/`) y muestra en vivo el contexto, el `dataLayer` y
cada evento con el estado del consentimiento y los destinos que lo recibieron. No hace seguimiento real: el ID de GA4
es ficticio y `gtag.js` es un fichero local.

### Pruebas

```bash
npm test     # node --test test/ (Node 18+, Playwright con Chromium)
PLAYWRIGHT=/ruta/a/node_modules/playwright/index.mjs npm test       # Playwright instalado en otro sitio
DXCC_SRC=../dx-cookie-consent/src npm test                          # contra otra versión de DX Cookie Consent (0.4)
```

Cubren: contexto sin datos personales; nada antes del consentimiento; cola enviada al aceptar; rechazo; retirada (sin y
con recarga); cambio de ruta de una Script Application; descargas de fichero, WCM y DAM; búsqueda con número de
resultados y término depurado; formularios sin valores; Consent Mode avanzado (GTM sí, Matomo no); GPC; vídeo YouTube
y HTML5; cambio de idioma, desplazamiento y 404; contexto del tema (`ibmCfg`); contexto con atributos; filtros por
destino; aviso sin gestor de consentimiento (ES/EN/AR); perfil `us-opt-out` (con DX Cookie Consent 0.4).

## Documentación

- [docs/ANALISIS.md](docs/ANALISIS.md): qué necesita medir un sitio HCL DX, alternativas, privacidad por región,
  arquitectura, empaquetado, riesgos y hoja de ruta.
- [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md): esquema del `dataLayer`, catálogo de eventos, destinos,
  configuración, API y contrato con DX Cookie Consent.
- [dx/README.md](dx/README.md): instalación en HCL DX (WCM, tema, Script Applications, operador).
- [docs/web/](docs/web/): textos de la página de producto (ES, EN, AR).
- [docs/MARKETPLACE.md](docs/MARKETPLACE.md): borrador de la ficha del HCL Marketplace (no enviado).

## GA4 y Tag Manager gestionados por la CMP

GA4 se carga **mediante la etiqueta de Google (`gtag.js`) o Google Tag Manager**, y **quien decide si se ejecuta es la
CMP**: DX Cookie Consent, o una CMP externa (OneTrust, Cookiebot, Didomi…) conectada a DX Cookie Consent mediante sus
adaptadores. DX Analytics no carga GA4 por su cuenta: se limita a enviar los eventos del portal a `dataLayer` / `gtag`
y solo cuando la CMP lo permite (Consent Mode básico o avanzado). En GTM, las etiquetas que no son de Google deben
llevar la comprobación de consentimiento adicional (`analytics_storage`).

## Hoja de ruta

- **GA4 / GTM con CMP externa**: probar el flujo completo con los adaptadores de OneTrust, Cookiebot y Didomi de DX
  Cookie Consent (hoy probado con el banner propio, CookieConsent v3 y Klaro!).
- **Plantilla de contenedor GTM** para HCL DX (variables `dx.*`, activadores `dxan_*`, comprobaciones de consentimiento)
  lista para importar.
- **Matomo sin cookies** en un portal real (0.2.0 ya lo soporta).
- **Más destinos**: Adobe Analytics, Piwik PRO y Plausible/Umami.

## Licencia y atribución

MIT, © 2026 EuropeSIP Communications, S.L. Ver [LICENSE](LICENSE) y [AGENTS.md](AGENTS.md) (la atribución se
mantiene en copias y derivados). HCL, HCL DX y HCL DX Compose son marcas de HCL Technologies; DX Analytics no es un
producto de HCL. Google Analytics y Google Tag Manager son marcas de Google LLC; Matomo, de InnoCraft Ltd. HCL Discover es un producto de HCL Technologies.

---

## English summary

**DX Analytics, by EUROPESIP** is open-source (MIT) analytics tagging for **HCL DX** portals (DX Compose and DX Core),
built on top of **DX Cookie Consent, by EUROPESIP** (MIT, [GitLab](https://gitlab.k3s.europesip.com/opensource/dx-cookie-consent) ·
[GitHub](https://github.com/europesip/dx-cookie-consent), [product page](https://www.europesip.com/en/europesip/productos/dx-cookie-consent)):
Cookie Consent decides *what may run*; DX Analytics provides *what to measure*. Status: **0.2.0**
([product page](https://www.europesip.com/en/europesip/productos/dx-analytics)).

- A standard `dataLayer` with HCL DX context on every page (page type, portal page id and unique name, title, WCM site
  area, content id/title/authoring template, language, virtual portal, anonymous or authenticated, theme, device),
  from WCM tags and the Portal 8.5 theme `ibmCfg`. Never personal data; an optional salted SHA-256 user id only when
  configured and consented.
- Automatic events: `page_view` (including Script Application route changes), `search` (term and results count),
  `file_download` (DAM, WCM, site), `outbound_click`, `form_submit` (WCM, HCL Leap when detectable),
  `newsletter_subscribe`, `video_*` (Cookie Consent click-to-load YouTube and HTML5), `scroll`, `error_page`,
  `language_switch`.
- Destinations: GTM `dataLayer`, GA4 (`gtag`), Matomo (also before the decision and after a rejection when DX Cookie
  Consent 0.5 runs Matomo cookieless), and custom adapters. Optional for HCL shops: Active Site
  Analytics microformat as context source (never visitor data) and an HCL Discover destination (`TLT.logCustomEvent`).
- GA4 is loaded **through the Google tag or Google Tag Manager and governed by the CMP** (DX Cookie Consent, or an
  external CMP such as OneTrust, Cookiebot or Didomi through its adapters); DX Analytics only feeds `dataLayer`/`gtag`
  when consent allows. Roadmap: end-to-end tests with external CMP adapters, an importable GTM container template for
  HCL DX, cookieless Matomo on a live portal, more destinations (Adobe Analytics, Piwik PRO, Plausible/Umami).
- Consent first: nothing without the analytics category; in Consent Mode advanced only cookieless events to Google
  destinations; page events wait for the decision; withdrawal stops everything; GPC and the `us-opt-out` profile of
  Cookie Consent 0.4 are honoured. Without a consent manager nothing is sent, and a warning (ES/EN/AR) reminds the
  site owner of the cookie and privacy rules of each region.
- Packaged for HCL DX like Cookie Consent: a theme-independent WCM library, injected in the head or footer; deployable
  with DX Delivery Operator or DX Transfer Studio. No dependencies, ES2017.

Run the demo with `python3 -m http.server 8080` and open `demo/index.html`; run the tests with `npm test`. Not an HCL
product; not legal advice. © 2026 EuropeSIP Communications, S.L., MIT licence.
