# ACSA XR 2.0 — contrato de personajes
Se conservan Daniel estático y los retratos/GIF originales de Apollo y Sophia.
## Recursos que faltan
- assets/daniel-articulado.glb (máximo 12 MB): Daniel acostado, 1,77 m, esqueleto con skinning, cabeza hacia -Z, sin traslación del cuerpo durante clips. Clips exactos ACSA_Breath (ciclo completo, sin saltos) y ACSA_Response (gesto breve, sin desplazamiento). No autorizar clips ajenos como acciones clínicas.
- assets/apollo-articulado.glb y assets/sophia-articulada.glb (objetivo máximo 24 MiB por archivo): identidad y uniforme de los retratos existentes, rig compatible Mixamo/TalkingHead, ARKit y visemas Oculus. No sustituir por personajes de referencia.
- Probar primero en avatar-3d.html, importación local. No publicar modelos no autorizados o sin licencia compatible.
## Herramientas
https://github.com/met4citizen/TalkingHead/blob/main/blender/MPFB/MPFB.md
https://www.makehumancommunity.org/mpfb/docs/exporting/export_copy.html
https://gltf-transform.dev/
## Límites
Las animaciones del paciente son visuales, no un modelo fisiológico validado. No se incluyen nuevos archivos binarios personalizados en esta entrega. El visor de mentores es una prueba independiente. Validar orientación, rostro, rig, escala, rendimiento y licencias antes de publicación final.

## 6.4: presencia en simulador
Mentores de pie, eje frontal +Z, escala humana, sin desplazamiento de raíz. Clips obligatorios `ACSA_Idle`, `ACSA_Guide`, `ACSA_Debate`, `ACSA_Listen`; rig skinned y huesos. Importación GLB local de prueba en Opciones → Modelos corporales. 24 MiB máximo; identidad y licencia a verificar por separado. Sin GLB personalizado se conserva retrato/GIF contextual original. AR no coloca cuerpos de mentores. No sincronización labial fonética en cuerpo 3D.
