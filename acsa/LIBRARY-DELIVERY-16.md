# ACSA — Entrega 16: auditoría y puertas de producción

Fecha de corte: 11/12/2026 (Argentina). Base auditada: 260ad6e85f2ea7f3e55e6c1c0e53b3e8d0f3f754. GitHub Pages de entrega 15: éxito, run 48920834374.

## Evidencia
- Inventario previo a este commit: 228 archivos ACSA. 19 tablas ACSA con RLS habilitada; ninguna permite INSERT a anon. Solo catálogo y páginas de conocimiento tienen lectura anon (sujeta a políticas). RPC de conciliación, creación de orden y emisión de certificados sin EXECUTE para anon/authenticated.
- 119 recursos en GitHub y 119 publicados en YUNA; 43 PDF propios con rutas existentes; 35 audiovisuales; 16 programas, 69 unidades; 120 preguntas y 12 decisiones de casos de evaluación. Sin IDs duplicados ni referencias curriculares, audiovisuales o de evaluación inexistentes. Enlaces locales estáticos de 17 páginas principales sin destinos faltantes.
- Cuatro funciones ACSA activas: acsa-intelligence v3, acsa-mp-checkout v1, acsa-mp-webhook v1, acsa-certificates v1. Estado ACTIVE no demuestra servicio extremo a extremo.
- 0 administradores, 0 alumnos, 0 matrículas, 0 precios habilitados, 0 órdenes, 0 certificados. Conocimiento: 30 páginas indexadas, 0 aprobadas.
- Advisor seguridad: aviso global por protección de contraseñas filtradas desactivada; acsa_ai_usage RLS sin políticas (tabla de uso exclusivamente servidor; conservar cerrada). No modificar ajustes compartidos sin revisión.
- Advisor rendimiento: corregidos 8 FK ACSA sin índice; segunda lectura 0 FK ACSA sin índice. Permanecen 39 avisos de initplan, 5 de políticas permisivas múltiples y 11 índices sin uso observado; no eliminar índices de un sistema sin tráfico ni reescribir políticas sin regresión de acceso. Otros proyectos de YUNA sin cambios.
- Se añade CI de regresión y prueba de integridad; resultado de ejecución se verifica por Actions, no se presupone.

## Decisión: NO-GO comercial general; piloto interno condicionado
| Puerta | Requisito antes de producción |
|---|---|
| Identidad y operación | Cuenta administradora verificada, prueba de alta/correo/recuperación y URL de redirección, carga privada de PDF, prueba real de alumno y docente; verificar backups y restauración. |
| Pagos | Configurar secrets de comercio, firma y credencial; aranceles aprobados; sandbox, pagos pendientes/aprobados/rechazados y reembolso; conciliación de órdenes en revisión y vencidas. No activar live sin aceptación. |
| Académica | Aprobar programas, alcance, derechos, revisión clínica y 30 páginas indexadas. Ampliar guías y videos por unidad; confirmar docentes, prácticas, horarios, requisitos y evaluación certificante de servidor. |
| Legal y privacidad | Condiciones, política de privacidad, información de precios, cancelaciones, tratamiento de datos y alcance de certificados; revisión local. |
| Experiencia | Validar navegador Android/PC, accesibilidad, reproducción, QR, voz y WebGL; pruebas AR/VR físicas. Modelo anatómico conceptual y casos predefinidos no equivalen a atlas ni fisiología validada. |
| IA | Confirmar proveedor, consentimiento, cuota, manejo de errores y fuentes aprobadas; Gemini no validado en conversación real. |
| Integraciones | PayHub, Pagos TIC, REMAEP y PTT educativo siguen pendientes. No usar datos/credenciales reales de EMP en simulación. |

No hay medición de rendimiento en navegador ni prueba de carga, auditoría externa, revisión de licencias de cada fuente o prueba real de pagos. Acceso HTTP desde herramienta de consulta no disponible; Pages exitoso no equivale a prueba funcional. Se conserva el sistema anterior. No se activa comercialización.

## Plan de cierre propuesto
A: identidad, seguridad y piloto de cuentas. B: pagos y certificados de extremo a extremo. C: revisión docente y contenido del primer curso comercializable. D: pruebas de usuario, aceptación y apertura gradual. Priorizar un curso corto antes de Paramédico 1200 h.
