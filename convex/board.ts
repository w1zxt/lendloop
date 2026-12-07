import {v} from 'convex/values';
import {query,mutation,internal,type Ctx,type MutationCtx} from './functions';
import {categories,checkDates,overlaps,nextStatus,canManage} from '../lib/rules';

const fields={name:v.string(),category:v.string(),condition:v.string(),description:v.string()};
const today=()=>new Date().toISOString().slice(0,10);
async function actor(ctx:Ctx){
  const i=await ctx.auth.getUserIdentity();
  if(!i)throw Error('Sign in required');
  return {subject:i.subject,admin:(process.env.ADMIN_SUBJECTS||'').split(',').map(s=>s.trim()).includes(i.subject)};
}
function clean(a:{name:string;category:string;condition:string;description:string}){
  if(!a.name.trim()||a.name.length>100||!categories.some(c=>c===a.category)||!['New','Good','Fair'].includes(a.condition)||a.description.length>1000)throw Error('Invalid listing');
  return {name:a.name.trim(),category:a.category,condition:a.condition,description:a.description.trim()};
}
async function event(ctx:MutationCtx,loan:any,recipient:string,status:string){
  const id=await ctx.db.insert('events',{loan,recipient,status,attempt:0,delivery:'pending'});
  await ctx.scheduler.runAfter(0,internal.delivery.send,{id});
}
async function available(ctx:Ctx,tool:any){
  const loans=await ctx.db.query('loans').withIndex('by_tool',q=>q.eq('tool',tool)).collect();
  return !loans.some(l=>l.status==='approved'&&l.start<=today());
}
export const publicTools=query({args:{},handler:async ctx=>{
  const tools=await ctx.db.query('tools').collect();
  const result=[];
  for(const t of tools)if(!t.removed&&await available(ctx,t._id))result.push({name:t.name,category:t.category});
  return result;
}});
export const dashboard=query({args:{},handler:async ctx=>{
  const me=await actor(ctx);
  const all=await ctx.db.query('tools').collect();
  const tools=[];
  for(const t of all){
    if(t.removed)continue;
    const trusted=!!(await ctx.db.query('trusted').withIndex('by_subject',q=>q.eq('subject',t.owner)).first());
    tools.push({_id:t._id,name:t.name,category:t.category,condition:t.condition,description:t.description,mine:t.owner===me.subject,trusted,available:await available(ctx,t._id)});
  }
  const own=await ctx.db.query('loans').withIndex('by_owner',q=>q.eq('owner',me.subject)).collect();
  const borrowed=await ctx.db.query('loans').withIndex('by_borrower',q=>q.eq('borrower',me.subject)).collect();
  const rows=me.admin?await ctx.db.query('loans').collect():[...own,...borrowed];
  const loans=[];
  for(const l of rows){
    const t=await ctx.db.get(l.tool);
    const activity=await ctx.db.query('activity').withIndex('by_loan',q=>q.eq('loan',l._id)).order('desc').take(3);
    const events=await ctx.db.query('events').withIndex('by_loan',q=>q.eq('loan',l._id)).order('desc').take(3);
    loans.push({_id:l._id,tool:t?.name||'Removed tool',start:l.start,end:l.end,status:l.status,incoming:l.owner===me.subject,mine:l.borrower===me.subject,activity:activity.map(a=>({kind:a.kind,at:a.at})),delivery:events.map(e=>({status:e.status,delivery:e.delivery}))});
  }
  return {admin:me.admin,tools,loans};
}});
export const create=mutation({args:fields,handler:async(ctx,a)=>{
  const me=await actor(ctx);
  return ctx.db.insert('tools',{...clean(a),owner:me.subject,removed:false});
}});
export const edit=mutation({args:{id:v.id('tools'),...fields},handler:async(ctx,a)=>{
  const me=await actor(ctx),t=await ctx.db.get(a.id);
  if(!t||t.removed||!canManage(t.owner,me.subject,me.admin,'edit'))throw Error('Forbidden');
  await ctx.db.patch(t._id,clean(a));
}});
export const remove=mutation({args:{id:v.id('tools')},handler:async(ctx,{id})=>{
  const me=await actor(ctx),t=await ctx.db.get(id);
  if(!t||t.removed||!canManage(t.owner,me.subject,me.admin,'delete'))throw Error('Forbidden');
  const loans=await ctx.db.query('loans').withIndex('by_tool',q=>q.eq('tool',id)).collect();
  if(loans.some(l=>l.status==='approved'))throw Error('Return outstanding loans first');
  await ctx.db.patch(id,{removed:true});
  for(const l of loans.filter(l=>l.status==='pending')){await ctx.db.patch(l._id,{status:'declined'});await event(ctx,l._id,l.borrower,'declined')}
}});
export const trust=mutation({args:{id:v.id('tools')},handler:async(ctx,{id})=>{
  const me=await actor(ctx),t=await ctx.db.get(id);
  if(!me.admin||!t||t.removed)throw Error('Forbidden');
  if(!await ctx.db.query('trusted').withIndex('by_subject',q=>q.eq('subject',t.owner)).first())await ctx.db.insert('trusted',{subject:t.owner});
}});
export const request=mutation({args:{id:v.id('tools'),start:v.string(),end:v.string()},handler:async(ctx,a)=>{
  const me=await actor(ctx),t=await ctx.db.get(a.id);
  if(!t||t.removed||t.owner===me.subject)throw Error('Cannot borrow this tool');
  checkDates(a.start,a.end,today());
  const loans=await ctx.db.query('loans').withIndex('by_tool',q=>q.eq('tool',t._id)).collect();
  if(loans.some(l=>(l.status==='approved'&&overlaps(l.start,l.end,a.start,a.end))||(l.borrower===me.subject&&l.status==='pending'&&overlaps(l.start,l.end,a.start,a.end))))throw Error('Dates unavailable or request already exists');
  const id=await ctx.db.insert('loans',{tool:t._id,owner:t.owner,borrower:me.subject,start:a.start,end:a.end,status:'pending'});
  await event(ctx,id,t.owner,'pending');return id;
}});
export const act=mutation({args:{id:v.id('loans'),action:v.string()},handler:async(ctx,{id,action})=>{
  const me=await actor(ctx),l=await ctx.db.get(id);
  if(!l)throw Error('Not found');
  const status=nextStatus(l.status,action,l.owner===me.subject?'owner':l.borrower===me.subject?'borrower':'other');
  if(status==='approved'){
    const t=await ctx.db.get(l.tool);
    if(!t||t.removed||l.start<today())throw Error('Listing or date unavailable');
    const other=await ctx.db.query('loans').withIndex('by_tool',q=>q.eq('tool',l.tool)).collect();
    if(other.some(x=>x._id!==l._id&&x.status==='approved'&&overlaps(x.start,x.end,l.start,l.end)))throw Error('Dates already booked');
  }
  await ctx.db.patch(id,{status});
  await event(ctx,id,me.subject===l.owner?l.borrower:l.owner,status);
}});
