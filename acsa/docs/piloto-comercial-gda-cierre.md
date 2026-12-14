# ACSA · Piloto comercial y GDA — protocolo de cierre
## Estado de liberación
El checkout nuevo y la emisión GDA permanecen bloqueados. Los ensayos de CI utilizan PostgreSQL desechable y respuestas locales; no constituyen conciliación con Mercado Pago ni una emisión real.
## Orden de validación
1. Revisar GitHub Actions: ACSA regression y ACSA GDA isolated database regression. No avanzar con pruebas fallidas.
2. Publicar el commit consolidado de ACSA/YUNA cuando Vercel disponga de cuota y comprobar que el dominio oficial sirve la revisión correcta. Verificar login, aranceles y legajo en móvil.
3. Desde superadministración, comprobar el diagnóstico del nuevo checkout: titularidad del comercio, API y secreto de webhook. No exponer credenciales. No habilitar cobros por el mero hecho de que el diagnóstico responda.
4. Validar con credenciales y entorno de prueba del proveedor la preferencia, pago, notificación firmada, deduplicación, acreditación y devolución. No introducir pagos sintéticos en producción ni cambiar manualmente estados pagados.
5. Definir y aprobar el criterio académico por módulo y la unidad horaria; configurar firmas autorizadas y revisar el PDF con fotografía y resultados reales. Los documentos de muestra no acreditan egreso.
6. Verificar en un entorno aislado el expediente final, reserva de código, coincidencia de huellas de los cuatro PDF, carga interrumpida, reintento, QR y suspensión económica. Una huella diferente requiere revisión; no sobrescribir archivos existentes.
7. Realizar un piloto humano autorizado, antes de habilitar al público. Confirmar descarga desde el legajo, privacidad, legibilidad del QR y experiencia en móvil.
## Evidencia requerida antes de liberar
- CI superada y revisión de seguridad.
- Pago verificado por proveedor, sin duplicados ni datos inventados.
- Firma institucional autorizada y criterios académicos aprobados.
- PDF inspeccionado visualmente; QR leído desde otro dispositivo.
- Recuperación de una carga interrumpida y suspensión por devolución verificadas.
- Exportación PNG definitiva pendiente; no mostrarla como habilitada hasta implementarla.
La liberación requiere revisión expresa del responsable. No cambiar el control de habilitación por automatización ni por un resultado parcial.
