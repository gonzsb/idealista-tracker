# Madrid Market Intelligence 1.0 — Auditoría registral F0.1

**Fecha de revisión:** 30-12-2026  
**Rama:** `feature/property-valuation-engine`  
**PR relacionado:** [#3](https://github.com/gonzsb/idealista-tracker/pull/3)  
**Alcance:** auditoría de procedencia, cobertura, estructura y condiciones de reutilización del dataset registral secundario. No se modifican los datos de mercado ni el motor de valoración.

## 1. Resultado ejecutivo

La revisión confirma que `data/registral-madrid-secondary.json` es una reproducción secundaria, no una descarga directa del Ayuntamiento. Su estructura es consistente internamente, pero **no se ha podido completar el cotejo fila a fila contra el XLSX municipal** en esta ejecución: el portal publica el libro, pero el recurso binario no ha podido recuperarse desde el entorno de auditoría. Por tanto, no se declara validado ningún valor individual contra el fichero oficial.

**Decisión:** conservar el dataset en cuarentena metodológica como referencia secundaria, con su advertencia actual; no elevarlo a fuente oficial verificada, no recalibrar el motor y no eliminar su advertencia de procedencia. El cotejo oficial queda abierto como criterio bloqueante para una futura promoción del dataset.

## 2. Fuente oficial y estructura publicada

Página municipal:
- https://www.madrid.es/portales/munimadrid/es/Inicio/El-Ayuntamiento/Estadistica/Areas-de-informacion-estadistica/Edificacion-y-vivienda/Mercado-de-la-vivienda/Compra-venta-de-viviendas/

La página estaba actualizada el **23-12-2026** y publica 17 tablas XLSX de estadística registral anual por distrito y barrio. La tabla relevante es la **n.º 6: “Precio medio declarado de la vivienda (euros/m²) por Distrito y Barrio según Tipo”**, anunciada como XLSX de 34 KB.

Recurso XLSX enlazado por el portal:
- https://www.madrid.es/UnidadesDescentralizadas/UDCEstadistica/Nuevaweb/Edificaci%C3%B3n%20y%20Vivienda/Mercado%20de%20la%20Vivienda/Compra-Venta%20de%20vivienda/registral/E3210626.xlsx

Metadatos consultados en el Banco de Datos municipal:
- Serie de precio medio declarado: https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100060
- La dimensión temporal ofrece 19 años (2007–2025).
- La dimensión geográfica muestra distritos y barrios, incluyendo categorías agregadas/totales; las páginas de series consultadas muestran 22–23 categorías de distrito y 153–154 categorías de barrio según la tabla.
- El Ayuntamiento indica que no publica el precio de barrio cuando no alcanza un mínimo de **15 operaciones**; el dato de distrito sí recoge todos los casos.
- La fuente declarada es el Colegio de Registradores de España.
- La cobertura municipal comunicada para 2025 es del **97,7%** de las compraventas de viviendas con transmisión del 100% del dominio.

La granularidad útil es anual, por distrito y barrio, y segmentada por tipo de vivienda. La serie mide precio medio declarado en compraventas registradas; no es precio de oferta, tasación ni valor individual de una vivienda.

## 3. Auditoría del fichero integrado

Fichero revisado: `data/registral-madrid-secondary.json`.

| Control | Resultado |
|---|---:|
| Año de referencia | 2025 |
| Registros declarados / reales | 131 / 131 |
| Distritos representados | 21 |
| Códigos de barrio únicos | 131 |
| Códigos duplicados | 0 |
| Años presentes | Solo 2025 |
| Precio total ausente | 0 |
| Precio segunda mano ausente | 1 |
| Precio obra nueva ausente | 22 |

Distribución por distrito (n.º de registros incluidos):
- Arganzuela 7; Barajas 5; Carabanchel 7; Centro 6; Chamartín 6; Chamberí 6; Ciudad Lineal 9.
- Fuencarral-El Pardo 8; Hortaleza 6; Latina 7; Moncloa-Aravaca 7; Moratalaz 6; Puente de Vallecas 6; Retiro 6.
- Salamanca 6; San Blas-Canillejas 8; Tetuán 6; Usera 7; Vicálvaro 4; Villa de Vallecas 3; Villaverde 5.

### Interpretación y límites

1. Los 131 registros son una cobertura parcial de barrios, no un censo completo de las 153/154 categorías que aparecen en las dimensiones del Banco de Datos. La diferencia es compatible con categorías agregadas y supresión por umbral, pero **no se atribuye toda la diferencia a una causa única sin el XLSX y su leyenda**.
2. Los nulos de precio de obra nueva no deben convertirse a cero ni interpretarse automáticamente como ausencia de operaciones: deben conservarse como dato no disponible/no publicable hasta verificar la semántica del origen.
3. Los campos `priceYoYPct`, `price5yPct`, `priceVsPreviousPeakPct`, `priceLongRunCagrPct`, `priceLongRunSpan`, `transactionsYoYPct`, `transactions5yPct`, `newBuildPremiumPct` y `newBuildPremiumYear` son métricas derivadas o enriquecidas por el publicador secundario. No deben etiquetarse como columnas originales del Ayuntamiento ni tratarse como validadas por esta auditoría.
4. El campo `suppressed` y los valores nulos requieren cotejo con las reglas y notas del libro oficial antes de construir una lógica general de cobertura.

### Comprobación externa parcial (no sustituye el cotejo)

Una publicación terciaria reciente que declara usar las tablas del Ayuntamiento reproduce, para 2025, los valores de Pueblo Nuevo (3.795 €/m²) y Ventas (4.133 €/m²), coincidentes por redondeo con los campos `priceAllEurM2` del fichero integrado (3.794,8 y 4.133,1). Es una comprobación puntual de plausibilidad, no evidencia primaria ni validación del resto de registros:
- https://komparons.com/es/articles/comparar-precio-vivienda-entre-barrios-de-madrid


## 3.1 Contraste independiente con otra reproducción de la misma serie (30-12-2026)

Se ha añadido un contraste de plausibilidad con OpenUrbe, que declara reproducir la serie municipal 0504020100060 y explica sus reglas de cobertura (precio total declarado, mínimo de 15 operaciones por barrio y ausencia de precio específico de obra nueva en su visualización):
- https://openurbe.com/es/madrid/barrios/precio-m2

La página publica 130 barrios con dato para 2025. En una muestra dirigida de 10 barrios del fichero integrado, 9 coinciden con OpenUrbe al redondear al euro: Nueva España, Hispanoamérica, Prosperidad, Atalaya, Pueblo Nuevo, Quintana, San Pascual, Ventas y Recoletos. **Casco Histórico de Barajas presenta una discrepancia material**:
- Fichero integrado: 2.775,4 €/m².
- OpenUrbe: 3.962 €/m².
- Diferencia: -1.186,6 €/m² (-30,0% respecto a OpenUrbe).

Además, el fichero integrado incluye Aeropuerto con 16 operaciones y 2.269,9 €/m², mientras que Aeropuerto no aparece en el ranking de 130 barrios de OpenUrbe. La diferencia de cobertura debe investigarse; no se puede atribuir a supresión por umbral sin comprobar el XLSX y las reglas de selección de OpenUrbe.

**Implicación:** la coherencia interna de los 131 registros no acredita su exactitud. La discrepancia de Casco Histórico de Barajas impide promover el dataset secundario a fuente fiable para valoración. Mantener el aviso de procedencia y añadir una alerta específica para ese registro en el trabajo de reconciliación. No corregirlo con el valor de OpenUrbe: ambos son reproducciones secundarias y el XLSX municipal sigue siendo la referencia primaria pendiente.

La muestra anterior es una comprobación selectiva, no un cotejo exhaustivo de 130/131 filas. OpenUrbe tampoco sustituye la descarga primaria ni aporta por sí sola derechos de redistribución sobre los datos subyacentes.


## 3.2 Precisión sobre la métrica comparada y cobertura (30-12-2026)

La ficha metodológica de OpenUrbe aclara que su indicador de 2025 es el **precio medio declarado total** por m² construido de las compraventas registradas, incluyendo vivienda nueva y usada y vivienda protegida; no es una serie de segunda mano. Por tanto, la comparación correcta con el fichero del proyecto es `priceAllEurM2`, no `priceSecondHandEurM2`. La discrepancia de Casco Histórico de Barajas (2.775,4 frente a 3.962 €/m²) sigue siendo válida y no se explica por comparar métricas distintas.

OpenUrbe explica también que solo publica barrios a partir de 15 operaciones, y presenta 130 barrios para 2025. En el JSON del proyecto, Aeropuerto aparece con 16 transacciones y 2.269,9 €/m², pero no figura entre esos 130 barrios. Esto puede deberse a que el campo `transactions` del JSON no sea el mismo universo/denominador usado para calcular el precio, a una diferencia de cobertura o a un error de extracción; no hay evidencia suficiente para escoger una explicación.

Fuentes metodológicas:
- https://openurbe.com/es/madrid/barrios/precio-m2
- https://openurbe.com/es/madrid/barrios/casco-historico-de-barajas

El XLSX municipal sigue siendo la única fuente primaria para resolver ambos puntos. El enlace oficial aparece publicado por el Ayuntamiento, pero su descarga devolvió un error de acceso en esta ejecución; no se ha podido calcular hash ni inspeccionar el libro. No se debe presentar la limitación como ausencia del fichero: el Ayuntamiento confirma que el recurso está publicado en la tabla 6 de su página del 23-12-2026.

## 3.3 Comprobaciones y cautelas sobre licencia

OpenUrbe declara que el dato de precio procede de la serie municipal 0504020100060 y que se puede reutilizar citando fuente y autor, remitiendo al aviso legal de madrid.es. Esta es una interpretación de un tercero y no sustituye la lectura/confirmación directa de los términos aplicables al dataset concreto. El Ayuntamiento identifica al Colegio de Registradores como fuente de la serie. Hasta documentar el alcance de los derechos de reutilización, mantenemos la decisión conservadora de no automatizar la republicación masiva del XLSX ni dar por autorizada la redistribución de la transcripción secundaria.


## 3.4 Revisión adicional de los datasets IPVCM ya integrados (30-12-2026)

La inspección de los ficheros existentes en la rama confirma que el proyecto **ya dispone de una base oficial alternativa para el seguimiento distrital**. No es necesario crear otra ingesta desde cero ni duplicar el módulo Mercado.

### `data/market-districts.json`

- Fuente declarada: Comunidad de Madrid, IPVCM base 2025.
- Recurso oficial de distrito: https://datos.comunidad.madrid/dataset/ipvcm_base_2025_distrito_madrid
- Recurso CSV: https://datos.comunidad.madrid/dataset/ipvcm_base_2025_distrito_madrid/resource/947411b3-f6df-4ec6-b42f-b361a3a6a269
- Recurso JSON: https://datos.comunidad.madrid/dataset/ipvcm_base_2025_distrito_madrid/resource/67ce8f61-165b-4d47-bfab-e59444680f05
- Licencia indicada en los metadatos del recurso CSV y JSON: Creative Commons Attribution.
- Última actualización de los recursos consultada: 11-12-2026.
- Contenido local: 1.092 observaciones, 21 distritos y 19 trimestres, de 2022-T1 a 2026-T3.
- Indicadores: índice/serie, variación trimestral y variación interanual. La serie contiene 399 observaciones (21 × 19); la variación trimestral 378 (21 × 18); la interanual 315 (21 × 15). Los huecos iniciales son coherentes con la ventana de cálculo, no deben rellenarse.
- Unidad de la serie: índice, no euros/m².

### `data/market-estimates.json`

- Contenido local: 399 observaciones, 21 distritos × 19 trimestres, 2022-T1 a 2026-T3.
- Métrica: precio estimado promedio en €/m², no precio medio de anuncios ni media simple de escrituras observadas.
- La ficha de la actividad estadística 307 confirma que el IPVCM se basa en registros tributarios y Catastro, mide compraventas de segunda mano y publica precios estimados medios y medianos además de índices y tasas de variación.
- El fichero integrado declara “Consultar aviso legal del IECM”; no se debe asumir que su licencia es idéntica a la del recurso distrital CSV/JSON anterior sin revisar la ficha concreta del recurso y sus condiciones.

### Implicación para Madrid Market Intelligence

1. El IPVCM es una fuente oficial y utilizable para evolución trimestral de **segunda mano por distrito**, con trazabilidad y licencia CC BY declarada en el recurso de índice distrital.
2. El IPVCM no proporciona granularidad de barrio; no puede resolver el conflicto de Casco Histórico de Barajas ni sustituir el registro municipal barrio-a-barrio.
3. No cubre obra nueva: no usarlo como benchmark de nueva construcción ni mezclarlo con el precio registral total.
4. El proyecto ya contiene la serie y los precios estimados por distrito. La prioridad de desarrollo es validar la atribución/licencia del recurso de precios estimados y asegurar que la UI separa claramente índice, precio estimado y precio declarado.
5. No se ha actualizado ni reemplazado ningún dato local durante esta auditoría.

Fuentes oficiales:
- Comunidad de Madrid, ficha IPVCM distrito Madrid: https://datos.comunidad.madrid/dataset/ipvcm_base_2025_distrito_madrid
- Metodología IPVCM base 2025: https://gestiona3.madrid.org/iestadis/fijas/coyuntu/economicos/descarga/Metodologia_Indice_Precios_Vivienda_IPVCM_B25.pdf
- Ficha de actividad estadística 307: https://iestadis.edatos.io/statistical-operations-external/operations/307

## 3.5 Intentos de recuperación de la fuente primaria municipal

Se ha vuelto a intentar recuperar el XLSX municipal desde el enlace publicado en la página de 23-12-2026 y acceder a la serie oficial 0504020100060 a través del Banco de Datos. El portal y el recurso están localizables y la página expone las dimensiones y la opción de exportación Excel/TXT/CSV, pero el recurso binario XLSX devuelve un error de acceso desde el entorno de ejecución; las peticiones directas tampoco resuelven el host municipal desde el entorno de procesamiento. No se ha obtenido un fichero descargable, por lo que no hay hash, lectura de hojas ni cotejo fila a fila.

Se ha recuperado y leído la página completa de OpenUrbe, que publica los 130 valores de barrio disponibles para 2025 y confirma que su métrica es precio medio declarado total por m² construido, con mínimo de 15 operaciones por barrio. Es una reproducción secundaria de la serie municipal, útil para ampliar el control de plausibilidad, pero no se presenta como sustituto del XLSX oficial.

**Decisión:** continuar con el IPVCM distrital como fuente oficial separada y mantener el dataset registral de barrio en cuarentena metodológica. No corregir Casco Histórico de Barajas con OpenUrbe, no imputar Aeropuerto y no activar ingesta automática del XLSX mientras no se resuelva el acceso al fichero y la cuestión de derechos.

## 4. Licencia y reutilización

El aviso legal general del Ayuntamiento indica que la información de titularidad municipal puede reutilizarse libremente citando la fuente y el autor. Sin embargo, excluye expresamente la información procedente de terceros que vaya firmada. La propia estadística registral identifica como fuente al **Colegio de Registradores de España**.

Aviso legal:
- https://www.madrid.es/portales/munimadrid/es/Inicio/Aviso-Legal/Aviso-legal?vgnextfmt=default&vgnextoid=ce3e1e7b0f578010VgnVCM100000dc0ca8c0RCRD&vgnextchannel=8a0f43db40317010

**Conclusión jurídica prudente:** la página municipal no muestra en la ficha de esta tabla una licencia abierta específica y la fuente de los datos es un tercero. No se debe inferir que la autorización general de reutilización resuelve automáticamente los derechos sobre esta estadística registral. Antes de redistribuir el XLSX, replicar sus datos completos o publicar una copia transformada en GitHub Pages, solicitar confirmación al Ayuntamiento y/o al Colegio de Registradores sobre reutilización, atribución, redistribución y publicación de derivados.

Hasta resolverlo:
- No reemplazar el fichero secundario por una copia íntegra del XLSX.
- No automatizar su descarga ni republicación.
- Mantener la atribución y la advertencia de fuente secundaria.
- Separar claramente datos oficiales abiertos con licencia confirmada de datos de terceros/licenciados.

## 5. Automatización y arquitectura

El XLSX se publica como recurso descargable en la página municipal, pero en esta revisión no se ha verificado un endpoint estable ni una licencia que permita automatizar su redistribución. No se aprueba todavía un job de ingestión.

Cuando exista autorización y el fichero pueda descargarse de forma reproducible, la ingesta deberá:
1. Descargar el recurso oficial y guardar URL, fecha/hora de captura, hash SHA-256 y metadatos de publicación.
2. Parsear hojas, encabezados, notas, unidades y reglas de supresión; fallar de forma cerrada si cambia el esquema.
3. Normalizar códigos oficiales de distrito y barrio, sin depender solo de nombres.
4. Comparar por clave `(year, districtCode, neighbourhoodCode, dwellingType)` y distinguir coincidencia, diferencia, ausencia justificada y registro inesperado.
5. Conservar nulos como nulos; no rellenar con cero ni imputar.
6. Generar un informe de diferencias con tolerancia numérica explícita (redondeo del libro), cobertura y métricas de calidad.
7. Actualizar el dataset publicado solo después de revisión y con licencia aprobada. Mantener el histórico de snapshots y trazabilidad.

## 6. Criterios de aceptación pendientes para cerrar F0.1

- [ ] Obtener el XLSX oficial de la tabla 6 desde el enlace municipal y conservar su hash.
- [ ] Inspeccionar todas las hojas, cabeceras, unidades, notas al pie y semántica de celdas vacías.
- [ ] Obtener la tabla oficial de transacciones y, cuando proceda, superficie media para validar los campos auxiliares.
- [ ] Construir un crosswalk de códigos de distrito/barrio y explicar cambios históricos de límites/nombres.
- [ ] Ejecutar cotejo fila a fila de los campos primarios: precio total, segunda mano, obra nueva y transacciones; documentar cada diferencia.
- [ ] Confirmar por escrito condiciones de reutilización/redistribución de la estadística de origen registral.
- [ ] Clasificar cada campo del JSON como original, derivado, transformado o no trazable.
- [ ] Solo entonces decidir si se sustituye, se conserva o se retira la reproducción secundaria.

## 7. Estado de GitHub

- PR #3 permanece abierto y sin fusionar.
- Head actual consultado: `6bc55287bfd135ffdebc2c9cef37dd5602a25df5`.
- Rama: `feature/property-valuation-engine`; base: `main`.
- Comparación consultada: 85 commits ahead y 6 behind. No se ha hecho merge, rebase ni modificación de `main`.
- GitHub marca el PR como mergeable en la última lectura.
- El último CI confirmado antes de esta actualización documental fue el workflow `Property valuation tests`, run `52842316412`, completado con éxito en el head anterior. No aparece todavía una ejecución asociada al commit documental actual; no se declara CI verde para este SHA.
- No se han modificado los datasets, la lógica de valoración, LocalStorage ni datos privados del usuario.

## 8. Fuentes consultadas

- Ayuntamiento de Madrid, Compra-venta de viviendas, actualización 23-12-2026: página y enlace de la tabla 6 XLSX.
- Ayuntamiento de Madrid, Banco de Datos, serie 0504020100060: dimensiones, granularidad, umbral mínimo de 15 operaciones y fuente declarada Colegio de Registradores.
- OpenUrbe, ranking de 130 barrios y ficha de Casco Histórico de Barajas: contraste secundario de precio total 2025 y explicación metodológica.
- Komparons: contraste terciario puntual de otros barrios, utilizado únicamente como control de plausibilidad.

