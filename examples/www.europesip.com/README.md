# Despliegue real: www.europesip.com

Portal DX Compose CF239 con tema basado en BluePrint, con DX Cookie Consent 0.4.0 (perfil `eu-gdpr`, Consent Mode
avanzado, GTM `GTM-PPQSKJKS` con GA4 `G-XQ6ERBKG6C`) en el componente `Banner-Cookies` que inyecta el pie del tema.

| Qué | Dónde |
|---|---|
| `dx-analytics.js` | Componente de fichero WCM `dxan-js` (biblioteca `EuropeSip_DS`), servido en `/wps/wcm/connect/9649da4b-33b9-40bb-915c-b4c9e60b5d3c/dx-analytics.js?MOD=AJPERES&v=0.1.0` |
| Configuración, contexto y carga | Componente HTML `dxan-loader` (misma biblioteca): [dxan-loader.html](dxan-loader.html) |
| Inyección | **Pendiente**: una línea en el inyector de pie, justo después de `Banner-Cookies` (decisión de Andrés; el inyector es compartido) |

Decisiones de este sitio:

- Destinos: `dataLayer` (eventos `dxan_*` para futuras etiquetas de GTM) y GA4 por `gtag('event', …, {send_to})`, que
  recoge la etiqueta de Google cargada por GTM (comprobado: llegan a `region1.google-analytics.com/g/collect`).
- `page_view` lo sigue enviando la etiqueta de GA4 de GTM (`pageView: "spa"`). `scroll` no se envía a GA4 porque la
  medición mejorada de GA4 ya mide el 90 % (`exclude: ["scroll"]`); sí va al `dataLayer`.
- Boletín: formulario `#nl-form` del pie (`sign_up` en GA4). Se mide el envío, no la confirmación.

Verificación (7-dic-2026, Playwright, ES/EN/AR, inyectando el componente en la respuesta HTML sin tocar el portal):
antes de decidir, los eventos llegan a GA4 sin cookies (`gcs=G100`); tras aceptar, con cookies (`G101`):
`file_download`, `click` (saliente), `sign_up`, `language_switch`; sin errores de JavaScript y sin cambio de altura
de la página.
