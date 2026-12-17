# Idealista Tracker

Panel personal para revisar favoritos de Idealista, comparar viviendas y seguir sus cambios de precio. La web guarda los datos en el navegador de cada visitante. El repositorio contiene el código de la página.

## Abrir el panel

[Abrir Idealista Tracker](https://gonzsb.github.io/idealista-tracker/)

En **Actualizar favoritos** encontrarás cómo traer tu selección de Idealista. Puedes guardar una copia privada y cargarla en otro navegador.

## Referencia

Las vistas de seguimiento, los filtros y la exportación CSV se inspiran en [idealista-tracker-ai, de sergi039](https://github.com/sergi039/idealista-tracker-ai).

## Sincronización privada entre dispositivos

La arquitectura de sincronización autenticada está documentada en [SUPABASE-SYNC.md](SUPABASE-SYNC.md). El esquema SQL inicial está en `supabase/migrations/`. La sincronización todavía no está activada: el dashboard continúa utilizando almacenamiento local hasta provisionar y configurar el backend privado.
