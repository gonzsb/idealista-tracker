# Vivienda Radar · Obra nueva

## Production entry point
https://gonzsb.github.io/idealista-tracker/promotions.html

## Data model
- `data/sources.json`: curated source catalogue, geographic coverage and scan policy.
- `data/promotions.json`: central seed register. Unverified aggregator records remain `statusConfidence: lead`.
- `data/scan-results.json`: generated scan evidence, including HTTP status, page title, metadata, content fingerprint, keyword excerpts, candidate links and JSON-LD entities.
- Browser-created records are stored in localStorage under `vivienda-radar/promotions/v1`.
- Optional `lat`, `lon`, `locationConfidence` and `locationSource` fields support verified map placement. Only records marked `verified` with both coordinates and a source URL are mapped.

The browser merges seed records with local records by stable `id`, so new centrally published records appear without deleting locally captured entries. Local records and history remain browser-local; export JSON regularly to back them up or move them to another browser.

## Promotion review and commercial history
Each promotion card has a “Registrar revisión / actualizar” action. It lets the user update the known price, number of units, status, source and verification confidence. Each saved review appends a dated snapshot to that promotion's `history` array instead of overwriting previous observations. The card exposes the review timeline and the price difference between the two latest recorded snapshots when both prices are known.

Snapshots are created only when a person explicitly records a review. The initial seed values are not backfilled as dated historical observations because their exact observation timestamps are not known. This avoids inventing price or stock history.

## Geolocation and map
The promotions map uses Leaflet and OpenStreetMap tiles. A marker is rendered only when a record contains latitude, longitude, `locationConfidence: verified` and a traceable `locationSource`. Approximate neighbourhood-level points are intentionally excluded. Coordinates can be added or corrected through the promotion review form; validate them against an official project address or reliable cartographic source before marking them verified.

## Source scanning
The daily workflow at `.github/workflows/radar-scan.yml` runs `scripts/scan_sources.py`. It fetches only catalogue entries marked `scheduled-scan`, with a small bounded worker pool. It records HTTP status, final URL, page title, metadata, content hash, matching links, JSON-LD evidence and keyword excerpts. The scan is discovery evidence only: it does not infer inventory, prices or availability.

Sources returning persistent access errors (for example HTTP 403) should be moved to `manual-review` rather than interpreted as having no listings. Review every lead against the original promoter/commercializer before treating it as confirmed.

## Capture
Use “Capturar esta web” to enter a source URL and promotion name manually. Alternatively, drag the “Capturar promoción” bookmarklet into the browser bookmarks bar and invoke it while viewing a promoter or agency page. The bookmarklet sends the current page URL, title and meta description to the form; users must validate the captured fields.

## Important limitations
- Many commercial websites render listings with JavaScript or block automated requests. A scan failure means “not observed”, not “no promotions”.
- Search-engine/portal listings can be stale or duplicated. Confirm availability, price, floor area, address, developer and sales agent directly.
- LocalStorage is per browser/device and is not a shared database. The central JSON seed and scan evidence are public because GitHub Pages serves them publicly; never store personal, financial, contact or negotiation data there.
- The history currently records manual reviews in the browser that performed them. It is not yet a multi-device synchronized ledger.
- Respect each website's terms, robots policy and rate limits. The scanner is deliberately low-frequency and conservative.

## Target neighbourhoods
Nueva España, Hispanoamérica, Ciudad Lineal, Arturo Soria, Ciudad Jardín, Chamartín, Concepción, San Pascual, San Juan Bautista, Prosperidad, El Viso, Colina and Quintana.

## Lead relevance and early-stage signals
Each scheduled scan enriches candidate links with a transparent heuristic relevance score (0–95), matched target-area names, and signal labels: `early_launch`, `planning_or_permit`, `new_build`, `commercial_status`. These scores prioritize human review only; they are not probabilities, confirmation, or evidence that units are available. Every candidate remains `confidence: lead` and `reviewRequired: true`. The dashboard orders candidate links by this score and exposes the underlying signals. The heuristic only inspects the visible anchor label, candidate URL and source page title; it does not claim to understand hidden JavaScript content or infer an exact address from a district name.

## Observed market signals
The Radar's market panel compares the two latest manually registered price observations per promotion, counts observed reductions/increases and calculates the median percentage movement where a valid comparison exists. It deliberately shows no trend when there are fewer than two dated price observations. This is asking-price history, not transaction-price evidence or a valuation.


## Estadística oficial de precios (IPVCM Base 2025)

Actualización: 18/12/2026.

Fuentes oficiales integradas en `data/market-estimates.json`:

- `307_000013`: precio estimado promedio de vivienda usada por municipio y distrito de Madrid (21 distritos; 19 trimestres en la extracción actual).
- `307_000014`: precio estimado promedio por zona estadística (incluye Madrid municipio y 11 zonas estadísticas de la Comunidad).
- `307_000015`: precio estimado promedio por tipología constructiva y superficie, agregado para la Comunidad de Madrid.
- `307_000016`: precio estimado promedio por tipología constructiva y antigüedad, agregado para la Comunidad de Madrid.

La colección oficial Base 2025 agrupa estos recursos bajo «Precios estimados (media)». Aunque la ficha general de la operación describe indicadores de media y mediana, no se ha identificado un recurso de mediana en la colección publicada que estamos utilizando. No debe inferirse ni calcularse una mediana a partir de la media.

Metodología: precios estimados por un modelo aplicado a una cesta de referencia, no medias directas de las compraventas trimestrales. Se trata de vivienda usada. Los segmentos 307_000015 y 307_000016 son regionales y no deben atribuirse a distritos o barrios. Las zonas de 307_000014 son agregaciones amplias y tampoco equivalen a barrios.

Fuentes:
- Colección oficial Base 2025: https://iestadis.edatos.io/statistical-visualizer/visualizer/collection.html?agencyId=IECM&resourceId=307_000002&resourceType=collection
- Operación IPVCM: https://iestadis.edatos.io/statistical-operations-external/operations/307
- Dataset distrital: https://iestadis.edatos.io/statistical-visualizer/visualizer/data.html?agencyId=IECM&resourceId=307_000013&resourceType=dataset&version=~latest


## Benchmark registral municipal por barrio · estado de integración

La serie municipal 4.2.1.6 («Precio medio declarado de la vivienda (euros/m²) por Distrito y Barrio según Tipo de vivienda») identifica como fuente al Colegio de Registradores. La interfaz pública permite seleccionar año, distrito, barrio, indicador y tipo de vivienda; la nota metodológica municipal indica un umbral mínimo de 15 operaciones para publicar el dato de barrio. La cobertura de transmisiones registrada se publica para el municipio y alcanza el 97,7% en 2025.

La automatización no está habilitada todavía. En las pruebas de GitHub Actions del 18/12/2026, tanto la descarga Excel estática como la página interactiva de selección devolvieron HTTP 403 (Access Denied) al runner. Por ello no se ha podido verificar el contrato de exportación CSV/TXT ni extraer los datos. No se han incorporado valores aproximados ni se han inferido barrios a partir de distritos.

Fuente interactiva: https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100060

Hasta resolver el bloqueo de acceso, los precios registrales por barrio quedan pendientes de integración. Cuando se obtenga una exportación oficial, deberá conservar año, tipo de vivienda, indicador, distrito/barrio y valores ausentes por el umbral de 15 casos; no debe interpretarse la ausencia de dato como precio cero. La cobertura municipal no debe presentarse como cobertura específica de cada barrio.


## Referencia registral secundaria por barrio (2025)

Se ha localizado una reproducción pública de la estadística registral municipal que declara como fuente original el Colegio de Registradores vía Ayuntamiento de Madrid. Publica una capa JSON abierta con precios por barrio, distinción nueva/usada, compraventas y superficie media. Esta vía permite recuperar una referencia exploratoria mientras el servidor municipal devuelve HTTP 403 a las descargas automatizadas.

La integración se mantiene deliberadamente separada del dato oficial directo: `data/registral-madrid-secondary.json` incluye el estado `secondary_republication_unverified`. El proceso conserva únicamente los campos atribuidos a la estadística registral; excluye puntuaciones, alquileres, rentas y previsiones del publicador. La tabla del módulo Mercado la muestra como contexto, con advertencia visible. No interviene en scoring, comparables automáticos, tasación ni recomendación de oferta.

Antes de elevarla a referencia oficial debe cotejarse fila a fila con la exportación del Banco de Datos municipal, confirmar unidades, tipos y cobertura, y documentar la metodología de cualquier diferencia. La ausencia de valor no debe interpretarse como cero. Arturo Soria no es un barrio administrativo y no se asigna a un barrio sin dirección verificada.

- Publicador y descarga: https://sukelly.com/datos
- Recurso JSON: https://sukelly.com/data/metrics.json
- Fuente municipal declarada: https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100060


## Posicionamiento exploratorio de anuncios frente a barrio (18/12/2026)

El módulo Mercado incorpora una comparación descriptiva de anuncios activos de segunda mano frente al precio medio registral 2025 de vivienda usada del barrio seleccionado en la ficha. Requiere barrio identificable y precio/superficie del anuncio; no asigna automáticamente Arturo Soria ni deduce barrio por geolocalización aproximada. Excluye obra nueva y precios «desde».

El diferencial compara €/m² de oferta con €/m² registral secundario y se etiqueta como señal indicativa de cribado. No controla antigüedad, estado, planta, microzona ni equivalencia entre superficies anunciadas y registrales; por tanto, no es tasación, descuento negociable ni valor razonable. Se ha eliminado la extrapolación a diferencia total para evitar falsa precisión. El indicador no alimenta scoring, comparables, simulador ni estrategia de oferta. La fuente sigue marcada `secondary_republication_unverified` hasta cotejo con el Ayuntamiento.


## Investigación de series históricas registrales y API secundaria (19/12/2026)

La API pública de PrecioBarrio declara en sus metadatos `year: 2025` y expone recursos de metadatos, barrios, distritos, ficha individual y previsión; no documenta un endpoint de series históricas por barrio. Por tanto, no se debe reconstruir una evolución 2007–2025 a partir de sus indicadores de corte 2025 ni mezclarla con previsiones. La API puede seguir sirviendo para refrescar el corte actual, siempre con atribución y estado de procedencia secundaria.

La vía prioritaria para construir el histórico debe ser la fuente municipal: la serie 4.2.1.6 de precio medio declarado por distrito/barrio y tipo de vivienda, con fuente Colegio de Registradores. La página municipal de compra-venta publica el Excel anual de esa tabla y otros ficheros de transacciones y superficie. La serie 4.2.1.1 aporta número de transacciones, no precio; debe usarse como contexto de volumen y para identificar años/barrios con muestras insuficientes. El Ayuntamiento indica que solo publica precio de barrio cuando existen al menos 15 operaciones, mientras que el dato de distrito recoge todos los casos.

La serie 4.3.20.B de evolución €/m² por distrito y barrio hasta 2022 utiliza datos de Idealista, no registros de compraventa; puede servir como contexto de precios de oferta, pero nunca concatenarse con la serie registral. Tampoco debe sustituir los precios de cierre.

Próximo paso técnico: resolver el acceso automatizado al Excel oficial desde GitHub Actions o incorporar una exportación municipal descargada manualmente y versionada, conservando año, barrio, distrito, tipo, indicador y valores ausentes. Hasta entonces, el JSON secundario sigue sin validación fila a fila.

Fuentes consultadas:
- API y metadatos de PrecioBarrio: https://sukelly.com/api y https://sukelly.com/api/v1/meta.json
- Serie municipal de precios registrales 4.2.1.6: https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100060
- Serie municipal de transacciones 4.2.1.1: https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100010
- Descargas oficiales de compra-venta: https://www.madrid.es/portales/munimadrid/es/Inicio/El-Ayuntamiento/Estadistica/Areas-de-informacion-estadistica/Edificacion-y-vivienda/Mercado-de-la-vivienda/Compra-venta-de-viviendas/
- Serie de precios de oferta Idealista hasta 2022 (distinta de registral): https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504030000202


## Indicadores históricos derivados por barrio (19/12/2026)

Se ha comprobado en GitHub Actions el esquema de los recursos públicos de PrecioBarrio. El CSV masivo `/data/preciobarrio-dataset.csv` ofrece un corte por zona con indicadores agregados, y el endpoint individual `/api/v1/barrio/{cod}.json` expone, entre otros, `growth_yoy`, `growth_5y`, `vs_peak`, `cagr_lr`, `cagr_lr_span`, `ventas_yoy` y `ventas_5y`. No contiene una matriz anual completa de observaciones; por tanto, son indicadores derivados de la serie histórica municipal, no una descarga de cada año.

La ficha Mercado incorpora ahora, para los barrios objetivo:
- Evolución del precio registral a 1 año y a 5 años (esta última acumulada).
- Distancia frente al máximo histórico previo.
- CAGR de largo plazo y periodo utilizado por el publicador.
- Evolución de compraventas a 1 y 5 años.

El actualizador conserva estos campos como métricas secundarias, sin incorporar score, previsiones, rentas ni otras métricas no necesarias. La capa sigue identificada como `secondary_republication_unverified`; no se usa en scoring, comparables automáticos, tasación ni oferta. El CAGR y las variaciones son cálculos del publicador basados en la serie municipal y requieren cotejo antes de considerarse referencia oficial directa.

Prueba de esquema realizada en GitHub Actions: HTTP 200 para CSV masivo, endpoint individual y listado de barrios; 131 barrios en el endpoint de listado. El CSV contiene indicadores agregados por barrio, no una columna por año. La API y el dataset masivo se documentan en https://sukelly.com/api y https://sukelly.com/prensa.

## Histórico registral anual por distrito · transcripción secundaria

Actualización: 19/12/2026.

Se incorpora `data/registral-district-history-secondary.json` con 19 observaciones anuales (2007–2025) para Chamartín, Ciudad Lineal y Hortaleza. La extracción automatizada lee las tablas públicas de El Cerebro Inversor y valida que estén presentes todos los años esperados antes de actualizar el dataset.

- Script: `scripts/update_registral_district_history.py`.
- Workflow mensual: `.github/workflows/registral-district-history.yml`.
- Publicador secundario: El Cerebro Inversor.
- Fuente original declarada: Ayuntamiento de Madrid, serie 0504020100060; Colegio de Registradores de España.
- El dataset conserva URL individual por distrito, fecha de descarga y procedencia explícita.

**Limitación:** no es una descarga directa del Ayuntamiento ni se ha cotejado fila a fila con el Excel municipal. Se muestra en un panel separado de los indicadores secundarios por barrio y no alimenta scoring, comparables, tasación ni cálculo de oferta. La serie de barrio anual sigue pendiente de obtener desde la exportación oficial.


## Captura local de oferta Idealista (extensión Chrome 1.0.6)

El módulo «Mapa y distribución de oferta Idealista» utiliza capturas voluntarias de páginas de resultados desde la sesión del navegador del usuario. La extensión añade una banda «Vivienda Radar · Captura local» en búsquedas de venta y páginas de obra nueva. El botón «Guardar esta página» lee las tarjetas visibles y almacena los anuncios en `chrome.storage.local`, deduplicados por ID de Idealista. En el Radar, «Importar capturas de Chrome» incorpora el inventario a `localStorage` del navegador donde se ejecuta el dashboard.

- Hay que actualizar la extensión desde `conector-chrome/` en Chrome: abrir `chrome://extensions`, activar modo desarrollador, pulsar «Actualizar» o volver a cargar la carpeta de la extensión.
- Para ampliar cobertura, realizar una búsqueda de cada barrio/tipo y pulsar «Guardar esta página» en cada página de resultados, incluidas las páginas siguientes. Después, pulsar «Importar capturas de Chrome» en el Radar.
- El inventario se mantiene local en el navegador; no se publica en GitHub ni se mezcla con favoritos ni con el registro de promociones.
- Se registran páginas visitadas, fecha, número de anuncios extraídos y total declarado cuando puede detectarse. La suma de anuncios capturados no se presenta como el total del mercado.
- La zona solo se asigna cuando el texto de la tarjeta contiene uno de los barrios objetivo reconocidos. El resto queda como «Zona sin clasificar».
- Las coordenadas individuales no se infieren ni se inventan. La primera versión presenta distribución por zona, no pines geográficos; la capa cartográfica individual queda pendiente de una fuente de coordenadas verificable.
- La extracción depende del HTML que entregue Idealista y puede requerir ajustes si cambia su estructura. No evita captchas, bloqueos ni restricciones del portal. No se garantiza captura exhaustiva; se debe respetar el acceso y condiciones de Idealista.
- Los anuncios observados se deduplican por ID, pero su ausencia en una captura posterior no se interpreta como baja, venta ni retirada.

La extensión no navega automáticamente por las páginas siguientes en esta primera versión: cada página debe guardarse explícitamente. Esta decisión hace visible la cobertura realmente recorrida y evita declarar como completo un inventario parcial.


### Captura paginada (extensión 1.0.7)

La extensión ofrece «Capturar búsqueda completa». El flujo guarda cada página, avanza mediante el enlace de paginación detectado y deduplica por ID. Se detiene al alcanzar el total declarado, al terminar la paginación, al detectar un bucle, al superar 60 páginas o ante un error de extracción. El resultado de cada búsqueda queda marcado como `complete`, `partial` o `error`. `complete` solo significa que el número de IDs únicos capturados en esa ejecución alcanza el total declarado por Idealista para esa búsqueda; no garantiza que el portal haya mostrado todo el mercado potencial ni que la clasificación de barrio sea exhaustiva.

La vista de oferta muestra un historial de cobertura por búsqueda con páginas, IDs únicos, total declarado, porcentaje y estado. Los filtros de precio y superficie excluyen registros cuyo dato correspondiente no se haya podido extraer.


### Geolocalización de anuncios capturados
La extensión solo guarda coordenadas cuando encuentra pares latitud/longitud explícitos en atributos DOM de la tarjeta de Idealista. Se conserva la fuente y se marca `locationPrecision=portal_coordinate_unverified`. El mapa muestra estos puntos con una advertencia visible de precisión no verificada. Si no hay coordenadas, el sistema no geocodifica por su cuenta ni crea puntos por barrio; utiliza únicamente la distribución agregada de anuncios clasificados por texto.


### Indicadores de distribución de oferta por zona (19/12/2026)

La vista de capturas Idealista calcula, sobre los anuncios visibles y tras aplicar los filtros:
- Número de anuncios por zona detectada.
- Precio mediano y superficie mediana.
- Mediana de €/m² solo para anuncios con precio y superficie disponibles.
- Recuento de obra nueva frente a segunda mano y tamaño de muestra utilizado para €/m².

Son estadísticas descriptivas de precios de oferta de la muestra capturada, no precios de cierre ni tasaciones. Los registros sin zona reconocida permanecen en «Zona sin clasificar». No se extrapolan los resultados a todo el stock de Idealista.


### Segmentación de €/m² por tipología (19/12/2026)

La tabla por zona separa ahora la mediana de €/m² entre segunda mano y obra nueva. Cada mediana se calcula exclusivamente con anuncios de su tipología que contienen precio y superficie positivos; la tabla muestra el tamaño de ambas muestras. No se comparan directamente precios «desde» con viviendas de segunda mano como si fueran observaciones homogéneas. Las muestras pequeñas se presentan como descriptivas y no representativas.


### Distribución por tramos y matriz territorial (19/12/2026)

La captura de oferta incluye ahora dos distribuciones independientes: precio de oferta (<250k, 250–300k, 300–350k, 350–400k, 400–450k, 450–500k, 500–600k, 600–700k, 700–800k y >800k) y superficie (<60, 60–80, 80–100, 100–120, 120–150 y >150 m²). Cada tabla muestra recuento y porcentaje sobre los anuncios filtrados que contienen el campo correspondiente; los registros sin precio/superficie no se imputan a ningún tramo.

Se añade matriz zona detectada × tipología (segunda mano/obra nueva), con recuento y peso de obra nueva por zona. «Zona sin clasificar» permanece visible. Los resultados describen únicamente la muestra capturada y filtrada; no representan el inventario total del portal ni el mercado de Madrid.


### Cribado exploratorio de posibles precios atípicamente bajos (19/12/2026)

El panel de oportunidades de la captura Idealista compara cada anuncio con la mediana €/m² de los anuncios capturados de la misma zona detectada y tipología. Solo evalúa grupos con al menos cinco observaciones con precio y superficie válidos. Para evitar señales espurias exige simultáneamente un precio al menos un 8% inferior a la mediana y una puntuación z robusta ≤−1,5, calculada con MAD (desviación absoluta mediana). Los grupos con MAD cero no generan señales.

El panel ordena hasta 12 candidatos por diferencial relativo y muestra el tamaño de muestra. Se trata de un filtro exploratorio de precios de oferta, no de una tasación ni de una estimación de valor razonable. No controla microzona, estado, planta, orientación, altura, superficie útil, anexos ni otras características físicas. La falta de señales no implica ausencia de oportunidades; depende de la cobertura y calidad de la captura local. Los precios «desde» y los anuncios de obra nueva solo se comparan dentro de su propia tipología.


### Histórico de precios de anuncios capturados (19/12/2026)

La extensión Chrome 1.0.8 conserva hasta 100 observaciones fechadas por ID de Idealista, incluyendo precio, superficie, habitaciones, zona, URL y referencia al crawl. El Radar puede importar estas observaciones al inventario local y mostrar cambios entre las dos últimas observaciones con precio válido. El histórico es prospectivo: no reconstruye precios anteriores a la primera captura y no equivale al histórico completo del portal. Se almacena localmente y no se envía al repositorio público.


La tabla de inventario muestra el cambio entre las dos observaciones más recientes con precio válido, además del número de observaciones. Al importar varias veces, el dashboard fusiona el histórico por fecha/crawl sin duplicar la misma observación y mantiene hasta 100 registros por anuncio. La métrica de resumen cuenta anuncios con al menos dos precios observados.
