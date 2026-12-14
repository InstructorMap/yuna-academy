# ACSA Partners — Entrega 1
## Alcance aprobado
Identidad visual azul institucional, oro y marfil; reutilizar emblema oficial. Recursos SVG reutilizables, sin datos ficticios como reales. Moneda ARS; AC como crédito interno no transferible. Base económica aislada en YUNA/Primary, sin alterar tablas existentes ni habilitar transacciones.
## Decisiones
Modelo híbrido: Partner 20/5, Silver 25/7, Gold 30/10, Elite 35/10 (inscripción/cuotas); umbrales 0,5,15,30 en 90 días. No GDA. 20% extra al convertir, 20% máximo de canje, 12 meses, retiro mínimo ARS 20.000, retención mínima 15 días, liquidación semanal. Tasas propuestas, no activas hasta revisión de costos, cumplimiento y pagos.
## Plan de implementación
1. Confirmar ausencia de tablas nuevas y conservar el emblema existente.
2. Crear migración aditiva con reglas, afiliados y registro de movimientos, RLS, lectura propia y escritura sólo servidor; bloquear toda emisión por defecto. Probar restricciones, grants, ausencia de operaciones y parámetros. No integrar checkout en esta entrega.
3. Crear biblioteca SVG y catálogo de recursos para inspección visual. No confundir con panel funcional.
4. Confirmar commits main, migración, y ausencia de activación económica. Entrega 2: registro, atribución, comisiones vinculadas a pagos, dashboard real. Entrega 3: retiros y canjes atómicos; Entrega 4: ARM, piloto y autorización explícita de producción.
