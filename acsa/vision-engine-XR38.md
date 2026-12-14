# XR 38 — Vision Engine
## Integration
MediaPipe Tasks Vision 0.10.21 (Apache-2.0 project), official Hand Landmarker model float16 revision 1. Loaded lazily from jsDelivr and Google model storage; no frames are uploaded by this implementation. Before bundling mobile or self-hosting, retain and audit package, model and transitive license/NOTICE files.
- Simulator > Opciones > Experiencia espacial > Diagnóstico de manos: normal camera, explicit permission, rear-facing preference. Stop tracks and close model on exit, page hide, or entry to XR.
- Optional checkbox before entering AR requests WebXR camera-access. Within Atención clínica > Visión por cámara, opt in again. If native hands are present, keep their 3D gloves. Otherwise attempt synchronized raw-camera readback on WebGL2 and show 2D preview. Unsupported browsers remain on touch interaction; no competing getUserMedia stream inside AR.
- CPU inference throttled (about 4.5–7 fps maximum); frame readback and inference may be expensive. The initial implementation does not use a worker.
## Shared mobile contract
`acsa.hand-observation.v1`: timestamp, image width/height, source, image-normalized landmarks (21 per hand), handedness and approximate image-space pinch. metricDepth=false. The future Android adapter should return this contract for camera recognition and a separate world-space pose contract using calibrated camera intrinsics, camera-to-world pose and measured/estimated depth with quality flags. Never use 2D landmarks alone for physical contact, hand-object collision or clinical actions. Preserve the existing 25-joint WebXR path separately.
## References
https://github.com/google-ai-edge/mediapipe
https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js
https://immersive-web.github.io/raw-camera-access/
## Pending
Actual model download, inference and camera permissions on Android, raw camera compatibility/texture orientation, performance, 3D glove reconstruction from 2D (calibration and depth), spatial anchoring, MindAR marker mode and APK build. No claim of native Android implementation or calibrated world-space interaction.
