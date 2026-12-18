# ACSA Growth — descubrimiento y medición

## Auditoría, 17/12/2026
- 33/33 URLs del sitemap sirvieron con HTTP 200 y canonical esperado, sin noindex en el conjunto público. Un UA que imita un robot comprueba accesibilidad, no un rastreo real del buscador.
- Hallazgo en Asari (registros-whitelabel): public.academic_site_events existía, RLS activa, pero anon/authenticated no tenían permiso INSERT (event_day es una columna generada válida a partir de created_at UTC). Cero eventos ACSA en el momento de la inspección. Esto es un fallo de medición, no evidencia de cero visitantes.
- La herramienta PageSpeed API respondió HTTP 429. No se inventaron LCP, CLS, INP ni puntuaciones Lighthouse; las medidas HTTP locales son pruebas puntuales, no métricas de campo. El binario Chromium local tampoco estaba disponible.
- Las imágenes de inicio auditadas son WebP y ya emplean lazy loading fuera del hero. Se declaran dimensiones intrínsecas de las imágenes existentes; no cambia el diseño ni la programación del carrusel.
- Google Search Console y Bing necesitan propiedad y autenticación verificadas. El sitemap es https://acsaedu.com.ar/sitemap.xml. IndexNow fue notificado en entregas anteriores; no garantiza indexación.

## Instrumentación
- Se aprovecha el destino ACSA existente (Asari) en lugar de contratar otra herramienta. Consentimiento renovado y explícito, desactivado por defecto; no se reutiliza la autorización de la versión antigua para campos nuevos.
- 33 claves de página permiten medir el inicio, las fichas estáticas, centro de conocimiento, guías, programa, app y otros accesos públicos. El portal REGISA mantiene su identidad; solo se cuenta la intención de ir desde ACSA a REGISA. No instrumentar administración, pagos, alumno ni contenidos privados.
- Taxonomía cerrada: page/event_key/zone/source_channel; identificador aleatorio de sesión en sessionStorage y retención 30 días. Solo clasificar referrer/UTM reconocidos en canal general; jamás retener strings de URL, respuestas, consultas, nombre, teléfono o email. Direct indica referrer ausente; no distingue bookmark, app o privacidad del navegador. Search/AI/social no prueban tráfico orgánico ni una recomendación.
- Cada evento se deduplica en navegador y por la PK existente (sesión, página, acción, zona, campaña, día). La fecha y hora son del servidor, no editables por la API; se conserva el día UTC generado para deduplicación y se filtra created_at con límites de calendario argentino para informes. RLS conserva su condición project_key y validación de campaña institucional. Los roles públicos solo tienen INSERT sobre las columnas requeridas, no lectura ni edición.
- La tarea de retención elimina únicamente eventos de ACSA mayores a 30 días; no toca otras tablas. Al no identificar visitantes, el endpoint público admite señales enviadas por clientes y puede recibir actividad artificial; observar picos y no usar como evidencia financiera.
- Medir sesiones con consentimiento, clic en programas, clic en arancel (intención), consulta, apertura de FAQ, orientación completada, clic a REGISA y canales generales. No son usuarios únicos, todos los visitantes, formularios enviados ni pagos. No sumar sesiones de canales si un mismo navegador inicia una sesión nueva.
- Las solicitudes, cobros confirmados y matrículas se obtienen separadamente de los indicadores existentes de IRIS y MIDAS. No se une una sesión con una cuenta ni una orden de pago; por tanto, no se atribuye una matrícula a un canal.
- Consulta agregada para MIDAS: growth-consented-analytics-readonly-asari.sql, siete días completos AR. No exponer filas ni identificadores ni sumar cortes móviles. Cero observado solo significa cero eventos consentidos si la instrumentación fue verificada; si no, no medido.

## Puesta en producción y control
1. Mantener la autorización acotada a la corrección de telemetría anónima; no cambiar permisos de otras tablas ni de cuentas.
2. Aplicar exclusivamente en proyecto Asari el SQL growth-consented-analytics-v3-asari.sql, NO YUNA. Validar un INSERT anónimo sintético y rechazos de SELECT/campo no autorizado y proyecto ajeno. Quitar la fila técnica por UUID exacto y comprobar cero restos.
3. Publicar los cambios de front-end; comprobar HTTP 200 de todos los recursos. Ejecutar `node acsa/tests/growth-metrics.test.mjs` y `python acsa/tests/discovery-check.py`. Repetir con consentimiento en navegador sin crear órdenes ni cambiar permisos del campus.
4. Buscar rendimiento real con PageSpeed Insights para inicio, formación y guía; usar resultados de campo cuando existan, no mezclar con laboratorio.
5. Search Console: ingresar con cuenta institucional, crear propiedad dominio acsaedu.com.ar o prefijo https://acsaedu.com.ar/, usar el TXT exacto de DNS o meta HTML provista por la consola. No sustituir registros existentes. Verificar y enviar sitemap. Bing: importar desde propiedad verificada o verificar con código de Bing y enviar sitemap.
6. Mantener V1/V2 de ATLAS; registrar impresiones, clics, CTR y consultas reales solo después de verificar y disponer de informes de Search Console. Para el resto, conservar el flujo de medición agregado, sin servicios pagos ni campañas.
