import {createClient} from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
export const db=createClient("https://mlqnagmbbtmcounefmvz.supabase.co","sb_publishable_1PZCiOgKGRJfOPAxBRrWWA_5gWzRhWq",{auth:{storageKey:"acsa-student-auth-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
export async function verifiedUser(){const {data,error}=await db.auth.getUser();if(error||!data.user||data.user.is_anonymous||!data.user.email_confirmed_at)return null;return data.user}
export const portalURL=new URL("./alumno.html",new URL("../",import.meta.url)).href;
