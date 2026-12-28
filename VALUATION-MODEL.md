# Modelo de valoración inmobiliaria

## Objetivo

Proporcionar una referencia de decisión explicable para viviendas favoritas de Madrid. No es una tasación homologada ni sustituye una inspección técnica, jurídica o registral.

## Referencias

1. **Referencia principal:** precio registral de segunda mano por barrio, usando `data/registral-madrid-secondary.json`. Para obra nueva se usa el campo específico de obra nueva cuando existe.
2. **Evolución del distrito:** serie anual de `data/registral-district-history-secondary.json`. Se muestra como contexto; no se extrapola automáticamente al valor individual.
3. **Comparables propios:** favoritos activos del usuario, mismo barrio y dentro de ±25% de superficie construida. Se exige un mínimo configurable de tres comparables. Los comparables elegibles se ponderan por similitud: ubicación (distancia geográfica si ambas fichas contienen coordenadas; en caso contrario, mismo barrio), superficie, antigüedad, planta, exterioridad y estado de conservación. Se usa una mediana ponderada por similitud y cobertura de atributos disponibles. La similitud es un ranking heurístico, no un coeficiente de mercado ni una estimación estadística; las coordenadas solo se usan si ya existen en datos locales y no se publican.\n4. **Registro de mercado manual:** anuncios y operaciones que el usuario incorpora con barrio, precio, superficie, fecha y fuente opcional. Se calculan medianas separadas para anuncios, cierres verificados y cierres no verificados. Un cierre solo puede marcarse como verificado si se aporta fecha y fuente o nota de comprobación. Este registro es evidencia contextual y **no entra automáticamente en la fórmula de valoración**.

Cuando existe una muestra suficiente, el cálculo mezcla la referencia registral y la mediana de comparables. Por defecto, comparables = 30% y registral = 70%; el peso de comparables se limita al 50% para mantener la referencia registral como ancla. Si no hay muestra suficiente, se utiliza la referencia registral sin ajuste por comparables. Si no existe ninguna referencia válida, no se inventa una valoración.

## Superficie y comparabilidad

La referencia registral publicada está expresada en €/m² y se contrasta inicialmente con la superficie anunciada/construida de Idealista. La superficie útil se guarda y muestra, pero no se usa como denominador del cálculo mientras no exista una conversión homogénea documentada. No mezclar superficie útil con referencias basadas en superficie construida.

## Ajustes

Los ajustes por planta, exterioridad, ascensor, estado, antigüedad, terraza y garaje empiezan en 0%. Son hipótesis manuales editables, no coeficientes empíricos. El ajuste total se aplica multiplicativamente a la referencia base. Cada usuario debe justificar y calibrar los porcentajes con evidencia local antes de darles valor predictivo.

## Veredicto y confianza

- Desviación = precio anunciado / estimación central - 1.
- Barato: desviación inferior a -5%.
- En precio: entre -5% y +5%.
- Caro: superior a +5%.
- Faltan datos: no hay referencia válida o la cobertura informativa es insuficiente.

La puntuación de confianza es una **medida de cobertura de datos**, no una probabilidad estadística de acierto. Los intervalos iniciales (±8%, ±13% y ±20% según cobertura alta, media o baja) son bandas provisionales de incertidumbre, no intervalos calibrados con errores históricos.

## Coste de adquisición

El coste total orientativo suma precio anunciado, gastos de compra introducidos por el usuario, reforma estimada y derramas introducidas. No calcula automáticamente ITP/AJD, notaría, registro, financiación ni impuestos: los gastos deben configurarse y verificarse para cada operación. La comunidad se presenta como gasto recurrente, no se capitaliza en el coste de compra.

## Procedencia y limitaciones

La base de barrios es una reproducción secundaria de estadísticas registrales. El propio conjunto de datos declara que no es una descarga directa del Ayuntamiento ni ha sido cotejado fila a fila. Los datos registrales reflejan operaciones inscritas, no anuncios activos ni necesariamente el valor actual de una vivienda concreta. El histórico de distrito también es una reproducción secundaria. Se muestran fuente, año y advertencia en la ficha.

## Analizador de oportunidades

El precio objetivo de oferta se calcula como valoración central × (1 − descuento objetivo editable). El coste total estimado suma oferta, gastos de compra porcentuales, reforma y derramas. Los escenarios conservador y optimista aplican una variación porcentual editable sobre el valor de referencia y el precio objetivo; el escenario central utiliza los parámetros base. Son escenarios deterministas de sensibilidad, no probabilidades ni predicciones. No incluyen financiación, intereses, mudanza ni costes recurrentes. Si la confianza de la valoración es baja, el precio objetivo debe tratarse como provisional.

## Privacidad y almacenamiento

Los favoritos, historial, notas, coordenadas, fichas manuales y parámetros del modelo permanecen en LocalStorage. El repositorio solo contiene código y referencias agregadas públicas. No introducir datos particulares de viviendas en archivos versionados.

 
## Histórico de precios por vivienda

El histórico utiliza únicamente las lecturas sucesivas guardadas en el navegador cuando el usuario actualiza sus favoritos. Registra el precio observado, la fecha de lectura y si el precio era del tipo «desde». Separa cambios de categoría «desde» de subidas o bajadas reales para evitar comparaciones engañosas. Cuando una vivienda sale y vuelve a favoritos, el análisis de variación neta se reinicia en el ciclo actual; se conserva el historial bruto anterior.

Indicadores disponibles: variación acumulada desde la primera lectura del ciclo actual, número de rebajas y subidas observadas, fecha del último cambio y días desde que volvió a favoritos. Esta duración **no equivale a días en mercado ni a antigüedad real del anuncio**. El tracker no dispone de una fuente histórica completa de Idealista ni de fecha de publicación verificable. Las señales de negociación son descriptivas: varias rebajas o una bajada reciente justifican investigar, pero no demuestran urgencia del vendedor ni garantizan descuento. No se realiza scraping histórico automático.

 
## Motor de estimación de reformas

El motor estima costes orientativos a partir de superficie intervenida, alcance, calidades, contingencia, gastos indirectos e impuestos introducidos. Bandas base iniciales (€/m² de coste directo): puesta a punto 180–380 (central 260); parcial 400–850 (central 600); integral estándar 650–1.300 (central 900); integral alta calidad 1.100–1.900 (central 1.450). Multiplicadores de calidades: económica 0,85; estándar 1,00; alta 1,25. Son hipótesis de planificación, no una encuesta de presupuestos ni tarifas contrastadas de contratistas de Madrid; deben calibrarse con presupuestos reales.

La fórmula para cada banda es: superficie intervenida × tarifa €/m² × multiplicador de calidad × (1 + contingencia) × (1 + gastos indirectos) × (1 + impuestos configurados). Contingencia inicial 10%, gastos indirectos 12% e impuestos 0% por defecto. El 0% fiscal evita asumir un tipo de IVA uniforme: el usuario debe introducir el aplicable según el alcance y las condiciones de la obra, con verificación profesional. Las partidas de desglose distribuyen el coste directo central y no son mediciones de obra.

El alcance sugerido a partir del estado es una ayuda editable: «a reformar» sugiere integral; «para actualizar», parcial; buen estado, reformado u obra nueva, puesta a punto. La superficie a reformar se inicializa con los m² construidos del anuncio si existen, pero debe sustituirse por la superficie realmente intervenida. No se estiman patologías ocultas, cambios estructurales, amianto, mobiliario suelto ni partidas no declaradas. El usuario puede trasladar la estimación central al campo de coste de reforma del analizador de oportunidades; la cifra se guarda solo en LocalStorage.

 
## Contraste de bandas con referencias públicas de Madrid (consulta: 27-12-2026)

Se han contrastado las bandas integrales con seis páginas públicas de empresas/estudios del sector. Son precios orientativos publicados por proveedores, no presupuestos emitidos para una misma vivienda ni una muestra auditada de operaciones. Hay diferencias de alcance, calidades, honorarios y tratamiento del IVA; por ello no se promedian mecánicamente.

- Cathedral Group publica 650–950 €/m² estándar, 950–1.250 €/m² premium y 1.250–1.900 €/m² alto standing, sin IVA: https://cathedralgroup.es/blog/precio-reforma-integral-madrid-2026
- Capital Reformas publica 450–650 €/m² básico, 700–900 €/m² medio y 1.000–1.500 €/m² alto, sin IVA: https://capitalreformas.es/presupuestos-reformas/
- Grupo Conerys publica 520–650 €/m² económico, 700–950 €/m² medio y 1.000–1.400 €/m² alto, antes de IVA: https://grupoconerys.es/antes-despues-reformas-madrid/
- GTI Arquitectos publica reformas de calidades medias desde 750 €/m² sin IVA, con proyecto y tasas aparte: https://gtiarquitectos.com/precio-arquitectura/precio-reforma-integral/
- Reformadísimo publica 900–1.200 €/m² sin IVA y detalla doce capítulos de una reforma integral: https://www.reformadisimo.es/reformas-integrales-madrid
- MULTI DIRECT publica 450–800 €/m² con IVA incluido, baños 4.000–8.000 € y cocinas 6.000–12.000 €; se mantiene como referencia secundaria porque el tratamiento fiscal y el alcance no son homogéneos: https://multidirect.es/reformas-madrid/

### Ajuste de parámetros

La banda de reforma integral estándar pasa de 700–1.300 (central 950) a **650–1.300 €/m² (central 900)**. La banda de integral alta calidad pasa de 1.000–1.900 (central 1.400) a **1.100–1.900 €/m² (central 1.450)**. Las cifras centrales se sitúan en la zona de solapamiento de las referencias de calidades medias y altas, sin presentar una falsa precisión.

Las bandas de puesta a punto (180–380 €/m²) y reforma parcial (400–850 €/m²) se conservan provisionalmente como hipótesis de planificación: las fuentes encontradas no aportan suficientes rangos comparables de €/m² para estas dos categorías. Para obras parciales deben prevalecer presupuestos por estancia y partidas (cocina, baño, electricidad, ventanas, suelos) frente a una tarifa global por m².

### Limitaciones de la evidencia

Los precios web son referencias comerciales auto-publicadas. Algunos incluyen IVA y otros no; algunos incluyen proyecto, licencias o dirección facultativa y otros los excluyen. No se normalizan importes con un tipo de IVA supuesto. El motor mantiene el impuesto al 0% por defecto y exige introducir el tipo que corresponda tras comprobar el caso concreto. La etiqueta «contrastada con referencias públicas» no significa precio de mercado verificado ni sustituye tres presupuestos comparables.

### Protocolo de calibración con presupuestos reales

Para mejorar las bandas, recopilar al menos tres presupuestos escritos para el mismo alcance y vivienda, con superficie, capítulos, calidades, exclusiones, honorarios, licencias, IVA, plazo y fecha. Convertirlos a €/m² de superficie efectivamente intervenida y comparar solo importes homogéneos. Registrar presupuesto inicial y coste final ejecutado cuando esté disponible. No actualizar una tarifa a partir de un solo presupuesto ni mezclar reformas integrales con baños/cocinas aislados.


## Calibración con un caso real ejecutado: Edgar Neville (Madrid)

Se incorpora un caso de referencia facilitado por el usuario, anonimizado: vivienda en cuarta planta de calle Edgar Neville, 100 m² útiles, cuatro habitaciones y dos baños, reforma integral con redistribución intensiva (demolición de tabiques interiores y reorganización de habitaciones, baños, salón y cocina), coste total comunicado de 100.000 €.

- **Observación normalizada:** 1.000 €/m² útil (100.000 € / 100 m² útiles).
- **Naturaleza de la evidencia:** un único coste ejecutado comunicado por el usuario; no se ha aportado factura, presupuesto desglosado ni certificación independiente.
- **No se conoce:** superficie construida, calidades, alcance exacto de instalaciones y carpinterías, honorarios, licencias, IVA, contingencias ni si todos esos conceptos están incluidos en los 100.000 €.
- **Tratamiento en el motor:** se conserva como ancla empírica independiente y se ofrece una extrapolación lineal por m² útil para comparación. No se convierte a €/m² construido ni se suma contingencia, gastos indirectos o impuestos desconocidos. No sustituye ni reescribe las bandas generales de reforma integral.
- **Limitación estadística:** una observación no permite estimar una distribución, percentiles ni bandas de confianza. El resultado extrapolado es una referencia de escala, no un presupuesto ni un precio de mercado representativo.

El precio de compra comunicado (800.000 € hace unos cuatro años) y la valoración actual aproximada (1.000.000 €) se conservan como contexto narrativo, no como prueba de que la reforma haya creado 200.000 € de valor. La diferencia nominal de 200.000 € no descuenta costes de adquisición, financiación, impuestos, inflación ni otros gastos y no permite atribuir causalidad a la reforma.
