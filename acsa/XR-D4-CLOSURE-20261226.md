# ACSA XR — D4 / candidata 0.5.0 (2026-12-26)
D1–D3 están integradas en la rama de entrega. D4 no modifica la producción, el acceso por matrícula, el proyecto YUNA, las credenciales, los tutores, ni los circuitos de Neural Lab existentes.

## Cambios
- Presupuesto adaptativo de píxeles en pantalla 3D: reduce resolución ante cargas sostenidas y la recupera gradualmente; no altera el framebuffer del visor XR. Suspende el render de pantalla cuando no es visible. Proyección ligera de estado para el reloj y animación, mantiene el historial clínico completo.
- Daniel usa automáticamente el GLB local existente; los recursos premium opcionales siguen disponibles mediante selección explícita. Fallback procedural y flujo sin WebGL conservados.
- Puente Android no anuncia RA clínica en dispositivos incompatibles; validación de actividad del simulador y manejo del fallo de shader. Candidata 0.5.0, paquete y firma institucional existentes sin cambiar. La PR produce APK debug sin secretos de firma/Firebase; producción se firma exclusivamente en el flujo existente de main.
- Manifiesto SHA-256 de archivos críticos en la APK; verifica identidad de build, simulador, modelos, Neural Lab, Kokoro, piloto editorial y clips de los tres personajes; no empaqueta QA/SQL/secretos. No sustituye una revisión completa de seguridad.
- CI de navegador Chromium en escritorio y dos viewports móviles con WebGL por software, autenticación/remoto y speech de prueba aislados; evidencia de pantallas. CI de regresión JS y PostgreSQL desechable, además de compilación y auditoría de APK. Revisar el resultado de cada ejecución, no inferir aprobación por la definición del workflow.

## Criterios de promoción (no son resultados ya obtenidos)
1. Los tres workflows terminan en verde; APK debug instalada con un perfil de pruebas (no sustituye una APK firmada).
2. Crear entorno de pruebas autorizado y separado de YUNA productivo. Backup/plan de reversión; instalar primero las ampliaciones SQL D3 y las versiones correspondientes de acsa-intelligence, acsa-neural-training y acsa-neural-evolution. Verificar contrato antiguo y nuevo, acceso alumno/docente y publicación/revisión de Neural Lab; no borrar ni reemplazar conocimiento aprobado.
3. Probar dos cuentas autorizadas, observación de sala y privacidad/roles. No es multiplayer de avatares ni intervención simultánea.
4. Validación presencial: teléfono ARCore compatible, teléfono incompatible, permisos de cámara/micrófono, anclaje, manos, contacto, voz real de Daniel/Apollo/Sophia, alarma y pausa, retorno de segundo plano, pérdida de conectividad, navegación campus, pago/descarga, notificaciones. Visor WebXR real: seguimiento, control y salida/recuperación. No afirmar soporte de visor por probar Chromium.
5. ACSA revisa clínicamente los 50 casos ficticios, sus variaciones fisiológicas y procedimientos; no son un protocolo validado ni reemplazan práctica supervisada. La descarga de desfibrilador/RCP avanzada, acceso IV y otros procedimientos no implementados no se presentan como disponibles.
6. Tras evidencia física, clínica y de integración aprobada por el responsable, promover rama y migraciones coordinadamente, construir APK firmada con la clave existente, verificar actualización desde APK previa y ensayar reversión. Monitorear errores y acceso; solo entonces distribuir.

La integración con Neural Lab forma parte del producto, no es un accesorio: sus flujos de revisión y publicación y la identidad/voz de cada personaje se preservan. La revisión D3 agrega variantes y registros de práctica, pero requiere instalar sus cambios backend antes de habilitarlos para los alumnos. El entorno inspeccionado no dispone de rama de pruebas; no se creó una instancia facturable ni se tocó producción.
