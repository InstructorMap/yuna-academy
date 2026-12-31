import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSession } from './server.mjs';
test('single original engine; gated actions, monitor and clinical time', () => {
  const s = makeSession();
  assert.equal(s.state().phase, 'ready');
  assert.equal(s.action('monitor_on').ok, false);
  assert.equal(s.action('invalid').ok, false);
  assert.equal(s.action('start').ok, true);
  assert.equal(s.action('monitor_on').ok, true);
  assert.equal(s.state().equipment.monitor, true);
  s.tick();
  assert.equal(s.state().t, 1);
  assert.equal(s.action('finish').ok, true);
  s.tick();
  assert.equal(s.state().t, 1);
});
