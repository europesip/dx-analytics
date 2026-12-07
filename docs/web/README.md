# Textos de la página de producto (para el equipo web)

Página `/{es,en,ar}/europesip/productos/dx-analytics`, con el mismo esquema que las demás fichas de productos de
www.europesip.com (`textos-{idioma}.json` del flujo de publicación): `seo`, `hero`, `secciones` (las tres primeras son
los bloques de la cabecera; el resto, las tarjetas «En detalle»), `funciones`, `faq`, `disponibilidad`, `software`,
`docs`, `videos` (vacío: el bloque de vídeo no se pinta) y `enlaces_relacionados` (el primero, **DX Cookie Consent**,
producto relacionado).

| Idioma | Fichero | Título SEO (≤ 60) | Descripción SEO (≤ 155) |
|---|---|---|---|
| ES | [producto-es.json](producto-es.json) | EuropeSIP \| DX Analytics para HCL DX (36) | 150 caracteres |
| EN | [producto-en.json](producto-en.json) | EuropeSIP \| DX Analytics for HCL DX (35) | 134 caracteres |
| AR | [producto-ar.json](producto-ar.json) | EuropeSIP \| DX Analytics لبوابات HCL DX (39) | 122 caracteres |

Reglas: «código abierto» / licencia MIT (nunca «gratis»); DX Analytics no es un producto de HCL; sin nombres de
clientes. El aviso de normativa (pregunta frecuente 3) debe mantenerse en los tres idiomas.

Tarjeta (listado de productos y HCL DX): título «DX Analytics», texto = `hero.entradilla`, enlace «Ver producto».
Imagen: captura de la demo (contexto, dataLayer y registro de eventos).
