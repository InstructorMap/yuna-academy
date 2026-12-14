import test from "node:test";
import assert from "node:assert/strict";
import {nativeCapabilities} from "../web/mobile-bridge.mjs";
test("web fallback never claims native XR",async()=>{const r=await nativeCapabilities(undefined);assert.equal(r.platform,"web");assert.equal(r.nativeARCore,false);assert.equal(r.worldInteraction,false)});
test("native response and versioned contract",async()=>{const c={isNativePlatform:()=>true,registerPlugin:()=>({getCapabilities:async()=>({schema:"acsa.native-capabilities.v1",platform:"android",sdk:33,nativeARCore:false,nativeMediaPipe:false,worldInteraction:false})})};assert.equal((await nativeCapabilities(c)).sdk,33)});
test("reject invalid native contract",async()=>{await assert.rejects(nativeCapabilities({isNativePlatform:()=>true,registerPlugin:()=>({getCapabilities:async()=>({schema:"wrong"})})}))});
