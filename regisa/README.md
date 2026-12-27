# REGISA · Entrega 2/3
Portal institucional y operativo independiente dentro de YUNA.
- Identidad aprobada de la primera entrega.
- Catálogo real: 8 disciplinas, 13 perfiles (5 existentes con recepción documental, 8 planificados sin alta ni pagos). Ninguna evaluación paga habilitada al aplicar la migración.
- Perfil, núcleo de preguntas y disciplina separados. El algoritmo de examen exige mitad común de la disciplina y mitad específica; el núcleo histórico de salud queda intacto.
- Cuenta, expedientes, documentos, administración de revisores, catálogo, exámenes, práctica, emisión/revocación, QR, convenios y flujo de pagos reutilizan las tablas/RPC de REGISA. La cuenta no lee certificados ACSA. El nuevo verificador consulta exclusivamente REGISA. Los QR y la operación anterior se conservan.
- No se trasladaron fichas de alumnos ni se emitieron, revocaron o cobraron credenciales. No se cambió la titularidad ni las cuentas existentes. La autenticación comparte el proyecto YUNA, con almacenamiento de sesión independiente por portal.
- Alta/recuperación PKCE requiere URL de retorno autorizada y prueba completa con cuenta de prueba. Mantener noindex y no activar cobros hasta verificar PayHub, retorno, conciliación y políticas.
- Acceso de equipo: /regisa/?view=admin#cuenta.
- Entrega 3: auditoría final de navegador y roles con cuentas autorizadas, retorno Auth y pagos, aprobación académica de perfiles, condiciones de privacidad/retención, despliegue oficial.

## Entrega 3: apertura controlada
- La migración regisa_controlled_release_and_consent_version crea un control global inicial cerrado: no se aceptan nuevas solicitudes ni órdenes ni contactos institucionales de alta hasta la habilitación. El validador y el ingreso de cuentas existentes continúan disponibles.
- Antes de abrir intake: verificar constancia AAIP de la base, aviso de privacidad final (proveedores/países/plazos), canal de derechos monitorizado y correo de autenticación. Confirmar versión de consentimiento en el portal.
- Antes de abrir commercial: aprobar reglamentos, política de reintegros, metodología y banco por perfil; probar Mercado Pago con autorización. Habilitar perfiles individualmente. El control global solo se modifica por operación de base autorizada, nunca desde un cliente.
- Funciones desplegadas regisa-checkout v2 (YUNA) y payhub-regisa v2 (ASARI): retorno independiente permitido únicamente mediante enum con origen autorizado y puente firmado; legacy conserva retorno anterior. No se efectuó ningún cobro.
