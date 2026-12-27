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
