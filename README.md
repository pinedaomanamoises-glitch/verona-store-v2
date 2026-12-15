# Verona Store v2

Gestor de pedidos de pastes para Verona, con el mismo diseño violeta oscuro y
las mismas funciones de la app original: pedidos, mejor promoción automática,
Extras por defecto editables, intérprete de mensajes con vista previa
(fusionar/reemplazar), ticket, deslizar para entregar/eliminar, consolidado
del panadero, reporte de WhatsApp con plantilla editable, catálogo,
categorías y promociones editables.

El repositorio anterior `verona-store` se conserva intacto mientras esta
versión trabaja. Cuando la v2 lleve unos meses jalando bien, el anterior se
puede eliminar por completo.

## Estructura

- `index.html` — pantallas y modales
- `css/styles.css` — tema violeta oscuro, Plus Jakarta Sans
- `js/app.js` — interfaz, pedidos, ticket, swipe, editores
- `js/verona.js` — mejor promoción, totales, consolidado y reporte
- `js/store.js` — estado local y configuración inicial
- `js/parser.js` — intérprete local de mensajes
- `.github/workflows/pages.yml` — despliegue a GitHub Pages

## Configuración actual

- Promociones: 4 pastes por $90, 5 por $110, 6 por $130 (mejor combinación
  automática, resto a $25).
- Extras por defecto: 24 piezas / $600, a $25 sin promoción, editables por
  sabor y restaurados al reiniciar el día.
- Catálogo: 20 pastes, costo $14, venta $25. Categorías: Pastes, Pan de
  muerto y Pizzas.

## Publicar

Settings → Pages → Deploy from a branch → `main` / (root), o con el workflow
incluido. Link: https://pinedaomanamoises-glitch.github.io/verona-store-v2/

Nota: en GitHub Pages los datos viven en el navegador de cada teléfono y el
intérprete de mensajes corre localmente. Para pedidos compartidos en tiempo
real entre teléfonos se necesitaría además un backend alojado.
