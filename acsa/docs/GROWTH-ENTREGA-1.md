# ACSA Growth — Entrega 1 · 17/12/2026

## Baseline comprobada
- HTTPS en dominio verificado; www redirige a dominio raíz según Vercel.
- robots.txt y sitemap.xml respondían HTTP 404; llms.txt ausente del proyecto ACSA.
- Catálogo público y temarios se cargaban tras ejecutar JS y consultar el RPC de Supabase. La consulta de solo lectura del RPC público devolvió 16 programas.
- El dominio raíz no devolvió resultados en la búsqueda de diagnóstico; una búsqueda site: no equivale a un informe exhaustivo de Google Search Console.
- REGISA ya dispone de portal independiente; su primera entrega contempla admisibilidad y verificación institucional, no emisión comercial de competencias. App Android y XR tienen funciones en validación.
- La medición anterior se conserva; su endpoint no se ha validado como fuente operativa para medir conversiones del nuevo catálogo.

## Implementación
- HTML accesible sin JavaScript: catálogo y 16 fichas estáticas con metadatos, temario, público, contexto y enlaces al programa y arancel vigentes. Los destinos de los pagos se conservan.
- Centro de conocimiento: cuatro guías propias de orientación (no consejo clínico), herramienta de orientación sin registro, acceso al piloto editorial y verificador REGISA.
- Ecosistema tecnológico, beneficios/Partners y oferta institucional. Enlaces visibles desde inicio; metadata Open Graph y canonical; JSON-LD Course, EducationalOrganization, WebSite, ItemList, BreadcrumbList, Article y FAQPage según el contenido público real.
- sitemap.xml, robots.txt, llms.txt y RSS; 31 URLs canónicas. Archivo de verificación IndexNow y script de envío público posterior al despliegue. llms.txt es informativo, no garantiza citación. No hay promesas de posicionamiento ni avales.
- noindex en interfaces de cuenta, pagos, administración y simulación privada: esto no reemplaza autentificación/RLS. No se cambian controles de acceso, lógica de cobros, precios, paneles, ni credenciales. Se conservan identidad, carrusel, navegación y recursos.
- Snapshot únicamente del RPC público, sin datos de alumnos ni material protegido. No se congela el circuito de matrícula: la consulta dinámica sigue siendo la fuente vigente. Las fichas advierten la fecha de la captura y enlazan al programa actual.

## Verificación y administración
1. Ejecutar `python acsa/scripts/build-discovery.py` y `python acsa/tests/discovery-check.py`.
2. Actualizar la captura desde `public.acsa_catalog_public()` al cambiar catálogo; revisar los textos de cada curso y el sello temporal del generador. No publicar páginas para cursos no activos. Vincular automatización de este mantenimiento en Entrega 2.
3. Comprobar HTTP 200 en el dominio real para robots, sitemap, llms, feed y cada URL del sitemap. Validar enlaces, render móvil y accesibilidad. Usar solo catálogo público y autentificación existente.
4. Google Search Console: ingresar en https://search.google.com/search-console/ con la cuenta institucional; agregar propiedad Dominio acsaedu.com.ar y obtener el TXT de verificación. Agregar únicamente el TXT exacto al DNS autoritativo, comprobar la propiedad y enviar https://acsaedu.com.ar/sitemap.xml. Inspeccionar inicio, catálogo, Paramédico y REGISA. No usar Indexing API de Google para páginas de curso. No afirmar que se indexaron hasta ver el informe.
5. Bing Webmaster Tools: https://www.bing.com/webmasters/ ; agregar la propiedad, verificar y enviar el sitemap. Se puede importar una propiedad de Search Console ya verificada. IndexNow: después de confirmar la clave en producción ejecutar `python acsa/scripts/submit-indexnow.py` y registrar la respuesta HTTP; no repetir envíos si no hubo cambios.
6. Growth Intelligence, próxima entrega: monitorizar impresiones/clics por consultas de marca y no marca, CTR, errores de rastreo, acciones de orientación y conversión a matrícula pagada; usar eventos consentidos, deduplicados y sin PII. Validar el destino de métricas antes de extender la medición. Medir conversiones agregadas sin tocar checkout. Mantener editorial, revisión académica, autoridad externa, distribución y actualizaciones programadas.
7. Revisar autoría y referencias académicas antes de publicar nuevos artículos clínicos, validar demostraciones VR/RA y disponibilidad Android, y mantener REGISA con identidad y alcance propios. Las guías nuevas son orientación institucional, no protocolos ni materiales de práctica clínica revisados por un tercero.

Fuentes técnicas oficiales: Google Search Central (requisitos técnicos, sitemaps, noindex, optimización de IA), Schema.org e IndexNow.
