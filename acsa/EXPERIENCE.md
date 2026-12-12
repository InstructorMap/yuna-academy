# ACSA — experiencia del alumno, entrega 1
Interfaz centrada en un único escenario y un panel contextual; presentación previa al caso; elección 3D o práctica sin 3D; cronómetro empieza por acción explícita. Navegación Paciente, Equipo, Monitor, Hablar, Mentores; opciones de cámara/XR/diagnóstico y bitácora separadas. Se reutilizan los nodos originales y sus manejadores; sin duplicar IDs ni motor. El caso finalizado lleva a la reflexión. El modo convencional sigue disponible. No incorpora aún modos guiado/evaluativo ni cambios de fisiología, voz o modelos. Validación física móvil y escritorio pendiente.

## Entrega 2 — modalidades
Guiada: preguntas de reflexión basadas en evidencia registrada, no recomendaciones clínicas. Libre: mentoría a demanda. Evaluación formativa: sin mentoría durante el ejercicio; se bloquea también el acceso directo por voz dentro del simulador. Modalidad bloqueada desde inicio hasta reinicio, incluida en exportación JSON; no cambia el esquema Supabase ni constituye evaluación certificada. Devolución de actividad al finalizar. No es examen protegido: puede abrirse una página externa, y las reglas clínicas aún contienen mensajes docentes. Sin pruebas de hardware.

Debate posterior al caso: consultas a mentores tras finalizar, con estado final congelado y sin modificar los registros ni contadores originales.

## Entrega 3 — interacción unificada
Botón persistente de conversación, permiso explícito, diálogo por turnos y alternativa de texto. Propuestas de voz con confirmación táctil y por voz; feedback persistente de acciones. Lectura del monitor directa; finalización VR con confirmación. Mantiene restricciones de mentoría y motores existentes. No implica comprensión universal ni validación física. 

## Entrega 4 — consolidación
Monitor avanzado seleccionado por defecto con respaldo básico mientras carga o falla; una vez listo, solo el elegido es visible. Última respuesta clínica separada de estado del micrófono. Cierre de carga 3D invalidado por generación, cronómetro preservado al volver a presentación, fin de caso detiene escucha, selector de interlocutor actualizado. Ajustes de legibilidad móvil. No se modifica la fisiología sintética ni se afirma validación clínica o hardware.

Corrección de montaje detectada en prueba DOM simulada: referencias de los nodos originales conservadas antes de trasladarlos a paneles aún desconectados del documento.
