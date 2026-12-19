# Conector Chrome · Tracker Idealista 1.0.7

## Instalar o actualizar

1. Descarga el repositorio completo desde **Code → Download ZIP** o desde `https://github.com/gonzsb/idealista-tracker/archive/refs/heads/main.zip`.
2. Descomprime el archivo.
3. Abre `chrome://extensions` en Chrome y activa **Modo de desarrollador**.
4. Si ya tenías el conector, pulsa **Actualizar** en la tarjeta de la extensión. Si Chrome no recoge los nuevos archivos, elimina la versión anterior y usa **Cargar descomprimida** seleccionando la carpeta `conector-chrome` de la descarga.
5. Comprueba que aparece la versión 1.0.6.

## Capturar oferta de Idealista

1. Abre una búsqueda de venta en Idealista dentro de los barrios objetivo.
2. En la esquina inferior derecha aparecerá «Vivienda Radar · Captura local».
3. Pulsa **Guardar esta página**. La extensión guarda los anuncios visibles y deduplica por ID.
4. Repite en cada página de resultados que quieras incorporar.
5. Abre [Radar de obra nueva](https://gonzsb.github.io/idealista-tracker/promotions.html) y pulsa **Importar capturas de Chrome** en el panel «Mapa y distribución de oferta Idealista».

La captura se guarda en el almacenamiento local de la extensión y el dashboard importa una copia en el almacenamiento local del navegador. No se envían anuncios capturados al repositorio público.

## Alcance y limitaciones

- Captura solo las tarjetas visibles de la página abierta; no recorre automáticamente la paginación.
- El inventario refleja páginas visitadas, no todo el stock disponible en Idealista.
- No se infiere que un anuncio haya desaparecido por no aparecer en una captura posterior.
- La zona se clasifica solo cuando el texto de la ficha coincide con un barrio objetivo.
- No se inventan coordenadas. La vista actual es una distribución por zona, no un mapa de puntos de cada inmueble.
- La extracción puede necesitar mantenimiento si Idealista modifica su HTML.


## Captura paginada (versión 1.0.7)

En una búsqueda de Idealista, pulsa **Capturar búsqueda completa**. El conector guarda los anuncios visibles y avanza por los enlaces de paginación detectados. La ejecución se detiene cuando alcanza el total declarado por Idealista, llega al final de las páginas, detecta un bucle, supera 60 páginas o encuentra un error. En el Radar, importa la captura para consultar el historial de cobertura.

El estado **completa** solo indica que los IDs únicos capturados en esa ejecución alcanzan el total declarado que el portal mostraba para esa búsqueda. No garantiza cobertura de todos los barrios ni de todo el mercado. Si no se puede detectar el total o faltan anuncios, el estado será parcial.


### Coordenadas cartográficas
Si una tarjeta de resultados expone atributos DOM explícitos de latitud y longitud, se guardan junto al anuncio y se muestran como círculos en el mapa. Su precisión se etiqueta como no verificada: no se asume que corresponda al portal o edificio exacto. Si no existen coordenadas explícitas, no se genera un pin y se mantiene la distribución por zona.


### Histórico local de observaciones (1.0.8)

Cada captura añade al anuncio una observación fechada con precio, superficie, habitaciones, zona detectada y referencia a la búsqueda/crawl. Se conservan las últimas 100 observaciones por ID de Idealista. Una captura repetida dentro del mismo crawl no duplica el registro. El historial permanece en `chrome.storage.local`; al importar desde el Radar se incorpora al almacenamiento local del navegador. No se sincroniza entre dispositivos ni se publica en GitHub. Las variaciones solo son fiables desde la primera captura registrada; no reconstruyen precios anteriores a la instalación/uso de esta versión.
