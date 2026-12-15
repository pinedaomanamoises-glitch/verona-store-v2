# Verona Store v2

Gestor de pedidos de pastes para Verona. Versión nueva, en un solo archivo
`index.html`, pensada para publicarse con GitHub Pages y compartirse con un link.

El repositorio anterior `verona-store` se conserva intacto mientras esta
versión trabaja. Cuando la v2 lleve unos meses jalando bien, el anterior se
puede eliminar por completo.

## Funciones

- Pedidos por cliente con ticket y total a cobrar.
- **Mejor promoción automática** según la cantidad de pastes: combina y
  repite las promociones configuradas y deja el resto a $25.
  Promociones actuales: 4 por $90, 5 por $110 y 6 por $130.
- Pedido **“Extras” por defecto** al abrir la app por primera vez y al
  reiniciar el día, con botón para editar cantidades por sabor y guardar.
  Se vende a $25 sin promoción. Una casilla permite dejar las cantidades
  editadas como predeterminadas.
- Intérprete de mensajes tipo WhatsApp en el navegador, sin backend ni
  claves de API: detecta cantidades, sabores y nombre del cliente.
- Vista **Para Panadero**: piezas por sabor, costo, venta esperada, ganancia
  estimada y reporte listo para copiar a WhatsApp.
- Catálogo de 20 pastes, costo $14 y venta $25.

## Datos

Los pedidos se guardan en el navegador de cada dispositivo (`localStorage`).
Cada teléfono o computadora tiene su propia copia del día.

## Publicar con GitHub Pages

1. En el repositorio, **Settings → Pages**.
2. Source: **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. El link queda como `https://pinedaomanamoises-glitch.github.io/verona-store-v2/`.

## Actualizar

Editar `index.html` y subir el cambio a la rama `main`. Las promociones se
configuran en la constante `PROMOCIONES` del script y el catálogo en
`PRODUCTOS_BASE`.
