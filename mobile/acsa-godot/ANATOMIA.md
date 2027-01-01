# Atlas de referencia para adultos · Dev19

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

[Base y condiciones de uso](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Datos](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)

ACSA seleccionó elementos OBJ 4.0 IS-A y consultó las tablas IS-A y PART-OF. Se redujeron las mallas, se cambiaron ejes y unidades, se recortó una banda de piel del muslo izquierdo y se agruparon y colorearon las superficies. Se añadieron animaciones didácticas. Los autores de la base no avalan esta adaptación.

El atlas se consulta desde Explorar → Anatomía → Capas 3D. Tocá una malla para identificar el grupo y activar Aislar. Región recorre cuerpo, cabeza, tórax, abdomen, muslos y piernas. Girar rota 45 grados por toque. Tejidos muestra fascia, tendones seleccionados y piel parcial. Retirar piel alterna el recorte. Volver, Pausa y las cámaras del caso salen de las capas. La simulación sigue avanzando durante la consulta. El examen bloquea la consulta.

Es una referencia adulta independiente del cuerpo de Daniel. No es una segmentación del paciente ni un atlas completo. Los colores distinguen arterias y venas, sin codificar oxigenación. El árbol bronquial y el diafragma siguen la fase respiratoria. La contracción cardíaca sigue la frecuencia simulada. No se calcula flujo ni intercambio gaseoso. No hay parénquima pulmonar reconstruido, grasa segmentada ni espesor tisular medible. La navegación no acredita valoración ni destreza clínica.

## Construcción antes de importar en Godot

Con Python 3.12, NumPy y fast-simplification 0.1.12, ejecutar desde el directorio del proyecto:

```sh
python build_atlas.py
godot --headless --script tests/dev19.gd
```

La generación necesita curl y conexión al archivo público en la primera ejecución. BP_CACHE acepta una carpeta externa con los tres originales. Se comprueban las huellas SHA-256 antes de leerlos. La compilación usa anatomy.bin y la consulta funciona sin conexión. Si cambia el original, revisar datos, atribución y pruebas antes de cambiar las huellas. Una instalación sin el binario avisa que faltan datos. El archivo generado no debe subirse al repositorio.
