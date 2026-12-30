import paths from '../assets/profile-paths.mjs';
const events=new Set(['view','apply','whatsapp','share','draft']);
export default function handler(req,res){
 const {event,target}=req.query;
 if(req.method!=='POST'||req.headers.origin!=='https://regisa.com.ar'||!events.has(event)||typeof target!=='string'||!Object.hasOwn(paths,target))return res.status(400).end();
 // Untrusted, aggregate intent only. Use application records for actual conversions.
 console.log(JSON.stringify({channel:'regisa-profile',target,event}));
 return res.status(204).end();
}
