# DX Analytics, by EUROPESIP: análisis

Fecha: 7 de diciembre de 2026. Estado: prueba de concepto 0.1.0 (módulo, demo, pruebas) y verificación en
www.europesip.com sin tocar elementos compartidos. Este documento no es asesoramiento jurídico.

## 1. El problema

Un portal HCL DX (DX Compose o DX Core) suele medirse con una etiqueta de Google Tag Manager o de GA4 pegada en el
tema. Eso da páginas vistas y poco más, y deja tres huecos:

1. **Falta el contexto de HCL DX.** GA4 ve URLs, no sabe qué es una página de portal, un área de sitio, un contenido,
   una plantilla de autoría, un portal virtual ni si el visitante está autenticado. Las preguntas de negocio («¿qué
   plantilla convierte mejor?», «¿qué área del sitio genera descargas?», «¿qué portal virtual tiene más búsquedas sin
   resultados?») no se pueden responder.
2. **Los eventos propios de un portal no se miden solos.** Búsquedas de DX Search con su número de resultados,
   descargas de DAM o de componentes de fichero WCM, formularios (WCM, HCL Leap), vídeos con carga al hacer clic,
   cambios de idioma, páginas 404, cambios de ruta de Script Applications (que no recargan la página).
3. **El consentimiento se gestiona aparte, y mal.** La etiqueta se carga antes del consentimiento, o se bloquea entera
   y no se mide nada, o cada evento personalizado comprueba (o no) el consentimiento a su manera.

DX Cookie Consent, by EUROPESIP resuelve el tercer punto: decide **qué puede ejecutarse**. DX Analytics resuelve los
dos primeros: aporta **qué medir** en un portal HCL DX, de serie, y lo envía solo cuando el consentimiento lo permite.

## 2. Qué necesita medir un sitio HCL DX

| Pregunta | Dato | Evento / contexto |
|---|---|---|
| ¿Qué se lee? | Páginas por área de sitio, contenido, plantilla de autoría, idioma | `page_view` + `dx.page`, `dx.content` |
| ¿Qué buscan y no encuentran? | Término y número de resultados | `search` (`results_count = 0`) |
| ¿Qué se descarga? | Ficheros de DAM, WCM o del sitio | `file_download` (`file_source`) |
| ¿A dónde se van? | Dominios de salida | `outbound_click` |
| ¿Convierte? | Envíos de formularios, suscripciones | `form_submit`, `newsletter_subscribe` |
| ¿Se ven los vídeos? | Inicio, progreso, final | `video_*` |
| ¿Se lee hasta el final? | Profundidad de desplazamiento | `scroll` |
| ¿Qué está roto? | 404 y páginas de error, con la página de origen | `error_page` + `page_referrer` |
| ¿Sirve el multiidioma? | Cambios de idioma, idioma de cada visita | `language_switch`, `dx.page.language` |
| ¿Qué usa cada público? | Anónimo frente a autenticado, portal virtual, dispositivo | `dx.user.authenticated`, `dx.site.virtualPortal`, `dx.device.type` |
| ¿Funcionan las Script Applications? | Rutas internas | `page_view` con `spa: true` |

Lo que **no** debe medirse: valores de formularios, correos, nombres, identificadores de usuario en claro, URLs con
parámetros (pueden llevar tokens o datos personales). El módulo depura los textos y quita las consultas de las URL.

## 3. Alternativas

| Opción | Qué da | Qué le falta para HCL DX |
|---|---|---|
| Etiqueta GA4 en el tema + medición mejorada | Páginas, desplazamiento al 90 %, clics salientes, descargas por extensión, búsqueda por parámetro, YouTube con API | Sin contexto de DX; no ve DAM sin extensión, ni Script Applications, ni formularios de Leap; no sabe del consentimiento por sí mismo |
| GTM con disparadores propios | Todo es posible | Cada portal se configura a mano, sin el contexto de DX (habría que extraerlo del DOM con variables frágiles); se pierde al cambiar de tema |
| Active Site Analytics (WebSphere Portal 8.x, agregadores ASA del tema) | Metadatos de página y portlet en el DOM | Pensado para IBM Digital Analytics/Coremetrics; sin eventos modernos, sin Consent Mode. DX Analytics lee su microformato como contexto (sin datos del visitante) |
| Adobe Client Data Layer (ACDL, MIT) / W3C CEDDL | Un estándar de capa de datos | Genérico: no rellena nada de DX; pensado para Adobe Launch. DX Analytics podría publicar también en formato ACDL (adaptador, fase 3) |
| Matomo Tag Manager, Piwik PRO | Gestor de etiquetas y analítica con opción europea | Igual que GTM: hay que construir el contexto de DX |
| Plausible, Umami, Simple Analytics | Analítica ligera sin cookies | Pocos eventos, sin contexto de DX; su exención del consentimiento depende del país (ver 4) |
| HCL Discover (repetición de sesiones) | Experiencia de usuario, errores | Producto de licencia, complementario; DX Analytics puede enviarle sus eventos (destino opcional `hclDiscover`) |

Conclusión: no hay nada que dé **contexto de HCL DX + eventos de portal + respeto al consentimiento** listo para usar.
DX Analytics se apoya en los destinos que ya existen (GA4, GTM, Matomo) en lugar de competir con ellos.

## 4. Privacidad por región

DX Analytics no decide la base jurídica: la decide el responsable con DX Cookie Consent y su perfil por jurisdicción
(0.4). Lo que DX Analytics garantiza es técnico: nada sale sin el estado que corresponde, y nunca datos personales
evidentes.

| Región | Regla para analítica | Cómo lo aplica DX Analytics |
|---|---|---|
| UE / EEE (ePrivacy art. 5.3, RGPD; CEPD Directrices 2/2023; AEPD, Guía de cookies 2023) | Consentimiento previo para cookies y para pings que leen o envían información del dispositivo. La CNIL publica condiciones de exención para medición de audiencia muy limitada; en España no hay una exención general para analítica: consultar con la asesoría | Perfil `eu-gdpr`: cola hasta decidir; modo avanzado de Consent Mode solo si el responsable lo decide (riesgo legal documentado en DX Cookie Consent) |
| Reino Unido (UK GDPR, PECR; Data (Use and Access) Act 2025) | Consentimiento; la ley de 2025 introduce excepciones limitadas para fines estadísticos (comprobar entrada en vigor y condiciones) | Perfil `uk` |
| EE. UU. (CCPA/CPRA y leyes estatales) | Opt-out de venta o intercambio; GPC obligatorio en California | Perfil `us-opt-out`: se mide hasta «Do Not Sell or Share»; GPC = `optout` |
| Arabia Saudí (PDPL), EAU (PDPL federal, DIFC, ADGM) | Consentimiento; avisos de transferencias internacionales | Perfiles `ksa-pdpl`, `uae` (opt-in) |
| Brasil (LGPD, guía de cookies de la ANPD) | Consentimiento para analítica no esencial | Perfil `brazil-lgpd` |

Además:

- **Transferencias internacionales**: GA4 envía datos a Google (EE. UU.; Marco de Privacidad de Datos UE-EE. UU. desde
  julio de 2023). Para no depender de ello: Matomo autoalojado (destino `matomo`) en el mismo clúster.
- **Identificador seudónimo** (opcional): sigue siendo dato personal; solo con consentimiento y si el responsable lo
  activa.
- **Aviso al activar la analítica**: el componente de configuración, la consola (sin gestor de consentimiento), la
  documentación y la demo recuerdan en ES/EN/AR la normativa y recomiendan un gestor de consentimiento.

## 5. Arquitectura

```
          WCM (biblioteca «DX Analytics»)                         Navegador
 ┌───────────────────────────────────────────┐   ┌─────────────────────────────────────────────────────────┐
 │ dxan-context  [Plugin:Locale] [Property…] │──▶│ #dxan-context ─┐                                         │
 │ dxan-config   JSON editable por negocio   │──▶│ #dxan-config  ─┤                                         │
 │ dxan-js       componente de fichero       │──▶│ dx-analytics.js│                                         │
 └───────────────────────────────────────────┘   │   contexto DX ─┴▶ dataLayer {event:'dxan_context', dx}   │
   tema (ibmCfg: página, sesión, tema) ─────────▶│   detectores: clic, submit, scroll, vídeo, rutas         │
                                                 │        │                                                 │
 DX Cookie Consent ─ hasConsent / eventos ──────▶│   puerta de consentimiento (pending/granted/denied/optout)│
                                                 │        ├──▶ datalayer (GTM)   consentMode               │
                                                 │        ├──▶ ga4 (gtag)        consentMode               │
                                                 │        ├──▶ matomo            solo con consentimiento   │
                                                 │        └──▶ propios (registerDestination)               │
                                                 └─────────────────────────────────────────────────────────┘
```

Decisiones:

- **Sin dependencias, ES2017, sin compilación** (igual que DX Cookie Consent): se publica tal cual como componente de
  fichero WCM. Unos 36 KB sin minificar (11 KB comprimido).
- **No carga ninguna etiqueta.** GTM, gtag.js y matomo.js los carga DX Cookie Consent (sus integraciones), que es quien
  sabe cuándo. DX Analytics solo escribe en sus colas (`dataLayer`, `_paq`). Así hay un único punto que decide.
- **Cola de la página** hasta la decisión: si el visitante acepta, la página vista y lo que hizo antes de aceptar se
  envían; si rechaza, se descartan. No se guarda nada en el navegador.
- **Nombres de GA4 recomendados** (`file_download`, `search`, `click` con `outbound`, `sign_up`, `video_*`) para que
  los informes estándar de GA4 funcionen; en el `dataLayer`, prefijo `dxan_` para no chocar con los eventos de GTM.
- **Contexto con atributos `data-*`** en WCM: un título con comillas no rompe el JSON.
- **Fallo seguro**: sin gestor de consentimiento no se envía nada (`requireCmp: true`), pero se avisa.

## 6. Empaquetado

Igual que DX Cookie Consent: una biblioteca WCM independiente del tema.

| Pieza | Tipo | Quién la edita |
|---|---|---|
| `dxan-js` | Componente de fichero (`text/js`) | Nadie: se actualiza con cada versión |
| `dxan-config` | Componente HTML con el JSON de configuración y el aviso de normativa en ES/EN/AR | Negocio (con flujo y versiones de WCM) |
| `dxan-context` | Componente HTML con etiquetas WCM (`[Plugin:Locale]`, `[Property …]`) | Desarrollo, una vez por sitio |
| `dxan-head` | Componente HTML que incluye los tres (o `dxan-loader` con todo junto) | Se pone en el inyector de cabecera o de pie del tema, después de DX Cookie Consent |

Opciones de inyección: parámetro de página `wcmHeadInjectorID`/`wcmFootInjectorID` (temas BluePrint/Woodburn), módulo
de tema (contribución), o el inyector que ya pinte DX Cookie Consent (caso de www.europesip.com). Script Applications:
`DXAnalytics.page()` y `DXAnalytics.track()` (`dx/script-app/`). Despliegue: export de la biblioteca como artefacto
ORAS e importación con DX Delivery Operator (`DXWCMLibraryImport`, sin sobrescribir `dxan-config`) o con DX Transfer
Studio.

## 7. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Etiquetas WCM `[Property context="current" …]` sin contexto en un inyector del tema | Contexto de contenido vacío | El módulo trata vacío como desconocido; `ibmCfg` da página, sesión y tema; verificar en CF239 cada etiqueta en el sitio real |
| Duplicados con la medición mejorada de GA4 | Eventos dobles | `exclude` por destino; documentado |
| GTM con etiquetas que no respetan Consent Mode | Envío sin consentimiento en modo avanzado | Comprobación de consentimiento adicional en GTM o `consentMode: false` |
| HCL Leap en iframe | No se ve el envío | `postMessage` o la medición de Leap |
| Cambios de DX Cookie Consent | Contrato roto | Solo API pública; pruebas contra 0.3 (copia) y 0.4 (`DXCC_SRC`) |
| Actualizar el código pisa la configuración de negocio | Pérdida de cambios | Componentes separados; importación sin `overwrite` |

## 8. Hoja de ruta

| Fase | Contenido |
|---|---|
| 0.1 (hecho) | Módulo, demo, 22 pruebas (una solo con DX Cookie Consent 0.4), verificación en www.europesip.com sin tocar elementos compartidos |
| 0.2 | Instalación en www.europesip.com (una línea en el inyector de pie), biblioteca WCM exportable, manifiestos del operador probados, minificado |
| 0.3 | Plantilla de contenedor GTM (JSON importable), script de dimensiones personalizadas de GA4, plantilla de Looker Studio, notas de exportación a BigQuery, adaptador ACDL |
| 0.4 | Matomo autoalojado en el clúster (destino probado) y paneles de Grafana sobre su base de datos |
| 0.5 | Medición en servidor (GTM de servidor o proxy de Matomo en el mismo dominio) |
| 1.0 | Ficha en el HCL Marketplace junto a DX Cookie Consent |
