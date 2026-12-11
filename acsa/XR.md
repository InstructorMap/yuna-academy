# ACSA XR — entrega 1

- Scene: mentores.html, cinematic responsive 2.5D, existing PNG/GIF assets, shared dialogue and separate diagnostics.
- XR core: acsa/assets/xr-core.js, local feature detection WebGL and WebXR immersive-ar/vr, no device permissions requested, no XR session started. Local geometry scene uses native WebGL, orbit input, lifecycle mount/dispose. No packages or paid APIs.
- Register future scenes via ACSAXR.registerScene(id,{mount(context),dispose()}); use the same clinical event/state engine across desktop, AR and VR adapters in future. Current geometry is not a medical model, not a clinical scenario and not XR immersion.
- Current mentor demo is scripted; no AI, clinical grading, persistent profile, lip sync or skeletal 3D avatars. Original assets kept. No user data transmitted.
- Future: validated clinical state engine independent of renderer; signed-off content and real device testing before claiming AR/VR compatibility.
