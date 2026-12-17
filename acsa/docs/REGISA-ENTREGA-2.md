# REGISA — Entrega 2
## Alcance
- Catálogo de cinco perfiles, precio de evaluación y renovación configurable; todos inactivos de inicio. Valores de propuesta en ARS: 45.000/25.000; 55.000/30.000; 75.000/40.000; 90.000/45.000; 65.000/35.000.
- Banco privado de 60 ítems en borrador: núcleo común 10 y 10 por perfil. Los ítems son orientativos de seguridad, comunicación, documentación y gestión. Completar y validar contenidos clínicos y práctica con dirección académica antes de cobrar. Las claves no se versionan en este repositorio público: el seed se instaló de forma privada.
- Examen con 20 ítems, 45 min, mínimo 80%, selección aleatoria y snapshot de respuestas en servidor. Un intento por orden; pago confirmado, práctica documentada y acto de emisión por administrador. No se autoconcede certificación.
- Credencial digital institucional de 12 meses con código único, QR y vista imprimible, estado público sin nombre. Renovación con expediente nuevo; tarifa de renovación elegible dentro de 90 días previos al vencimiento o tras vencimiento.
- Formulario autenticado de convenios y gestión de contactos. No se representa convenio firmado.
- PayHub aislado: dos funciones nuevas, tabla local orders y tabla PayHub separada, MAC con namespace REGISA, autorización de usuario, orden verificada y conciliación con consulta al proveedor. Los pagos no se mezclan con ACSA/REMAEP. El archivo de migración PayHub está fuera de las migraciones de YUNA porque corresponde a otro proyecto.
## Comprobaciones
Prueba SQL transaccional con rollback: rechazo sin pago y sin rol; arancel correcto, proveedor simulado; 20 preguntas sin claves, calificación 100%; emisión propia rechazada; emisión sin práctica rechazada; práctica registrada; emisión autorizada; consulta pública sin nombre; devolución simulada suspende verificación. Sin registros de prueba persistidos.
## Antes de abrir ventas
Validar el currículo y rúbricas clínicas con dirección académica, precio y condiciones exactas (cancelaciones, reintegros, recursado), cuenta real de aspirante, carga documental, pago real de bajo importe autorizado y conciliación; validar devoluciones y recuperación de órdenes en revisión por administración. No abrir los perfiles antes de ello. La propuesta institucional no constituye aval municipal. La carpeta para Dolores debe revisarse y firmarse por los responsables antes de presentación.
