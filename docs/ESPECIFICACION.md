# DX Analytics, by EUROPESIP: especificación

Versión de la especificación: 0.2 (módulo 0.2.0). Prefijo de código, eventos del DOM y del `dataLayer`: `dxan`.

DX Analytics **no decide nada sobre el consentimiento**: lo decide DX Cookie Consent, by EUROPESIP (o el gestor de
consentimiento que haya). DX Analytics define **qué se mide** en un portal HCL DX y a qué destinos se envía, y solo lo
envía cuando el consentimiento lo permite.

> **Antes de activar la analítica.** Recuerda que, si activas la analítica, debes tener en cuenta la normativa de
> cookies y privacidad de cada región y si el usuario debe ser informado o dar su consentimiento previamente. Te
> recomendamos usar un gestor de consentimiento de cookies, como por ejemplo
> [DX Cookie Consent, by EUROPESIP](https://www.europesip.com/es/europesip/productos/dx-cookie-consent).
> (El módulo muestra este aviso en ES, EN y AR en la consola cuando hay destinos activos y no encuentra DX Cookie
> Consent; ver 6.3.)

## 1. Carga

```html
<!-- 1. DX Cookie Consent (decide qué puede ejecutarse) -->
<script type="application/json" id="dxcc-config">{ ... }</script>
<script src="dx-cookie-consent.js"></script>
<!-- 2. DX Analytics (después de DX Cookie Consent; en la cabecera o al final del body) -->
<div id="dxan-context" hidden data-content-title="..." ...></div>           <!-- contexto de HCL DX (WCM) -->
<script type="application/json" id="dxan-config">{ ... }</script>          <!-- configuración (WCM) -->
<script src="dx-analytics.js"></script>
```

Orden de la configuración (cada una sobrescribe a la anterior): valores por defecto, JSON de `#dxan-config`,
`window.DXAnalyticsConfig`, argumento de `DXAnalytics.init(config)`.

Arranque: el script se registra al cargarse y se inicializa en `DOMContentLoaded` (más un `setTimeout(0)`, para ir
siempre después de DX Cookie Consent). Con `autoInit: false` hay que llamar a `DXAnalytics.init()`. Está protegido
contra la doble carga (WCM puede pintarlo en cabecera y pie).

En la inicialización: lee el estado del consentimiento, construye el contexto, lo publica en el `dataLayer`
(`dxan_context`), envía o retiene el `page_view` inicial y empieza a escuchar clics, envíos de formularios, scroll,
vídeo, cambios de ruta y cambios de consentimiento.

## 2. Contexto de HCL DX (`dataLayer`)

En cada página (y en cada cambio de ruta de una Script Application) se publica:

```js
dataLayer.push({ dx: null });                  // GTM fusiona objetos: se limpia el de la página anterior
dataLayer.push({ event: 'dxan_context', dx: {
  schema: 1,
  site:    { name: 'EuropeSIP', virtualPortal: '', theme: 'ibm.portal.95BluePrintTheme' },
  page:    { id: 'Z6_4G9I0G01110000M8IIKRTO3CD0', uniqueName: 'europesip.productos', title: 'Productos',
             path: '/es/europesip/productos', type: 'content', language: 'es', siteArea: '/EuropeSip_ES/Productos',
             status: '200' },
  content: { id: '1b2c3d4e-…', title: 'Productos', authoringTemplate: 'Pagina Landing', library: 'EuropeSip_ES' },
  user:    { authenticated: false },           // id: solo si user.enabled, hay consentimiento y la página da un id (2.3)
  device:  { type: 'desktop' },                // desktop | tablet | mobile, por el ancho de la ventana (sin agente de usuario)
  module:  'dx-analytics/0.2.0'
}});
```

### 2.1 De dónde sale cada valor

| Campo | Prioridad (gana la primera que tenga valor) |
|---|---|
| `page.language` | `language` del contexto (WCM `[Plugin:Locale]`), `ibmCfg.portalConfig.locale`, `<html lang>`, primer segmento de dos letras de la URL |
| `page.id` | `pageId` del contexto, `ibmCfg.portalConfig.currentPageOID` (temas basados en Portal 8.5), `asa.page.id` (Active Site Analytics) |
| `page.uniqueName` | `pageUniqueName` del contexto (la página o el tema lo pintan; ver `dx/wcm/`) |
| `page.title` | `pageTitle` del contexto, `document.title` |
| `page.path` | `location.pathname` sin el estado de navegación de DX (`/!ut/p/…`), sin consulta ni fragmento |
| `page.type` | `pageType` del contexto; si no, `error` (2.2), `search` (5.2), `content` (hay `contentId`) o `page` |
| `page.siteArea` | `siteAreaPath` del contexto |
| `page.status` | `status` del contexto, `[data-dxan-error]`, `<meta name="dxan:status">`, `error.titlePatterns`; si no, `200` |
| `content.*` | `contentId`, `contentTitle`, `authoringTemplate`, `library` del contexto (etiquetas WCM `[Property …]`); si faltan, `asa.wcm.content_item.title` y la biblioteca de `asa.wcm.content_item.path` |
| `site.theme` | `theme` del contexto, `ibmCfg.themeConfig.themeUniqueName` |
| `site.virtualPortal` | `virtualPortal` del contexto (`''` = portal base) |
| `user.authenticated` | `authenticated` del contexto, `ibmCfg.portalConfig.isUserLoggedIn`, la URL (`/myportal`, `/wcm/myconnect`) |

**Active Site Analytics (ASA).** Los temas de HCL DX pintan un microformato oculto (`<span class="asa.page.id">`,
`asa.wcm.content_item.path`, `asa.wcm.content_item.title`…). Si está, DX Analytics lo usa como fuente de contexto de
menor prioridad, sin configurar nada (`"asa": {"context": false}` lo desactiva). Nunca lee `asa.visitor.*` (datos del
usuario). DX Analytics no sustituye ni carga los agregadores de ASA: si un portal los mantiene (por ejemplo, el
agregador de Google Analytics de HCL), sus scripts deben quedar bloqueados por DX Cookie Consent hasta el consentimiento.

Valores vacíos o etiquetas WCM sin resolver (`[Property …]` literal) se tratan como desconocidos.

El contexto se puede dar de dos formas (las dos se fusionan con `context` de la configuración y con
`DXAnalytics.setContext()`):

- `<div id="dxan-context" hidden data-content-title="[Property … htmlencode=&quot;true&quot;]" …>`: **recomendada en
  WCM**, porque las comillas de un título no rompen nada (los atributos `data-*` se leen con `dataset`: `data-content-id`
  → `contentId`).
- `<script type="application/json" id="dxan-context">{ "contentId": "…" }</script>`.

### 2.2 Páginas de error

`page.type = 'error'` y evento `error_page` cuando la página lleva `data-dxan-error="404"` (en la plantilla o en el
diseño de error del tema), `<meta name="dxan:status" content="404">`, el contexto trae `status`, o el título cumple
una de las expresiones de `error.titlePatterns`.

### 2.3 Identificador de usuario seudónimo (opcional)

Desactivado por defecto. Con `user.enabled: true`, si el contexto trae `userId` (lo pinta el tema o una Script
Application para usuarios autenticados) **y** la categoría `user.category` está aceptada, se calcula
`SHA-256(user.salt + userId)` en el navegador (Web Crypto, solo en HTTPS), se publica `dx.user.id` (32 caracteres
hexadecimales) con el evento `dxan_user` y `gtag('set', {user_id})`. El identificador original nunca se envía. Un
identificador seudónimo sigue siendo dato personal (RGPD, considerando 26): necesita base jurídica e información.

## 3. Eventos

Cada evento lleva sus parámetros y los del contexto (`dx_page_type`, `dx_language`, `dx_page_unique_name`,
`dx_site_area`, `dx_content_id`, `dx_content_template`, `dx_virtual_portal`, `dx_authenticated` `yes|no`, `dx_device`),
pensados para registrarlos como dimensiones personalizadas de GA4 (un evento de GA4 admite 25 parámetros).

| Evento | Cuándo | Parámetros propios | GA4 (nombre enviado) |
|---|---|---|---|
| `page_view` | Al cargar la página y en cada cambio de ruta (`history.pushState`/`replaceState`/`popstate`; `#` con `spa.hash`) | `page_location` (sin consulta), `page_title`, `page_referrer` (sin consulta), `spa` | `page_view` (ver `pageView`) |
| `search` | Página de resultados (`search.paths`, o `[data-dxan-search-results]` con un parámetro de `search.params` en la URL) o envío de un formulario de búsqueda (espera hasta `search.waitForResults` ms a que aparezcan los resultados) | `search_term` (depurado, 100 caracteres), `results_count` | `search` |
| `file_download` | Clic en un enlace a un fichero (extensión de `downloads.extensions`, atributo `download`, o rendición de DAM) | `file_name`, `file_extension`, `file_source` `dam`/`wcm`/`site`/`external`, `link_url` (sin consulta), `link_text` | `file_download` |
| `outbound_click` | Clic en un enlace a otro dominio (no en `internalHosts`) | `link_url` (sin consulta), `link_domain`, `link_text` | `click` con `outbound: true` |
| `form_submit` | Envío de un formulario (no búsqueda, no boletín, no `form[data-dxan-ignore]`) | `form_id`, `form_name`, `form_type` (`leap`, `dx`, `html` o `data-dxan-form-type`), `form_destination` (sin consulta) | `form_submit` |
| `newsletter_subscribe` | Envío de un formulario de `newsletter.selector` | `form_id`, `form_name` | `sign_up` con `method: newsletter` |
| `video_start` | `play` de un `<video>`; carga de un iframe de YouTube (también el «Cargar solo este vídeo» de DX Cookie Consent) | `video_provider` `html5`/`youtube`, `video_title`, `video_id` o `video_url`, `video_duration` | `video_start` |
| `video_progress` | Al pasar cada umbral de `video.progress` | lo anterior + `video_percent`, `video_current_time` | `video_progress` |
| `video_complete` | `ended` (HTML5) o estado 0 de YouTube | lo anterior | `video_complete` |
| `scroll` | Al pasar cada umbral de `scroll.thresholds` (una vez por página vista) | `percent_scrolled` | `scroll` |
| `error_page` | Página de error (2.2) | `error_code`, `page_location` | `page_error` |
| `language_switch` | Clic en un enlace de `languages.selector` (`a[hreflang]`, `a[data-dxan-lang]`) a otro idioma | `language_from`, `language_to` | `language_switch` |

Notas:

- **Nunca** se envían valores de campos de formularios. Los textos (término de búsqueda, texto del enlace, títulos)
  pasan por un depurado que sustituye correos (`[email]`) y secuencias largas de cifras (`[number]`: teléfonos, DNI,
  tarjetas) y los recorta.
- Las URL se envían sin consulta ni fragmento (pueden llevar datos personales o tokens).
- `form_submit` y `newsletter_subscribe` miden el **envío**, no el éxito. Para medir el éxito (respuesta del servidor),
  la página llama a `DXAnalytics.track('newsletter_subscribe', {...})` y excluye el formulario con `data-dxan-ignore`.
- **HCL Leap**: los formularios de Leap incrustados en la página se reconocen por sus contenedores o su `action`
  (heurística, a confirmar con cada versión de Leap); si Leap va en un iframe, no se ve desde la página: usar su propio
  mecanismo o `postMessage`.
- **YouTube**: el inicio se mide al cargar el reproductor (los avisos de DX Cookie Consent cargan con `autoplay=1`).
  Progreso y final necesitan `enablejsapi=1` en el iframe: con `video.youtubeJsApi: true` el módulo lo añade (el
  iframe se vuelve a cargar una vez); lo correcto es que DX Cookie Consent lo genere así (petición abierta, 8).
- **Mejora de la medición de GA4**: si en GA4 está activada (desplazamiento, clics salientes, descargas, búsqueda,
  vídeo), esos eventos se duplicarían. Desactivar en GA4 lo que mida DX Analytics, o excluirlos del destino `ga4`
  (`"exclude": ["scroll"]`).

API para eventos propios: `DXAnalytics.track('nombre', {parametros})`. Se le aplican el mismo depurado, contexto y
consentimiento.

## 4. Destinos

Cada destino es `{ consentMode: boolean, send(evento) }`. `consentMode: true` significa que el destino respeta Google
Consent Mode y puede recibir eventos sin consentimiento cuando DX Cookie Consent está en modo avanzado (5.1).

| Destino | Qué hace | `consentMode` | Opciones |
|---|---|---|---|
| `datalayer` (GTM) | `dataLayer.push({dxan: null})` y `dataLayer.push({event: 'dxan_<evento>', dxan: {event, event_id, …parámetros}})` | `true` (configurable) | `name` (`dataLayer`), `eventPrefix` (`dxan_`), `consentMode`, `events`, `exclude` |
| `ga4` (gtag) | `gtag('event', nombre, {send_to: id, …})`. No carga gtag.js: lo carga DX Cookie Consent (integración `ga4` o `gtm` con una etiqueta de Google para el mismo ID) | `true` | `id`, `pageView` (`spa` por defecto: solo cambios de ruta, porque la etiqueta de Google ya envía el primero; `all`; `none`), `eventNames`, `events`, `exclude` |
| `matomo` | `_paq.push(['trackEvent', 'DX', evento, etiqueta])`, `trackSiteSearch`, `trackPageView` en cambios de ruta. No carga matomo.js: lo carga DX Cookie Consent (integración `matomo`) | `false`; con Matomo sin cookies de DX Cookie Consent 0.5 (`isCookieless('matomo')`) también antes de decidir y tras rechazar, porque Matomo no escribe cookies en ese estado | `category` (`DX`), `pageView`, `cookieless` (`inherit` por defecto, `true`, `false`), `events`, `exclude` |
| `hclDiscover` (opcional) | HCL Discover (repetición de sesiones, antes Tealeaf): `TLT.logCustomEvent('dxan_<evento>', {event_id, …parámetros})` del SDK UI Capture. Si el SDK aún no está cargado, guarda hasta 50 eventos y los envía cuando aparece (30 s como máximo). No carga el SDK: lo carga DX Cookie Consent como script bloqueado de la categoría `analytics`, porque crea la cookie de sesión `TLTSID` | `false` (solo con consentimiento) | `pageView` (`none` por defecto: Discover ya registra las cargas de página; `all`), `eventPrefix` (`dxan_`), `events`, `exclude` |
| propios | `DXAnalytics.registerDestination('mio', function (api, opciones) { return { consentMode: false, send: function (ev) {…} }; })` y `"destinations": {"mio": {...}}` | lo que declare | `type` para usar la fábrica de otro nombre |

**GTM y el modo avanzado.** Los eventos que llegan al `dataLayer` sin consentimiento solo deben activar etiquetas que
respeten Consent Mode (las de Google). Las demás etiquetas del contenedor necesitan la «comprobación de consentimiento
adicional» de GTM (`analytics_storage`), o hay que poner `"datalayer": {"consentMode": false}`.

## 5. Contrato con DX Cookie Consent

DX Analytics usa solo la API pública de DX Cookie Consent (`window.DXCookieConsent`, 0.3 y 0.4):

| Lo que usa | Para qué |
|---|---|
| `hasConsent(categoría)` | ¿Está aceptada `consent.category` (`analytics`)? |
| `getConsent()` | `null` = sin decisión (cola); `implicit: true` (0.4, perfiles opt-out y aviso) = no es una decisión del visitante |
| `getConfig().googleConsentMode` | Modo avanzado (`mode` distinto de `basic`) = se permiten eventos sin cookies a destinos con `consentMode` |
| `isCookieless('matomo')` (0.5) | Matomo funciona sin cookies antes de decidir (`requireCookieConsent`): el destino `matomo` recibe eventos en `pending` y `denied` |
| eventos `dxcc:ready`, `dxcc:changed`, `consent:changed`, `dxcc:jurisdiction` (pedido para 0.4.x) | Volver a calcular el estado; enviar la cola al aceptar; vaciarla al rechazar |
| `getJurisdiction()` (0.4) | Informativo (pruebas, depuración) |

### 5.1 Estados

| Estado | Cuándo | Destinos con `consentMode` (GTM, GA4) | Resto (Matomo, propios) |
|---|---|---|---|
| `pending` | Sin decisión (o sin DX Cookie Consent y `requireCmp: true`) | Modo avanzado: se envían (Google hace pings sin cookies `gcs=G100`). Básico: a la cola | A la cola (máximo `maxQueue`, solo esta página) |
| `granted` | `hasConsent(category)` | Se envían (y la cola) | Se envían (y la cola) |
| `denied` | Decisión sin la categoría, o retirada | Modo avanzado: se envían sin cookies. Básico: nada | Nada; la cola se vacía |
| `optout` | GPC (ver 5.2) | Nada, tampoco sin cookies | Nada |

Retirar el consentimiento: DX Cookie Consent borra las cookies y recarga la página; desde ese momento el estado es
`denied` y no sale nada más (lo comprueban las pruebas, también sin recarga).

### 5.2 Perfiles por jurisdicción (DX Cookie Consent 0.4) y GPC

- `eu-gdpr`, `uk`, `ksa-pdpl`, `uae`, `brazil-lgpd` (opt-in): nada hasta aceptar (salvo modo avanzado para Google).
- `us-opt-out`: DX Cookie Consent da `hasConsent('analytics') = true` por defecto (`implicit: true`), así que se mide
  hasta que el visitante pulsa «Do Not Sell or Share My Personal Information» (`doNotSell()`): entonces `denied`.
- **Global Privacy Control** (`navigator.globalPrivacyControl`): con `consent.honorGpc: 'auto'` (por defecto), GPC
  gana salvo que el visitante haya aceptado **expresamente** la categoría (una decisión implícita no cuenta): estado
  `optout`, sin eventos ni siquiera sin cookies. `true`: GPC gana siempre. `false`: no se mira.
- `notice-only`: se mide desde el principio (lo decide el responsable).

## 6. Configuración (`#dxan-config`)

| Clave | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `autoInit` | boolean | `true` | |
| `debug` | boolean | `false` | Cada evento en la consola |
| `consent.category` | string | `"analytics"` | Categoría de DX Cookie Consent que permite medir |
| `consent.cookieless` | `"inherit"`, `true`, `false` | `"inherit"` | Eventos sin consentimiento a destinos con `consentMode`. `inherit` = modo avanzado de DX Cookie Consent |
| `consent.requireCmp` | boolean | `true` | Sin gestor de consentimiento no se envía nada (fallo seguro). `false` solo donde la ley no exija consentimiento y el responsable lo haya decidido |
| `consent.honorGpc` | `"auto"`, `true`, `false` | `"auto"` | 5.2 |
| `consent.queueBeforeDecision` | boolean | `true` | Retener los eventos de la página hasta la decisión |
| `consent.maxQueue` | number | `50` | |
| `context` | objeto | `{}` | Valores fijos del contexto (2.1) |
| `destinations.<nombre>` | objeto | `{"datalayer": {"enabled": true}}` | 4. `enabled: false` lo desactiva |
| `events.<evento>` | boolean | todos `true` | `video` controla los tres de vídeo |
| `spa.enabled`, `spa.hash`, `spa.delay` | | `true`, `false`, `150` | Cambios de ruta; `delay` deja que la Script Application cambie el título |
| `scroll.thresholds` | number[] | `[25, 50, 75, 90]` | |
| `video.progress`, `video.youtubeJsApi` | | `[10, 25, 50, 75, 90]`, `false` | |
| `downloads.extensions`, `downloads.damPaths`, `downloads.wcmPaths` | | ver código | Qué es un fichero y de dónde viene |
| `search.params`, `search.paths`, `search.resultsSelector`, `search.formSelector`, `search.waitForResults` | | `query`, `q`, `search`, `searchTerm`, `searchText` | DX Search: ajustar al portlet o Script Application de búsqueda |
| `newsletter.selector` | string | `form[data-dxan-newsletter], form[action*="/subscription/form"]` | listmonk y formularios marcados |
| `forms.exclude` | string | `form[data-dxan-ignore]` | |
| `languages.selector` | string | `a[hreflang], a[data-dxan-lang]` | |
| `error.selector`, `error.titlePatterns` | | `[data-dxan-error]`, `[]` | |
| `internalHosts` | string[] | `[]` | Dominios que no cuentan como salientes |
| `user.enabled`, `user.salt`, `user.category` | | `false`, `""`, `"analytics"` | 2.3 |

### 6.1 API JavaScript (`window.DXAnalytics`)

| Método | Descripción |
|---|---|
| `init(config?)` | Inicializa (una vez) |
| `track(nombre, parámetros)` | Evento propio; devuelve su id o `null` |
| `page(contexto?)` | Página vista manual (Script Applications que no cambian la URL) |
| `setContext(objeto)`, `getContext()` | Contexto |
| `getConsentState()` | `pending`, `granted`, `denied`, `optout` |
| `getLog()`, `getQueue()` | Últimos 200 eventos (con estado y destinos) y cola |
| `getWarnings()`, `notice(idioma)` | Avisos (6.3) y texto del aviso en `es`, `en`, `ar` |
| `registerDestination(nombre, fábrica)` | 4 |
| `on(evento, fn)` | Atajo de `document.addEventListener('dxan:' + evento, …)` |
| `getConfig()`, `version` | |

### 6.2 Eventos del DOM

`dxan:ready` (`{context, consent, destinations}`), `dxan:event` (`{id, name, params, consent, sentTo}`),
`dxan:consent` (`{state, previous, cookieless}`), `dxan:warning` (`{code, language, message, url, requireCmp}`).

### 6.3 Aviso de normativa

Cuando hay algún destino activo y no se encuentra DX Cookie Consent, el módulo escribe en la consola (idioma de la
página; inglés si no es ES/EN/AR) y emite `dxan:warning`:

- ES: «Recuerda que, si activas la analítica, debes tener en cuenta la normativa de cookies y privacidad de cada
  región y si el usuario debe ser informado o dar su consentimiento previamente. Te recomendamos usar un gestor de
  consentimiento de cookies, como por ejemplo DX Cookie Consent, by EUROPESIP.»
  https://www.europesip.com/es/europesip/productos/dx-cookie-consent
- EN: «Remember that, if you enable analytics, you must take into account the cookie and privacy rules of each region
  and whether the user must be informed or give their consent beforehand. We recommend using a cookie consent
  manager, such as DX Cookie Consent, by EUROPESIP.» https://www.europesip.com/en/europesip/productos/dx-cookie-consent
- AR: «تذكّر أنه إذا فعّلت التحليلات، فعليك مراعاة قواعد ملفات تعريف الارتباط والخصوصية في كل منطقة، وما إذا كان يجب
  إعلام المستخدم أو الحصول على موافقته مسبقًا. ننصحك باستخدام أداة لإدارة الموافقة على ملفات تعريف الارتباط، مثل DX
  Cookie Consent, by EUROPESIP.» https://www.europesip.com/ar/europesip/productos/dx-cookie-consent

El aviso no bloquea nada: lo que se envía lo decide `consent.requireCmp`. El mismo texto está en el componente de
configuración de WCM (`dx/wcm/02-dxan-config.html`), que es lo que ve quien activa la analítica, y en la demo.

## 7. Empaquetado en HCL DX

Ver [dx/README.md](../dx/README.md): biblioteca WCM independiente del tema (componente de fichero `dxan-js`,
componente HTML `dxan-config` editable por negocio, componente HTML `dxan-context` con etiquetas WCM, componente
`dxan-head` que los incluye), inyectado con el inyector de cabecera o de pie del tema, después de DX Cookie Consent;
ayuda para Script Applications; despliegue con DX Delivery Operator o DX Transfer Studio.

## 8. Peticiones a DX Cookie Consent

1. Emitir `dxcc:jurisdiction` cuando `setJurisdiction()` cambia el perfil en tiempo de ejecución (hoy no emite
   `dxcc:changed` porque es `initial`).
2. Añadir `enablejsapi=1` (con `origin`) a los iframes de YouTube que genera, para medir progreso y final sin volver a
   cargar el reproductor.
3. Opcional: `getConsent().gpc` para no repetir la lectura de `navigator.globalPrivacyControl`.

## 9. Compatibilidad

Navegadores actuales. ES2017 sin transpilado, sin dependencias. `:has()` en `search.formSelector` es opcional (si el
navegador no lo admite, se usan las otras partes del selector).
