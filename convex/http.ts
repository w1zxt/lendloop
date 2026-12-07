import {httpRouter} from 'convex/server';
import {httpAction,internal} from './functions';
const router=httpRouter();
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
for(const [path,purpose] of [['/automation/ack','ack'],['/automation/overdue','overdue'],['/automation/reminder','reminder']]){
  router.route({path,method:'POST',handler:httpAction(async(ctx,req)=>{
    try{
      const body=await req.text();
      if(body.length>70000)return json({error:'Too large'},413);
      const e=JSON.parse(body);
      if(typeof e.ts!=='number'||typeof e.payload!=='string'||typeof e.signature!=='string')return json({error:'Invalid envelope'},400);
      if(!await ctx.runAction(internal.delivery.verify,{purpose,ts:e.ts,payload:e.payload,signature:e.signature}))return json({error:'Unauthorized'},401);
      const a=JSON.parse(e.payload);
      if(purpose==='ack'&&typeof a.event==='string')return json(await ctx.runMutation(internal.automation.acknowledge,{event:a.event}));
      if(purpose==='overdue')return json(await ctx.runQuery(internal.automation.overdue,{}));
      if(purpose==='reminder'&&typeof a.loan==='string'&&typeof a.day==='string')return json(await ctx.runMutation(internal.automation.reminder,{loan:a.loan,day:a.day}));
      return json({error:'Invalid payload'},400);
    }catch{return json({error:'Request failed'},400)}
  })});
}
export default router;
