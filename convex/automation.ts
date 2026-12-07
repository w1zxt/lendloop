import {v} from 'convex/values';
import {internalQuery,internalMutation,internal} from './functions';
export const getEvent=internalQuery({args:{id:v.id('events')},handler:(ctx,{id})=>ctx.db.get(id)});
export const retry=internalMutation({args:{id:v.id('events')},handler:async(ctx,{id})=>{
  const e=await ctx.db.get(id);if(!e||e.delivery!=='pending')return;
  const attempt=e.attempt+1;
  await ctx.db.patch(id,{attempt,delivery:attempt>=5?'failed':'pending'});
  if(attempt<5)await ctx.scheduler.runAfter(Math.min(600000,15000*2**attempt),internal.delivery.send,{id});
}});
export const acknowledge=internalMutation({args:{event:v.string()},handler:async(ctx,{event})=>{
  const id=ctx.db.normalizeId('events',event);if(!id)throw Error('Invalid event');
  const e=await ctx.db.get(id);if(!e)throw Error('Missing event');
  const key='event:'+event;
  if(!await ctx.db.query('activity').withIndex('by_key',q=>q.eq('key',key)).first())await ctx.db.insert('activity',{loan:e.loan,key,kind:'Mock notification: '+e.status,at:Date.now()});
  await ctx.db.patch(id,{delivery:'sent'});
  return {ok:true};
}});
export const overdue=internalQuery({args:{},handler:async ctx=>{
  const day=new Date().toISOString().slice(0,10);
  const loans=await ctx.db.query('loans').withIndex('by_status_end',q=>q.eq('status','approved').lt('end',day)).collect();
  const result=[];
  for(const l of loans){
    const key='reminder:'+l._id+':'+day;
    if(!await ctx.db.query('activity').withIndex('by_key',q=>q.eq('key',key)).first())result.push({loan:l._id,recipient:l.borrower,day});
  }
  return {items:result};
}});
export const reminder=internalMutation({args:{loan:v.string(),day:v.string()},handler:async(ctx,a)=>{
  const id=ctx.db.normalizeId('loans',a.loan);
  if(!id)throw Error('Invalid loan');
  const today=new Date().toISOString().slice(0,10),l=await ctx.db.get(id);
  const key='reminder:'+id+':'+a.day;
  if(await ctx.db.query('activity').withIndex('by_key',q=>q.eq('key',key)).first())return {ok:true,duplicate:true};
  if(a.day!==today||!l||l.status!=='approved'||l.end>=today)return {ok:true,skipped:true};
  await ctx.db.insert('activity',{loan:id,key,kind:'Mock overdue reminder',at:Date.now()});return {ok:true};
}});
