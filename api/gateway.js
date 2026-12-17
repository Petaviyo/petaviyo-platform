import {getApplication,sweepExpiredFeedCarePayments} from '../apps/api/dist/vercel-app.js';

// Endpoint yang dibuka untuk frontend Vercel. Selain ini -> 404.
const ALLOWED=/^(catalog\/(items|categories|subcategories)(\/|$)|admin\/(auth|users)(\/|$)|feedcare\/(auth|orders|payments)(\/|$)|feedcare\/distributions(\/|$)|cart(\/|$)|marketplace(\/|$)|health$)/;
// Unggah file ke filesystem tidak permanen di Vercel (termasuk foto bukti penyaluran). Bukti bayar memakai PATCH .../proof (data URL).
const blocked=(route,method)=>route==='catalog/items/upload-image'
 ||(method==='POST'&&/^feedcare\/distributions\/[^/]+\/submissions\/?$/.test(route))
 ||(method==='POST'&&/^feedcare\/payments\/order\/[^/]+\/proof\/?$/.test(route))
 ||(method==='POST'&&/^marketplace\/orders\/[^/]+\/payment\/proof\/?$/.test(route));
const needsSweep=route=>route==='catalog/items/feedcare'||/^feedcare\/(orders|payments)(\/|$)/.test(route);

export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const url=new URL(req.url,'https://petaviyo.local');const route=url.searchParams.get('path')||url.pathname.replace(/^\/api\//,'');
 if(route==='status')return res.status(200).json({service:'petaviyo-api',databaseConfigured:!!process.env.DATABASE_URL,sourceCommit:(process.env.VERCEL_GIT_COMMIT_SHA||'local').slice(0,7),feedcareEnabled:true,marketplaceCheckoutEnabled:true});
 if(blocked(route,req.method)||!ALLOWED.test(route))return res.status(404).json({message:'Endpoint tidak tersedia.'});
 if(!process.env.DATABASE_URL)return res.status(503).json({message:'Database belum dikonfigurasi.'});
 url.searchParams.delete('path');req.url='/'+route+(url.searchParams.size?'?'+url.searchParams.toString():'');
 try{
  const app=await getApplication();
  if(route==='health')return res.status(200).json({status:'ok',database:'connected'});
  if(needsSweep(route))await sweepExpiredFeedCarePayments().catch(error=>console.error('FEEDCARE_SWEEP_FAILED',error?.code||error?.name));
  return app.getHttpAdapter().getInstance()(req,res);
 }catch(error){console.error('API_INIT_FAILED',error?.code||error?.name);return res.status(503).json({message:'Layanan belum dapat terhubung ke database. Coba lagi sebentar.'});}
}
