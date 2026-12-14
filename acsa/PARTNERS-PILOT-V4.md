# ACSA Partners · Piloto controlado
Fecha: 2026-12-14
## Cohorte
Máximo 30 afiliados aprobados simultáneamente, sin cuota de ingreso ni obligación de compra. Alta voluntaria, aprobación de administrador, posibilidad de suspensión y sustitución. La invitación pública queda retenida hasta que el panel se publique y se valide la experiencia completa.
## Indicadores ARM
Fuente: acsa-partners-arm-snapshot-v4.sql en YUNA. Destino: asari_arm.external_metric_snapshots del proyecto central, clave acsa, source_ref yuna:acsa:partners-snapshot:AAAA-MM-DD. Solo agregados, sin PII. Primera observación real insertada: 14 indicadores. Automatización MIDAS existente ampliada.
- MIDAS: obligaciones y reservas en centavos ARS; distinguir créditos internos y saldo bancario.
- ORION: solicitudes y ventas conciliadas, no visitas ni conversiones por clic hasta que exista medición.
- ARGOS: autorreferidos, saldos negativos, comisiones en revisión y bloqueo económico.
- RÉGULUS: estado y autorización de salida.
- ATLAS: segmentación profesional a partir de fuentes públicas autorizadas.
- HERMES: borradores institucionales; no enviar antes de aprobación.
- IRIS: soporte comercial conforme a términos vigentes; no afirmar que hay retiros, pagos o canjes activos. Integración conversacional aún pendiente.
## Borrador de convocatoria (no publicado)
ACSA Partners Fundadores. Participá gratuitamente en el piloto de nuestra red de recomendación académica. 30 plazas sujetas a aprobación. Sin inversión inicial, ingresos garantizados ni obligación de compra. Las condiciones económicas definitivas serán informadas antes de habilitar operaciones.
## Verificación
SQL transaccional con rollback: matrícula y pago completo simulado, importe incorrecto rechazado, repetición del pago sin duplicado, exclusión GDA, devolución elimina candidato y venta, no se generan movimientos monetarios. Prueba de 31 solicitudes, 30 aprobaciones, bloqueo de la 31ª y sustitución tras suspensión. Sin registros ficticios persistentes.
## No-go
- Publicación de /partners/ e identidad visual: pendiente por límite Vercel; verificar HTTP y funcionamiento móvil real, autenticación, QR y atribución.
- Checkout de aranceles: releaseApproved=false; validar webhook, conciliación, pruebas de proveedor.
- Finanzas: operations_enabled=false con restricción en DB. Completar emisión, liberación y reversión de comisiones, liquidación bancaria, canje contra contrato y expiración efectiva de créditos. Auditar concurrencia, contracargos y casos con saldo ya retirado.
- Verificación de costos y condiciones fiscales/comerciales, términos definitivos, consentimiento y autorización de lanzamiento.
- Medición de visitas, atribución temporal de servidor, ascenso de nivel e integración conversacional de IRIS: pendientes.
No retirar bloqueos por el solo hecho de que el dominio responda.
