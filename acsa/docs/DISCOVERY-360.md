# ACSA Discovery 360 — 28/12/2026

## Fuente verificable y alcance
- Lectura de la proyección pública `public.acsa_catalog_public()` (28/12/2026): 16 programas. No se consultaron ni modificaron alumnos, credenciales, cobros o datos privados. Paramédico Deportivo conserva 50 horas y pasa de 4 a 10 módulos en las superficies públicas.
- El snapshot y su fecha de consulta viven en `scripts/discovery-catalog.json` y `scripts/discovery-catalog-meta.json`. Los títulos de módulos solo normalizan el espacio en blanco.
- La actualización no regenera páginas completas: preserva el HTML revisado, botones, enlaces de inscripción, cambios comerciales, menú, analítica, y sitemap existente. Nuevos programas requieren una ficha revisada y mapeo explícito. No confundir la fecha de consulta con la de una modificación curricular.
- `python acsa/scripts/build-discovery.py --check` detecta divergencias sin escribir. Para actualizar, refrescar el snapshot público y su fecha, ejecutar sin --check, inspeccionar el diff y correr las pruebas.
- El sitemap mantiene las 40 URLs, incluyendo investigación y editorial. Solo las páginas con una modificación sustantiva de esta entrega tienen lastmod del 28/12; no se inventan fechas para las restantes.
- 16 fichas, 30 nodos institucionales con alias ACSA/ACSAedu/ACSA EDU/ACSA Argentina; 26 páginas con 134 pares pregunta/respuesta coincidentes con el HTML; 7 recursos RSS; llms.txt actualizado y enlazado a investigación, editorial y guías. No hay marcado de avales, reseñas o reconocimientos externos inventados.
- La página institucional distingue trabajos técnicos con DOI declarado de artículos revisados por pares, acreditación y validación clínica. Los registros externos deberán comprobarse individualmente antes de declarar confirmación independiente.

## Pruebas
```sh
python acsa/tests/discovery-check.py
python acsa/scripts/build-discovery.py --check
python acsa/scripts/submit-indexnow.py --lastmod 2026-12-28 --dry-run
```
La prueba estática revisa canónicas, H1, descripción, JSON-LD, concordancia FAQ visible, temarios, enlaces internos, recursos de difusión, exclusión de vistas privadas y estabilidad del sincronizador. No reemplaza la comprobación HTTP del despliegue ni una inspección en Google Search Console.

## Publicación y monitoreo
1. Tras desplegar y comprobar el dominio público, ejecutar `python acsa/scripts/submit-indexnow.py --lastmod 2026-12-28` para las 7 URLs con lastmod de esta entrega. No repetir el envío sin cambios. IndexNow no garantiza indexación y no sustituye Search Console.
2. En Search Console: revisar sitemap y páginas indexadas/excluidas (distinguir noindex intencional); inspeccionar inicio, acerca, catálogo, Paramédico Profesional y Paramédico Deportivo; revisar canonical seleccionada y robots. Solicitar indexación de las páginas prioritarias si corresponde.
3. En Bing Webmaster Tools: verificar propiedad, volumen y cobertura de URLs, respuesta IndexNow, e inspección de las prioridades. No simular acceso a estas cuentas.
4. Registrar semanalmente consultas exactas de marca ACSAedu y ACSA (incluyendo Argentina/Academia de Ciencias de la Salud) y consultas de descubrimiento (curso de paramédico online, primeros auxilios virtual, RCP y DEA, emergencias prehospitalarias). Separar corrección automática, impressions/clicks/posición de Search Console, resultados públicos y aterrizajes/consultas comerciales. No tratar búsquedas propias como señal de demanda.
5. Verificar referencias externas reales, DOI y perfiles institucionales; solicitar enlaces pertinentes solo de entidades con relación auténtica. Medir menciones y citaciones mediante muestras repetibles de buscadores y motores de respuesta, registrando fecha, mercado y fuente. No comprar enlaces ni prometer citación.
6. El archivo llms.txt es auxiliar: no constituye un requisito de Google ni promete visibilidad en motores generativos. Las FAQ son respuestas útiles, no garantía de resultados enriquecidos. SEO, AEO y GEO conservan el mismo contenido fuente y acceso público.

## Cierre — evidencia real 28/12/2026

- Google público sin sesión, Argentina: la búsqueda normal `acsaedu` (incluso entre comillas en esta prueba) mostraba resultados de Acadeu; al forzar sin autocorrección `nfpr=1`, el primer resultado orgánico era el dominio ACSA. `ACSA Academia de Ciencias de la Salud`: cuarto resultado orgánico en la muestra; `ACSA`: no se vio el dominio en la primera página. `site:acsaedu.com.ar`: 10 resultados visibles en la primera página, incluido inicio, REGISA, catálogo, conocimiento, instituciones, programa Paramédico, beneficios, orientación, comparador y ficha Paramédico. No es el total indexado. La muestra no garantiza una posición universal.
- Las 40 URL públicas devolvieron HTTP 200, canonical coincidente y sin noindex. robots.txt, llms.txt y RSS accesibles. IndexNow HTTP 200 en las siete URL de la entrega anterior; no confirma cobertura Bing.
- Search Console sin sesión: pendiente acceso autenticado al panel; correo Google confirmó recopilación de impresiones desde 18/12 y aviso de exclusiones por noindex del 20/12, no identificar URLs sin el informe. No atribuir posiciones, clics ni cobertura total a esos correos. Bing público no devolvió una lista verificable en la superficie utilizada.
- DataCite API pública respondió HTTP 200 y estado findable para los cuatro DOI (10.5281/zenodo.25392535, .25392537, .25392516, .25392552); cotejados títulos, autoría, fecha 18/12/2026, tipo Report y licencia CC BY 4.0. La página de investigación se ajusta a esta metadata. El Boletín Oficial del 17/12/2026 contiene el nombre de dominio acsaedu; ello no es aval académico ni demuestra backlink.
- Seguimiento del panel de marca y GEO agregado a la tarea existente ATLAS ACSA, V6 los lunes, conservando las series V1/V2/V4/V5, horario, presupuesto y límites. No se ha verificado presencia en todos los motores de IA ni cobertura del panel Google/Bing; queda al alcance de fuentes autorizadas y comprobables. No efectuar búsquedas artificiales, compra de enlaces ni reenvío masivo a IndexNow.
