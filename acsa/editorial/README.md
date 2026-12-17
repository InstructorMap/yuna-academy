# ACSA Editorial · Entrega 1 / Piloto 0.2.0

Este paquete es independiente de YUNA y no altera el campus, los cursos, pagos, Android ni simulador ACSA.
**Estado: piloto de revisión académica, no publicación clínica o comercial.**

## Instalación
- Repositorio ACSA: InstructorMap/yuna-academy, rama `main`.
- Carpeta aislada: `acsa/editorial/`.
- Conservar exactamente las rutas `assets/` y `materiales/`.
- En local, descomprimir el kit y abrir `index.html`; no requiere servidor ni librerías externas.
- El desafío y sus devoluciones funcionan localmente, sin cuentas. El audio piloto se sintetizó previamente con Kokoro 82M en español latino (Apollo: Alex; Sophia: Dora), y se reproduce como MP3 sin depender de las voces del dispositivo.

## Carga gráfica
- 20 WEBP individuales, más logotipo institucional, referencia original de tutores, concepto visual e inventario.
- Los activos anatómicos y de dispositivos son ilustraciones generativas conceptuales, no atlas anatómico validado ni guías de uso técnico.
- No introducir las imágenes de prueba en algoritmos de atención o guías de maniobras sin revisión académica.

## Lanzamiento financiero (NO-GO en este piloto)
- Precios ARS: desafío gratis, Mini 1000, Pocket 2000, Manual 3000, Premium 5000.
- Usar solamente ASARI PayHub; no copiar tokens, endpoints de registros, ni crear checkout alternativo.
- Las rutas, estados y SKU definitivos deben mapearse en servidor. Cotizar desde la base de datos y no confiar en precios del cliente.
- Confirmar orden y pago mediante proveedor/webhook, idempotencia y conciliación; recién entonces acreditar acceso privado.
- Los upgrades deben descontar importes efectivamente pagados y no generar saldos negativos. Reembolsos deben revertir derechos y créditos según política.
- 1 AC = 1 ARS de crédito académico: el crédito promocional editorial requiere regla aprobada y conciliación; evitar emitir a cuenta de pagos sin confirmar.
- No tocar las funciones ni políticas de otros productos hasta completar las pruebas.
- Validar las reglas actuales de Coins con PayHub y no acumular descuentos incompatibles.

## Validación pendiente
- Revisión clínica, didáctica y de accesibilidad por dirección académica.
- Confirmar calidad y disponibilidad de voces de Apollo y Sophia en Android. Generar máster de audiolibro y validar pronunciación.
- Vincular catálogo a cuenta/roles, almacenamiento privado de contenidos pagos y entrega de acceso después de confirmación.
- Prueba de checkout autorizada, no usar dinero real ni activar operaciones en esta versión.
- No indexar ni anunciar como producto terminado hasta revisión; el piloto no promete certificación.
