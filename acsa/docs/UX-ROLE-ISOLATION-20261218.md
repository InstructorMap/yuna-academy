# ACSA · UX y separación de perfiles (18/12/2026)

## Causa
Una ruta de compra elegía la vista por el rol de la sesión, por lo que una cuenta de administración que navegaba como interesado veía sus controles internos mezclados con el arancel y obligaciones. El mismo patrón existía en GDA, Rewards, presentismo, REGISA y Partners.

## Matriz
| Ruta | Experiencia | Datos |
| --- | --- | --- |
| / | Conocer ACSA; Mi campus como acceso visible | Catálogo publicado |
| /aranceles.html?course=... | Elegir forma de pago y consultar condiciones | Arancel aprobado, curso publicado, inscripción propia; ninguna RPC administrativa |
| /mis-pagos.html | Próximo concepto pagable y detalles desplegables | Contratos, cuotas, beneficios y referidos propios |
| /alumno.html | Cuenta e inscripción; campus académico si tiene matrícula | Matrículas propias; materiales solo de cursos activos |
| /admin-aranceles.html | Precios, cobranzas, comisiones, sandbox | Superadministración verificada |
| /admin-gda.html | Expedientes, firmas, emisión | Superadministración verificada |
| /admin-rewards.html | Presupuesto, metas y tesorería | Superadministración verificada |
| /admin-presentismo.html | Jornadas, QR y expediente | Curso asignado al personal |
| /regisa/?view=admin#cuenta y /partners/?view=admin | Vista institucional explícita | Rol comprobado; no carga de bandejas administrativas desde vista personal |

Rutas administrativas individuales enlazadas desde Gestión comercial / Administración académica, no desde el inicio público ni el menú de alumno. GDA y Rewards personales dejan de consultar datos internos. Presentismo conserva la restricción del servidor de no permitir autoasistencia del personal para el mismo curso; la vista del alumno no solicita el espacio de gestión de ese curso. REGISA y Partners conservan sus módulos compartidos, pero la operación institucional requiere seleccionar la vista explícita y contar con el permiso. Una cuenta de administración sin perfil Partner no se convierte automáticamente en afiliada.

## Límites y pruebas
No se alteran precios, contratos, porcentajes, lógica de cobro, webhook, credenciales, RLS ni reglas académicas. El importe y las cuotas se conservan desde la cotización del servidor; el total mensual se comunica antes de aceptar el plan, no como foco comercial. Historial de pagos y próximas cuotas permanecen disponibles en su ruta. El widget IRIS pasa a una posición no superpuesta al formulario de pago.
Se ejecutaron pruebas de regresión de cotización, aislamiento por rol usando el DOM derivado de HTML con DB doble, cobros, webhooks, GDA, Rewards, navegación, SEO y preparación Android. No se crea ninguna compra real para probar. La APK previamente instalada contiene un frontend empaquetado y necesita una nueva compilación para adoptar estos cambios; se actualizó la política de staging para las rutas públicas anidadas. Pendiente validación autenticada real en dispositivo y compra real controlada por el titular.
