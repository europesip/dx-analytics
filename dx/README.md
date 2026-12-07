# Instalación en HCL DX

DX Analytics, by EUROPESIP se instala igual que DX Cookie Consent: una biblioteca WCM independiente del tema, sin WAR
ni cambios en el servidor. Funciona en DX Compose y DX Core. **Requisito: DX Cookie Consent (u otro gestor de
consentimiento) cargado antes.**

> **Antes de activar la analítica.** Recuerda que, si activas la analítica, debes tener en cuenta la normativa de
> cookies y privacidad de cada región y si el usuario debe ser informado o dar su consentimiento previamente. Te
> recomendamos usar un gestor de consentimiento de cookies, como por ejemplo
> [DX Cookie Consent, by EUROPESIP](https://www.europesip.com/es/europesip/productos/dx-cookie-consent).

## 1. Biblioteca WCM «DX Analytics»

| Componente | Tipo | Contenido |
|---|---|---|
| `dxan-js` | Componente de fichero | `src/dx-analytics.js`, subido con `Content-Type: text/js` (ver abajo) |
| `dxan-config` | Componente HTML | [wcm/02-dxan-config.html](wcm/02-dxan-config.html): JSON de configuración y aviso de normativa ES/EN/AR. Lo edita negocio |
| `dxan-context` | Componente HTML | [wcm/03-dxan-context.html](wcm/03-dxan-context.html): contexto con etiquetas WCM |
| `dxan-head` | Componente HTML | [wcm/01-dxan-head.html](wcm/01-dxan-head.html): incluye los tres; es lo que se inyecta |

Subir el JS por la API REST de WCM (CF239):

1. `POST /wps/mycontenthandler/wcmrest/LibraryFileComponent` con una entrada JSON (`type`, `name`, `title`, enlace
   `library`).
2. `PUT /wps/mycontenthandler/wcmrest/LibraryFileComponent/<id>` con el fichero como cuerpo y
   **`Content-Type: text/js`**: DX deduce el tipo MIME del subtipo; `application/javascript` o `text/javascript` dan
   `unknown/unknown` y el navegador no lo ejecuta (`X-Content-Type-Options: nosniff`).
3. URL pública: `/wps/wcm/connect/<id del recurso>/dx-analytics.js?MOD=AJPERES&v=<versión>` (el id del recurso está en
   `content.resourceUri`). Cambiar `v=` con cada versión.

## 2. Inyección (después de DX Cookie Consent)

- **Temas BluePrint / Woodburn Studio**: parámetro de página `wcmHeadInjectorID` o `wcmFootInjectorID` con el id de un
  componente que incluya `dxcc-head` y después `dxan-head` (o `[Component]` de `dxan-head` en el inyector que ya
  exista). Ver [operator/01-wcm-library-import.yaml](operator/01-wcm-library-import.yaml).
- **Cualquier tema basado en Portal 8.5**: contribución de módulo de tema, como `dx-cookie-consent/dx/theme`.
- **Sitio que ya inyecta DX Cookie Consent**: una línea más justo después. Ejemplo real:
  [examples/www.europesip.com](../examples/www.europesip.com/README.md).

En la cabecera o al final del `body`: da igual para el orden, porque el módulo se inicializa en `DOMContentLoaded`
después de DX Cookie Consent. En la cabecera, el `dataLayer` tiene el contexto antes de que GTM procese `gtm.js`.

## 3. Página de búsqueda, errores y formularios

- **DX Search**: indicar en `search.paths` la URL de la página de resultados y marcar el número de resultados con
  `data-dxan-search-results="<n>"` (plantilla de presentación de resultados o la Script Application de búsqueda).
- **404**: `data-dxan-error="404"` en el diseño de error del tema o en el contenido de la página de error.
- **Boletín**: `data-dxan-newsletter` en el formulario (o `newsletter.selector`).
- **Excluir un formulario**: `data-dxan-ignore`.
- **HCL Leap**: los formularios incrustados se detectan por heurística; si van en un iframe, usar `postMessage`.

## 4. Script Applications

Los cambios de ruta con `history.pushState` se miden solos. Para vistas que no cambian la URL o eventos propios:
[script-app/dxan-helper.js](script-app/dxan-helper.js) (`dxanPage`, `dxanTrack`, `dxanContext`). Funciona aunque DX
Analytics no esté en la página.

## 5. Despliegue con DX Delivery Operator o DX Transfer Studio

Exportar la biblioteca «DX Analytics» e importarla con `DXWCMLibraryImport` **sin sobrescribir** (`overwrite: false`)
para no pisar la configuración de negocio de `dxan-config` al actualizar `dxan-js`
([operator/01-wcm-library-import.yaml](operator/01-wcm-library-import.yaml), boceto). Con DX Transfer Studio: plan de
transferencia de la biblioteca de un portal a otro (export e import independientes, sin sindicación).
