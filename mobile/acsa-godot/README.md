# ACSA HyperReal XR · preparación D1

Base: rama acsa-xr-clinica-d2, versión Android 0.6.2. Este proyecto aislado no reemplaza la APK original ni modifica el campus, Supabase, Neuralab o los casos.

## Estado
- Godot 4.8, renderer Compatibility, escena original de ambulancia de geometría provisional, materiales PBR parametrizados, luces, sombras seleccionables y controles táctiles.
- Renderiza respiración, sangrado y monitor a partir de estado recibido del motor ACSA original; sin motor clínico paralelo. No presenta diagnóstico ni datos de monitor sin conectar.
- Puente de desarrollo restringido a loopback; un caso sintético, sin credenciales ni información personal. No desplegar como API pública.
- No son modelos humanos de alta fidelidad. No hay aún manipulación clínica física, rig esquelético de personajes, tela, audio espacial ni reconocimiento de voz. La conexión Android autónoma, Supabase y Neuralab quedan pendientes; el APK de prueba es inicialmente una vista técnica 3D, no un simulador clínico autónomo.

## Prueba local (desde raíz del repo)
```sh
node --test mobile/acsa-godot/bridge/bridge.test.mjs
godot --headless --path mobile/acsa-godot --editor --import --quit
godot --headless --path mobile/acsa-godot --script tests/smoke.gd
node mobile/acsa-godot/bridge/server.mjs
# En otro terminal:
godot --path mobile/acsa-godot
```

## Android
Workflow aislado de la rama acsa-godot-hyperreal-d1: valida, importa y exporta APK de depuración arm64 con identidad independiente (ar.com.acsaedu.hyperreal.preview), sin reemplazar la app 0.6.2. Una firma de depuración **no** equivale a la firma institucional ASARI. No publicar ni distribuir a alumnos.

El objetivo de 30 FPS sostenidos y el funcionamiento en el Nubia Neo 2 requieren prueba física (no se certifican con headless). La APK no se considera entregada hasta que el artefacto de CI esté disponible y se verifique su paquete y firma.
