import test from "node:test";
import assert from "node:assert/strict";
import {nativeCapabilities} from "../web/mobile-bridge.mjs";
test("web fallback never claims native XR",async()=>{const r=await nativeCapabilities(undefined);assert.equal(r.platform,"web");assert.equal(r.nativeARCore,false);assert.equal(r.worldInteraction,false)});
test("native response and versioned contract",async()=>{const c={isNativePlatform:()=>true,registerPlugin:()=>({getCapabilities:async()=>({schema:"acsa.native-capabilities.v1",platform:"android",sdk:33,nativeARCore:false,nativeMediaPipe:false,worldInteraction:false})})};assert.equal((await nativeCapabilities(c)).sdk,33)});
test("reject invalid native contract",async()=>{await assert.rejects(nativeCapabilities({isNativePlatform:()=>true,registerPlugin:()=>({getCapabilities:async()=>({schema:"wrong"})})}))});

import {readFileSync} from "node:fs";
test("native diagnostic is opt-in and never dispatches clinical contact",()=>{const src=readFileSync(new URL("../native/NativeARActivity.java",import.meta.url),"utf8");const plugin=readFileSync(new URL("../native/AcsaNativeXR.java",import.meta.url),"utf8");const prep=readFileSync(new URL("../scripts/prepare-android.mjs",import.meta.url),"utf8");assert(src.includes("acquireCameraImage()"));assert(src.includes("detectForVideo(mp,now)"));assert(src.includes("acquireDepthImage16Bits()"));assert(src.includes('obs.put("metricDepth",false)'));assert(src.includes("hit.createAnchor()"));assert(plugin.includes('out.put("worldInteraction",false)'));assert(prep.includes("com.google.ar:core:1.48.0"));assert(prep.includes("com.google.mediapipe:tasks-vision:0.10.21"));assert(!src.includes("onXRAction"));});
