'use node';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {v} from 'convex/values';
import {internalAction,internal} from './functions';
const sign=(secret:string,purpose:string,ts:number,payload:string)=>createHmac('sha256',secret).update(purpose+'.'+ts+'.'+payload).digest('hex');
export const verify=internalAction({args:{purpose:v.string(),ts:v.number(),payload:v.string(),signature:v.string()},handler:async(_,a)=>{
  const secret=process.env.INBOUND_HMAC_SECRET;
  if(!secret||secret.length<32||Math.abs(Date.now()-a.ts)>300000||!Number.isSafeInteger(a.ts)||a.payload.length>65536||!/^([a-f0-9]{64})$/.test(a.signature))return false;
  return timingSafeEqual(Buffer.from(a.signature,'hex'),Buffer.from(sign(secret,a.purpose,a.ts,a.payload),'hex'));
}});
export const send=internalAction({args:{id:v.id('events')},handler:async(ctx,{id})=>{
  const e=await ctx.runQuery(internal.automation.getEvent,{id});
  if(!e||e.delivery!=='pending')return;
  try{
    const secret=process.env.OUTBOUND_HMAC_SECRET,url=process.env.N8N_WEBHOOK_URL;
    if(!secret||secret.length<32||!url||!url.startsWith('https://'))throw Error('Missing secure webhook configuration');
    const ts=Date.now(),payload=JSON.stringify({event:id,loan:e.loan,recipient:e.recipient,status:e.status});
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ts,payload,signature:sign(secret,'notification',ts,payload)}),redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('Webhook failed');
    const current=await ctx.runQuery(internal.automation.getEvent,{id});
    if(current?.delivery!=='sent')throw Error('No signed acknowledgment');
  }catch{
    await ctx.runMutation(internal.automation.retry,{id});
  }
}});
