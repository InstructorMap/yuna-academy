import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createEngine } from '../../../acsa/assets/sim-engine.mjs';

// DEVELOPMENT ONLY: one synthetic session on loopback, no authentication or personal data.
// No remote access, Supabase writes or Neuralab calls. Do not deploy.
export function makeSession() {
  const engine = createEngine();
  const permitted = new Set(['cabeza','torax','extremidad','monitor_on','monitor_off','reevaluar']);
  return {
    state: () => engine.snapshot(),
    tick: () => engine.step(1),
    action(action) {
      if (action === 'start' && ['ready','paused'].includes(engine.snapshot().phase)) {
        engine.start(); return {ok:true,detail:'Práctica local iniciada.'};
      }
      if (action === 'finish' && ['running','paused'].includes(engine.snapshot().phase)) {
        engine.finish(); return {ok:true,detail:'Práctica local finalizada.'};
      }
      if (permitted.has(action)) return engine.act(action);
      return {ok:false,detail:'Acción no disponible.'};
    }
  };
}
export function serve(session = makeSession(), port = 8765) {
  const publicState = () => {
    const {phase,rr,hr,spo2,bleeding,equipment,t} = session.state();
    return {phase,rr,hr,spo2,bleeding,equipment,t};
  };
  const server = createServer(async (req,res) => {
    const reply = (status, data) => {res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
    // Reject cross-origin browser writes and unexpected hosts.
    if (req.headers.origin || !['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) return reply(403,{error:'local only'});
    if (req.method === 'GET' && req.url === '/state') return reply(200,{state:publicState()});
    if (req.method !== 'POST' || req.url !== '/action' || req.headers['content-type'] !== 'application/json') return reply(404,{error:'not found'});
    try {
      let body = '';
      for await (const part of req) {body += part; if (body.length > 2048) return reply(413,{error:'too large'});}
      const {action} = JSON.parse(body);
      const outcome = session.action(action);
      return reply(200,{state:publicState(),...outcome});
    } catch {return reply(400,{error:'invalid request'});}
  });
  const timer = setInterval(()=>session.tick(),1000);
  server.on('close',()=>clearInterval(timer));
  server.listen(port,'127.0.0.1');
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve();
  console.log('ACSA dev bridge: http://127.0.0.1:8765 (synthetic case only)');
}
