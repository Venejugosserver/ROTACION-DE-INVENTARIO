# Rotia · Rotación de inventario

Panel web para elegir productos y marcas con baja rotación, simular descuentos y exportar un plan de promociones. La vista pública utiliza un catálogo ficticio identificado como **Datos de ejemplo**.

## Abrir y actualizar el panel

1. Abre la página publicada en GitHub Pages o descarga `index.html` y ábrelo con una versión actual de Chrome, Edge, Firefox o Safari.
2. Pulsa **Abrir mi corte** si tienes un archivo JSON guardado por el panel. Para empezar con los reportes originales, selecciona **Cargar Excel**.
3. Selecciona el inventario general, verifica la fecha de corte y añade uno o los dos reportes de ventas del mes. El panel toma la primera hoja de cada libro. Si cargas ambas fuentes se consideran ventas distintas en la misma moneda. Evita cargar movimientos repetidos.
4. En **Actualizar datos → Cargar histórico**, selecciona el histórico anual completo o el archivo del mes anterior. Revisa la hoja, el encabezado y las columnas detectadas. Si la cantidad ya corresponde al mes anterior, selecciona la opción de columna mensual y confírmalo.
5. En **Promociones** abre una ficha para ver el excedente y simular el descuento. **Exportar** genera un CSV de todas las filas que coinciden con la búsqueda y los filtros.
6. Antes de cerrar la pestaña, usa **Actualizar datos → Guardar corte privado**. La copia JSON incluye inventario, ventas agregadas, comparación, criterios y descuentos ajustados. Para continuar en otra sesión, vuelve a abrir esa copia.

Los archivos se procesan en el navegador. El panel no sincroniza datos entre equipos. El archivo JSON y las exportaciones contienen información comercial sin cifrar. Guárdalos en una ubicación privada, fuera de GitHub. Nunca subas reportes, cortes ni versiones con datos reales al repositorio, ni siquiera desde la interfaz web de GitHub.

## Formatos de entrada

Los encabezados se identifican sin distinguir entre mayúsculas, tildes, espacios y guiones bajos. Se admiten XLSX, XLS y CSV. Para libros grandes se recomienda XLSX. Guarda los códigos como texto para conservar los ceros iniciales.

| Fuente | Columnas |
| --- | --- |
| Inventario | Codigo, Productos, Unidad, Stock, Precio, Costo, Impuesto, estatus. Opcionales Modulo, Unidad de Negocio, Sublinea y Lineas |
| ReporteGeneral | FechaFactura, CodProducto, CantidadEnUnidadInventario, PrecioTotal. Opcionales DescrMarca y CodTrans |
| Dinámica | fecha, alterno, venta_neta, total_venta_dolar. Opcional marca |
| Histórico | Código y cantidad neta en unidades de inventario. Fecha o mes para archivos con varias fechas. También se puede elegir una columna mensual |

Se utiliza el precio de lista con impuesto y el costo unitario sin impuesto. El campo Impuesto acepta una fracción como 0,16 o un porcentaje como 16%. Las devoluciones llevan signo negativo. El panel identifica el estado Activo. Los códigos duplicados con la misma unidad se consolidan y quedan fuera de las ofertas. Si el inventario está en bultos y ReporteGeneral está en unidades, el panel interpreta el factor de expresiones como 24x500 g. Verifica los empaques y las equivalencias de marca antes de aplicar una promoción.

## Cómo se priorizan las promociones

- La rotación estimada divide la cantidad neta del mes entre el stock al corte. La mediana por marca usa productos activos con stock positivo, registro de ventas y saldo vendido no negativo. Los códigos sin movimientos vinculados se muestran por separado.
- La cobertura divide el stock entre la venta diaria. Con histórico se consideran los días transcurridos y el mes anterior completo. La variación compara ritmos diarios. Una base ausente o igual a cero no produce un porcentaje.
- Por defecto se analiza una rotación por debajo de 0,50 y un objetivo de 60 días de cobertura. El excedente se valora al costo. La prioridad aumenta si la cobertura duplica el objetivo o el ritmo cae al menos un 20%.
- Se prueban rebajas en puntos porcentuales enteros hasta un máximo inicial del 10%. El precio sin IVA debe cubrir el costo unitario. No hay un margen mínimo adicional. Si no cabe una rebaja de un punto, se sugiere una acción sin descuento.
- El engranaje permite ajustar criterios. Los descuentos propuestos requieren revisión comercial antes de su aplicación. El panel no modifica precios en sistemas externos.

## Publicación y desarrollo

En **Settings → Pages**, elige **Deploy from a branch**, rama **main**, carpeta **/(root)** y guarda. La página es estática. Los cambios de datos se realizan en el navegador sin modificar el repositorio.

Para cambiar el código utiliza Node.js 22 o superior.

```sh
npm ci
npm test
npm run build
```

Guarda también el `index.html` regenerado en el mismo commit. El archivo contiene la interfaz, el motor de cálculo, los lectores de archivos, las fuentes, los iconos y las licencias. No requiere servicios externos.
