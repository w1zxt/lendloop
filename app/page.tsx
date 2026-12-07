'use client';
import {SignInButton,UserButton} from '@clerk/nextjs';
import {Authenticated,Unauthenticated,AuthLoading,useQuery,useMutation} from 'convex/react';
import {anyApi} from 'convex/server';
import {useState,type FormEvent} from 'react';
import {categories} from '../lib/rules';
type Tool={_id:string;name:string;category:string;condition:string;description:string;mine:boolean;trusted:boolean;available:boolean};
type Loan={_id:string;tool:string;start:string;end:string;status:string;incoming:boolean;mine:boolean;activity:{kind:string;at:number}[];delivery:{status:string;delivery:string}[]};
type Board={admin:boolean;tools:Tool[];loans:Loan[]};
const initial={name:'',category:'Power tools',condition:'Good',description:''};
const day=()=>new Date().toISOString().slice(0,10);
export default function Home(){return <main><header><span className="brand">LENDLOOP</span><Authenticated><UserButton/></Authenticated></header><section className="hero"><small>THE NEIGHBORHOOD TOOL LIBRARY</small><h1>Borrow what you need.<br/>Lend what you don’t.</h1><p>Share tools, not clutter. Build a more connected neighborhood.</p><Unauthenticated><SignInButton mode="modal"><button>Sign in to lend or borrow</button></SignInButton></Unauthenticated></section><AuthLoading><p>Checking your account…</p></AuthLoading><Unauthenticated><PublicList/></Unauthenticated><Authenticated><Dashboard/></Authenticated></main>}
function PublicList(){
  const data=useQuery(anyApi.board.publicTools,{}) as {name:string;category:string}[]|undefined;
  return <section><h2>Available tools</h2><div className="grid">{data?.map((t,i)=><article key={i}><small>{t.category}</small><h3>{t.name}</h3></article>)}</div>{data?.length===0&&<p>No tools listed yet.</p>}{!data&&<p>Loading…</p>}</section>;
}
function Dashboard(){
  const board=useQuery(anyApi.board.dashboard,{}) as Board|undefined;
  const create=useMutation(anyApi.board.create),edit=useMutation(anyApi.board.edit),remove=useMutation(anyApi.board.remove),trust=useMutation(anyApi.board.trust),request=useMutation(anyApi.board.request),act=useMutation(anyApi.board.act);
  const [view,setView]=useState('Browse'),[category,setCategory]=useState('All'),[form,setForm]=useState(initial),[editing,setEditing]=useState<string|null>(null),[borrow,setBorrow]=useState<string|null>(null),[start,setStart]=useState(day),[end,setEnd]=useState(day),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function run(fn:()=>Promise<unknown>){if(busy)return;setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'Request failed')}finally{setBusy(false)}}
  function save(e:FormEvent){e.preventDefault();void run(async()=>{if(editing)await edit({...form,id:editing});else await create(form);setForm(initial);setEditing(null);setView('My listings')})}
  if(!board)return <p>Loading board…</p>;
  const views=['Browse','My listings','My requests','Incoming requests',...(board.admin?['All loans']:[])];
  const loans=board.loans.filter(l=>view==='All loans'||view==='My requests'&&l.mine||view==='Incoming requests'&&l.incoming);
  return <><nav>{views.map(v=><button className={v===view?'active':'secondary'} key={v} onClick={()=>setView(v)}>{v}</button>)}</nav>{error&&<p role="alert" className="error">{error}</p>}
  {view==='Browse'||view==='My listings'?<><div className="sectionhead"><h2>{view}</h2><label>Category <select value={category} onChange={e=>setCategory(e.target.value)}>{['All',...categories].map(c=><option key={c}>{c}</option>)}</select></label></div>
  {view==='My listings'&&<form onSubmit={save}><h3>{editing?'Edit tool':'List a tool'}</h3><div className="formgrid"><label>Name<input required maxLength={100} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Condition<select value={form.condition} onChange={e=>setForm({...form,condition:e.target.value})}>{['New','Good','Fair'].map(c=><option key={c}>{c}</option>)}</select></label><label>Description<input maxLength={1000} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label></div><button disabled={busy}>{editing?'Save changes':'Publish listing'}</button>{editing&&<button type="button" className="secondary" onClick={()=>{setEditing(null);setForm(initial)}}>Cancel</button>}</form>}
  <div className="grid">{board.tools.filter(t=>(view!=='My listings'||t.mine)&&(category==='All'||t.category===category)).map(t=><article key={t._id}><small>{t.category} · {t.condition}</small><h3>{t.name}</h3><p>{t.description}</p><p className="status">{t.available?'Available now':'On loan'}{t.trusted?' · Trusted lender':''}</p>
  {!t.mine&&<button disabled={busy} onClick={()=>{setBorrow(t._id);setStart(day());setEnd(day())}}>Request dates</button>}
  {t.mine&&<button className="secondary" onClick={()=>{setEditing(t._id);setForm({name:t.name,category:t.category,condition:t.condition,description:t.description});setView('My listings')}}>Edit</button>}
  {(t.mine||board.admin)&&<button className="secondary" disabled={busy} onClick={()=>{if(confirm('Remove this listing?'))void run(()=>remove({id:t._id}))}}>Remove</button>}
  {board.admin&&!t.trusted&&<button className="secondary" disabled={busy} onClick={()=>void run(()=>trust({id:t._id}))}>Trust lender</button>}
  {borrow===t._id&&<form onSubmit={e=>{e.preventDefault();void run(async()=>{await request({id:t._id,start,end});setBorrow(null)})}}><label>From<input type="date" min={day()} value={start} onChange={e=>setStart(e.target.value)} required/></label><label>Through<input type="date" min={start} value={end} onChange={e=>setEnd(e.target.value)} required/></label><button disabled={busy}>Send request</button><button type="button" className="secondary" onClick={()=>setBorrow(null)}>Cancel</button></form>}
  </article>)}</div></>:<><h2>{view}</h2>{loans.length===0&&<p>No requests yet.</p>}<div className="grid">{loans.map(l=><article key={l._id}><small>{l.status.toUpperCase()}</small><h3>{l.tool}</h3><p>{l.start} – {l.end}</p>{l.incoming&&l.status==='pending'&&['approved','declined'].map(a=><button key={a} disabled={busy} onClick={()=>void run(()=>act({id:l._id,action:a}))}>{a==='approved'?'Approve':'Decline'}</button>)}{l.incoming&&l.status==='approved'&&<button disabled={busy} onClick={()=>void run(()=>act({id:l._id,action:'returned'}))}>Mark returned</button>}{l.mine&&l.status==='pending'&&<button disabled={busy} onClick={()=>void run(()=>act({id:l._id,action:'withdrawn'}))}>Withdraw</button>}<div className="activity">{l.activity.map((a,i)=><small key={i}>{a.kind} · {new Date(a.at).toLocaleString()}</small>)}{l.delivery.filter(e=>e.delivery!=='sent').map((e,i)=><small key={i}>Automation {e.status}: {e.delivery}</small>)}</div></article>)}</div></>}
  </>;
}
