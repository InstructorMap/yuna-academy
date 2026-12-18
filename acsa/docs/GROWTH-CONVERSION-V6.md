# ACSA Growth V6 — de descubrimiento a intención de inscripción · 18/12/2026

## Fricción observada y cambios

- Las fichas públicas enlazaban a aranceles, que requiere una cuenta verificada. Sin cuenta, la puerta enviaba al campus con el curso; el campus puede exigir un perfil antes de iniciar la inscripción, aunque la persona solo quisiera conocer un arancel. Ahora hay un flujo explícito de **cotización**, distinto del flujo de inscripción.
- La cotización conserva el curso al pasar a Mi campus, al generar el enlace de verificación de correo y en la recuperación de contraseña iniciada desde esa intención. Una vez verificada la cuenta, vuelve a la cotización del curso. No crea inscripción, perfil, contrato, reserva, orden ni pago automáticamente. La solicitud de inscripción sigue requiriendo el paso existente del campus y las aprobaciones vigentes.
- Si el curso solicitado no tiene un plan visible, la cotización permanece sin elegir y ofrece consultar a ACSA. No se selecciona Paramédico por error. Para una consulta general el estudiante elige el curso de forma explícita; superadministración mantiene el comportamiento habitual de selección si no pidió uno específico.
- Las 16 fichas muestran un CTA de arancel y otro de WhatsApp con texto genérico y título público del curso. El visitante puede editar o descartar el borrador; no se realiza ningún envío automático ni se recoge información personal. Barra de acciones móvil y explicación accesible al pie del programa.
- Catálogo /formaciones/#como-inscribirme con recorrido de cuatro pasos y FAQ en inicio, sin obligar a visitar una nueva URL antes de la cotización.

## Límites

- No se modificaron montos, cuotas, descuentos, GDA, requisitos de admisión, estados de alumnos, emisión de Coins, pasarela, edge functions, tablas, RLS, contratos, titularidad ni permisos. La cotización sigue sujeta a autenticación y reglas existentes. No se publican aranceles privados.
- Se mantuvieron noindex y ausencia de estadísticas en aranceles y campus. No se incorporó un identificador a enlaces personales, pedidos o WhatsApp. Los eventos opcionales ya existentes son únicamente contacto y arancel desde páginas públicas.
- El curso de Paramédico tiene teoría 100% asincrónica; no afirmar que las prácticas sean virtuales ni que se garantice empleo, título o matrícula oficial.
- La prueba de la navegación se ejecutó con módulos reales y DOM/DB sintéticos, sin alta de cuenta ni pago real. Verificar el flujo de confirmación de correo con una cuenta de prueba autorizada antes de declarar validado de punta a punta con el proveedor.

## Medición de conversión

Consulta versionada `acsa/database/growth-cro-readonly-asari.sql`. Solo lectura de la tabla consentida en Asari (registros-whitelabel). Cohorte: sesiones anónimas con una vista registrada en los siete días completos anteriores a hoy, Argentina. Un clic solo se cuenta cuando existe una vista previa en la cohorte. Por curso, cuenta una intención posterior a una vista de esa ficha, en esa misma ficha. El evento combinado (contacto O arancel) se deduplica; no se suman ambos eventos como personas.

- Total de sesiones con vista, clic de programa, vista de ficha, clic de arancel, contacto, unión y solapamiento.
- Por cada página de formación: sesiones con vista, arancel, contacto y unión de ambos.
- Denominador: sesiones consentidas con vista; si cero, tasa no disponible. No son visitantes únicos, solicitudes recibidas, inscripciones pagadas, ventas ni atribución de adquisición.
- Ventana inicial parcial: 11 al 17/12/2026, previa al comienzo de la instrumentación del 18/12, sin eventos consentidos registrados; no es evidencia de ausencia de tráfico. En los primeros siete días, no inferir tasas estables.
- Seguimiento MIDAS independiente, sin nuevas escrituras, datos personales ni cambios de horario. No unir pagos de YUNA/IRIS con las sesiones de navegación. Analizar por curso con volumen suficiente antes de proponer cambios; no hay resultados observados para un experimento A/B ni se debe prometer aumento de conversión.
