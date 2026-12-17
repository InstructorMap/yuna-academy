# ACSA Growth — búsquedas sin marca y FAQ · 17/12/2026

Objetivo: que una persona encuentre ACSA por su necesidad, antes de conocer la institución. Las frases de esta matriz son hipótesis de intención, no volúmenes medidos ni posiciones de Google. Usar títulos, respuestas visibles y enlaces relevantes, no meta keywords ni listas repetitivas públicas. No generar páginas por cada sinónimo.

| Intención | Familias de búsquedas que investigará ATLAS | Destino canónico |
| --- | --- | --- |
| Modalidad y flexibilidad | cursos de salud online; cursos de salud virtuales; capacitación en salud a distancia; cursos de emergencias médicas online; cursos 100% virtuales de salud; cursos de salud asincrónicos; estudiar salud desde casa; cursos sin horarios fijos; cursos de salud online en Argentina; cursos online para quienes trabajan | /conocimiento/cursos-online-virtuales.html |
| Primeros auxilios | curso primeros auxilios online; curso de primeros auxilios virtual; primeros auxilios a distancia; curso de primeros auxilios 100% online; curso de RCP online; curso RCP y DEA virtual; curso de socorrismo online; capacitación en primeros auxilios para principiantes; curso de primeros auxilios con certificado privado; cursos de RCP para docentes | /conocimiento/primeros-auxilios-online.html y /formaciones/rcp-dea-primeros-auxilios.html |
| Paramédico | curso paramédico online; curso paramédico virtual; estudiar paramédico a distancia; formación en atención prehospitalaria; paramédico 100% online; curso paramédico asincrónico; estudiar paramédico trabajando por turnos; curso paramédico Argentina; capacitación en traslado sanitario | /formaciones/paramedico-profesional.html |
| Inicio y especialización | curso primer respondiente urbano; capacitación respuesta inicial emergencias; curso trauma prehospitalario; curso soporte vital avanzado; curso emergencias pediátricas; curso emergencias geriátricas; curso emergencias obstétricas; primeros auxilios psicológicos online; curso radiooperador emergencias; curso paramédico deportivo; curso medicina táctica urbana; curso rescate urbano y vehicular; curso instructor emergencias; curso incidentes múltiples víctimas; curso anatomía y fisiología para principiantes | /formaciones/ y ficha correspondiente |
| Público laboral | cursos para bomberos voluntarios; capacitación para personal de seguridad; cursos para policías; cursos para enfermeros; capacitación para choferes de ambulancia; primeros auxilios para empresas; primeros auxilios para docentes; capacitación RCP para clubes; formación para equipos de defensa civil | /instituciones.html y fichas pertinentes |
| Resolver dudas | cuánto cuesta estudiar paramédico; estudiar salud en cuotas; cómo elegir curso de primeros auxilios; diferencia primer respondiente y paramédico; qué validez tiene un certificado privado; cómo verificar certificado de capacitación; qué es REGISA; simulación clínica virtual; cursos con campus virtual | /#preguntas-frecuentes, /conocimiento/, /beneficios.html, /regisa/ y /ecosistema.html |

## Panel fijo V2 (independiente de la línea base V1)

Una vez por semana (miércoles), usar exactamente estas 12 consultas sin añadir la marca ni el dominio. Registrar fecha, motor, evidencia (URL y título si aparece ACSA), y aparición 0/1 exclusivamente en los resultados recuperados; si falla la consulta, marcar no medido. No comparar con cuotas/volúmenes de Google Search Console; mantener V1 los días acordados.

1. cursos de salud online Argentina
2. cursos de salud 100% virtuales Argentina
3. cursos de emergencias médicas a distancia
4. curso primeros auxilios online Argentina
5. curso primeros auxilios virtual 100% online
6. curso de RCP y DEA virtual
7. curso paramédico online Argentina
8. estudiar paramédico a distancia asincrónico
9. curso primer respondiente urbano virtual
10. curso primeros auxilios psicológicos online Argentina
11. curso radiooperador emergencias a distancia
12. capacitación primeros auxilios para empresas Argentina

Explorar variaciones de intención con preguntas naturales en otros días sin alterar la muestra fija. Priorizar preguntas reales que llevan a una ficha pública; preparar propuestas editoriales, no publicar automáticamente. No utilizar "100% online" como afirmación general: hoy solo se anuncia la teoría 100% asincrónica de Paramédico Profesional; las prácticas y modalidades de cada curso se confirman. No prometer prestigio, certificaciones externas, equivalencias oficiales, gratuidad de cursos, puestos de trabajo ni acceso a pilotos. REGISA no es autoridad oficial.

## AEO/QA

- 12 preguntas frecuentes en inicio, HTML legible sin JavaScript; FAQPage refleja literalmente el contenido.
- 16 fichas académicas con pregunta propia, requisitos y alcance de certificación; dos guías nuevas con FAQ adicionales.
- No se promete un resultado enriquecido de Google ni citación automática por asistentes. Las respuestas están diseñadas primero para la utilidad del alumno.
- Regenerar `python acsa/scripts/build-discovery.py` y correr `python acsa/tests/discovery-check.py` después de cambios. 33 URLs públicas, 16 fichas de Course, 6 guías RSS. El test comprueba coincidencia FAQPage/HTML, canonical y enlaces.
- Las métricas de impresiones, CTR, búsquedas que realmente traen visitas y matrículas son posteriores a la indexación; consultar Search Console cuando la propiedad esté verificada.
