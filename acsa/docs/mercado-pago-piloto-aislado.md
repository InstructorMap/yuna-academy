# ACSA — Preparación de prueba Mercado Pago (sin fondos reales)
## Aislamiento obligatorio
- Aplicación de Mercado Pago Checkout Pro con credenciales de prueba, vendedor/comprador de prueba según la versión de integración. Consultar: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-preferences/test-accounts
- No reutilizar credenciales productivas ni configurar el webhook productivo para eventos de prueba. Mantener releaseApproved=false y ACSA_TARIFF_LIVE_ENABLED desactivado; no emitir GDA definitiva.
- Los ensayos SQL de GitHub Actions ya validan el flujo interno, pero no reemplazan una compra con credenciales de prueba.
- Preparar un entorno de prueba separado del proyecto productivo para la conciliación integral. No crear órdenes falsas, alterar estados ni introducir IDs de prueba en YUNA producción.
## Evidencia de aceptación
1. Comprobar la cuenta vendedora de prueba y credenciales en el panel de Mercado Pago; guardar secretos solo en el entorno aislado (no en el repositorio ni chat).
2. Crear preferencia de prueba con moneda ARS y una referencia exclusiva del ensayo.
3. Usar el comprador y medio de pago de prueba indicados por Mercado Pago: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-preferences/integration-test/test-purchases
4. Registrar notificación de prueba en URL separada y validar firma x-signature y x-request-id; consultar el pago por API con las credenciales de prueba.
5. Verificar que el resultado de prueba no pueda modificar las tablas productivas, que pagos pendientes/rechazados no activen matrícula, y que el mismo evento no se duplique.
6. Contrastar pago aprobado, devolución, y una notificación repetida. Guardar evidencia sin secretos ni datos personales.
7. Revisión humana de resultados y autorización explícita antes de configurar producción.
## Pendientes
No se han configurado credenciales de prueba, cuentas de prueba ni un entorno remoto aislado; no se ha creado una preferencia o realizado una compra. El checkout productivo permanece bloqueado. Las condiciones de release se mantienen intactas.

## Herramienta independiente
La función acsa-tariff-sandbox utiliza ACSA_MP_TEST_ACCESS_TOKEN, ACSA_MP_TEST_COLLECTOR_ID, ACSA_MP_TEST_WEBHOOK_SECRET y ACSA_MP_SANDBOX_ENABLED. Mantener este último en false hasta comprobar manualmente las credenciales. El prefijo APP_USR no distingue por sí solo prueba de producción. La función exige vendedor MLA identificado por la API como test_user, distinto del comercio productivo, y secretos diferentes. Si Mercado Pago no devuelve esa marca, el ensayo queda bloqueado y debe revisarse, nunca sustituir el criterio por un token productivo.
Acciones de administrador: diagnostic (solo lectura), create_preference con confirmation "CREAR PREFERENCIA DE PRUEBA" (importe fijo ARS 1000, referencia acsa-test-, una hora, sin registro de matrícula), inspect con reference y payment_id. El webhook de prueba usa ?acsa_test_notify=1, valida firma y consulta la API de prueba; no llama a funciones productivas. No usar dinero, tarjetas o compradores reales. La creación de preferencias requiere una operación explícita en la sesión administrativa; no se ha ejecutado.

## Uso desde el panel
Cuando la interfaz esté publicada, entrar a Aranceles y beneficios como superadministrador. Comprobar entorno de prueba. Solo si el servidor confirma separación, vendedor de prueba y autorización, aparece Crear preferencia de prueba. Abrir el checkout usando comprador y medio de pago de prueba, luego consultar el ID devuelto con su referencia. Comprobar también la recepción del webhook en Mercado Pago; consultar el pago no demuestra por sí mismo recepción de notificación. Ninguna acción del panel habilita producción.
