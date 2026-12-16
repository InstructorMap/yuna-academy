import {test} from 'node:test';
import assert from 'node:assert/strict';
import {creditAmount,levelFor,nextThreshold,referralUrl,safeCheckout,formatARS,formatAC,toCents} from '../assets/rewards-logic.mjs';
test("coins honor server cap",()=>{assert.equal(creditAmount(7500000,1500000,12000),1200000);assert.equal(creditAmount(7500000,1500000,50000),1500000);assert.equal(creditAmount(7500000,0,1000),0);assert.equal(creditAmount(100,100,100),99)});
test("no invalid amount",()=>{for(const n of [-1,NaN,Infinity])assert.equal(toCents(n),0)});
test("verified referral levels",()=>{for(const [n,key,next] of [[0,"member",1],[1,"bronze",3],[3,"silver",5],[5,"gold",10],[10,"platinum",null]]){assert.equal(levelFor(n),key);assert.equal(nextThreshold(n),next)}});
test("same-route share link",()=>{const code="12345678-1234-1234-abcd-123456789abc";const u=new URL(referralUrl("https://acsaedu.com.ar/rewards.html?session=secret",code));assert.equal(u.origin,"https://acsaedu.com.ar");assert.equal(u.searchParams.get("ref"),code);assert.equal(u.searchParams.get("course"),"paramedico");assert.equal(u.searchParams.has("session"),false);assert.throws(()=>referralUrl(u.href,"bad"));});
test("checkout exact Mercado Pago allowlist",()=>{assert.equal(safeCheckout("https://www.mercadopago.com.ar/checkout/v1/redirect"),"https://www.mercadopago.com.ar/checkout/v1/redirect");for(const u of ["https://mercadopago.com.ar.evil.org/","http://mercadopago.com.ar/","https://foo@mercadopago.com.ar/"])assert.throws(()=>safeCheckout(u));});
test("balances in integer centavos",()=>{assert.equal(toCents(15000),1500000);assert.match(formatARS(6000000),/60\.000/);assert.equal(formatAC(1500000),"15.000")});
