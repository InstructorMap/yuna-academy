# ACSA — Protocolo de aceptación del piloto (12/12/2026)

## Decisión
Candidato a piloto académico supervisado, no autorizado para comercialización masiva. El piloto humano no ha ocurrido todavía. La ejecución SQL de aceptación se hizo dentro de una transacción revertida; no quedaron usuarios, resultados, calificaciones ni certificados sintéticos.

## Preparación existente
- Paramédico Profesional y Radiooperador de Emergencias: actividades borrador "PILOTO ACSA · Recorrido académico (sin validez curricular)".
- XR: escenario borrador "PILOTO ACSA · Familiarización con el simulador".
- No publicar hasta que dirección revise y seleccione participantes. La publicación de tareas es por curso, no por cohorte: si hay alumnos no piloto, coordinar una ventana de prueba o no publicar.
- No utilizar finalizar matrícula ni emitir certificados reales para un recorrido de prueba. La certificación se ensayó únicamente en transacción revertida.
- No habilitar un precio sin decisión expresa de la administración y revisión académica.

## Evidencias de la ejecución
- Aprobado SQL: cuenta estudiante matriculada accede al bundle privado de Paramédico, lee la actividad, entrega respuesta, consulta asignación XR y guarda resultado. Docente/administrador registra devolución y consulta resultado. Cuenta ajena no ve actividad, evaluación ni resultados, ni puede enviar respuesta; estudiante no puede autocalificarse.
- Verificado: cero cuentas sintéticas, actividades publicadas o resultados de simulación persistidos por la prueba.
- Prueba previa de pagos y certificados: orden, rechazo de importe incorrecto, pago pendiente, activación simulada, idempotencia, certificado únicamente tras completar matrícula.
- Pruebas automatizadas previas: https://github.com/InstructorMap/yuna-academy/actions/runs/49018710558
- La primera prueba SQL usó ID explícito no autorizado por los privilegios por columna; se corrigió usando IDs asignados por defecto, sin ampliar permisos.

## Recorrido presencial o remoto
1. Superadministrador: comprobar acceso, diagnóstico Mercado Pago en comercial (solo lectura), y activar invitaciones de personal desde Personal y roles.
2. Directores: revisar material y aprobar consignas piloto; comprobar cuenta confirmada y acceso.
3. Participantes (5–10 personas invitadas voluntariamente): registrar cuenta real, verificar correo; administración aprueba matrícula en curso elegido. No cobrar en el piloto académico.
4. Alumno: ingresar desde móvil y computadora; abrir PDF; marcar lectura; probar Apollo/Sophia; completar consigna técnica; para Paramédico, abrir escenario XR y guardar resultado.
5. Docente: revisar entrega, registrar devolución identificada como prueba técnica y comprobar que aparece para alumno. No completar matrícula por esta prueba.
6. Iris: probar consulta escrita, conversación por voz cuando el navegador lo permita, avatar animado, derivación a portal; comprobar que no promete precios ni certificaciones oficiales.
7. Registrar resultado de cada prueba, fecha, dispositivo, responsable y evidencia sin datos de pacientes ni credenciales. Cerrar piloto ocultando consignas/retirando escenario cuando proceda. No eliminar evidencias ni registros reales sin autorización.

## Bloqueos de lanzamiento
- Confirmar acceso del segundo director; sin alumnos no pertenecientes al personal registrado al momento de la revisión.
- Validación humana del contenido, derechos de uso de recursos y condiciones de prácticas; 14 de 16 formaciones sin banco propio de preguntas.
- Mercado Pago: cero aranceles habilitados; diagnóstico API y pago real supervisado pendientes. No confundir simulación SQL con acreditación externa.
- ARM: ACSA con siete agentes habilitados, conector externo pendiente. Iris usa núcleo y voz compartidos y visuales originales; canal central de conversaciones aún no integrado. No habilitar conversación persistente sin consentimiento y controles de proyecto.
- Términos/privacidad específicos aprobados por la institución y plan de recuperación; prueba de restauración pendiente.
- Comprobación de producción, voz y animaciones en dispositivos reales.

## Criterio de cierre
Acta firmada o aprobada por responsable, pruebas reales con evidencia y ninguna incidencia crítica abierta. Si falta evidencia, mantener estado pendiente. No prometer lanzamiento masivo para los 16 cursos por aprobar el piloto de dos.
