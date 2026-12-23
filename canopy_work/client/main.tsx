import React,{useState,useEffect,useRef,createContext,useContext,FormEvent} from 'react'
import {createRoot} from 'react-dom/client'
import {QueryClient,QueryClientProvider,useQuery,useInfiniteQuery} from '@tanstack/react-query'
import {ArrowRight,ArrowUpRight,Leaf,MapPin,ScanLine,ClipboardList,Check,CheckCircle2,Plus,Menu,X,ChevronRight,ChevronDown,UserRound,LogOut,Award,Sprout,Search,TriangleAlert,Eye,EyeOff,ShieldCheck,LoaderCircle,Truck,Globe2,RotateCcw,Users,CalendarDays,HeartHandshake} from 'lucide-react'
import {Earth,Goal} from './Earth'
import {api,clearAuth,refresh,remember} from './api'
import '@fontsource-variable/geist'
import './style.css'
import {extraNav,extraScreens} from './extras'

type User={name:string;id:string;email:string;role:'User'|'Admin';profileData:{defaultArea:string;reducedMotion:boolean}}
type ReportRow={_id:string;area:string;landmark:string;description:string;wasteType:string;status:string;date:string;startedAt?:string;verification?:{at:string;points:number;note?:string}}
type Context={user:User|null;setUser:(u:User|null)=>void;goal?:Goal;notify:(msg:string)=>void;logout:()=>void;reload:()=>void}
const Ctx=createContext<Context>(null!)
const useApp=()=>useContext(Ctx)
const categories=['Organic','Paper','Plastic','Glass','Metal','E-Waste','Hazardous','Other']
const labels:Record<string,string>={Reported:'Reported',InProgress:'In progress',Collected:'Collected'}
const date=(value:string)=>new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const cache=new QueryClient({defaultOptions:{queries:{retry:1,staleTime:8000,refetchOnWindowFocus:true,refetchInterval:30000}}})
function go(path:string,replace=false){
 if(replace)history.replaceState({},'',path);else history.pushState({},'',path)
 window.dispatchEvent(new Event('popstate'))
}
function Link({to,children,className='',...props}:React.PropsWithChildren<{to:string;className?:string;[k:string]:any}>){
 return <a href={to} className={className} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();go(to)}}} {...props}>{children}</a>
}
function Brand(){return <Link to="/" className="brand"><img src="/mark.svg" alt=""/>Canopy<span>Loop</span></Link>}
function Header({path}:{path:string}){
 const {user,logout}=useApp(),[menu,setMenu]=useState(false)
 const admin=user?.role==='Admin'
 const nav=user?(admin?[[ 'Waste guide','/identify'],['Community','/community']]:[['Dashboard','/dashboard'],['My reports','/reports'],['Waste guide','/identify'],['Community','/community']]):[['Home','/'],['How it works','/#how'],['Waste guide','/identify'],['Community','/community']]
 useEffect(()=>setMenu(false),[path])
 return <header onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}><div className="wrap topbar"><Brand/>
  <nav className={menu?'open':''} onClick={()=>setMenu(false)}>{[...nav,...extraNav].map(([text,url])=><Link key={url} to={url} className={path===url?'active':''}>{text}</Link>)}
   {user?<><Link to="/profile" className="mobile">My profile</Link><button className="text mobile" onClick={logout}>Sign out</button></>:<Link to="/login" className="mobile">Sign in</Link>}
  </nav>
  <div className="row account">{user?<><Link to="/profile" className="avatar" aria-label="Profile">{user.name.slice(0,1).toUpperCase()}</Link><button className="icon desktop" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={19}/></button></>:<><Link className="sign desktop" to="/login">Sign in</Link><Link className="btn small" to="/register">Get started <ArrowUpRight size={17}/></Link></>}
  <button className="icon mobile" aria-expanded={menu} aria-label="Navigation" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
 </div></header>
}
function ActionButtons(){
 const {user}=useApp()
 return <div className="actions"><Link to={user?.role==='Admin'?'/admin/reports':'/reports/new'} className="btn"><Plus size={20}/>{user?.role==='Admin'?'Open queue':'Report waste'}</Link><Link to="/identify" className="btn ghost"><ScanLine size={20}/>Identify waste</Link></div>
}
const steps=[
 {icon:MapPin,title:'Report a spot',info:'Share the area, a nearby landmark and the kind of waste you found.'},
 {icon:Truck,title:'Track the cleanup',info:'Follow your report as the collection team starts work and confirms pickup.'},
 {icon:Sprout,title:'Grow your impact',info:'Earn 10 points for each verified collection and help our shared Earth turn green.'}
]
function Landing(){
 const {goal,reload}=useApp()
 return <><section className="hero"><div className="wrap heroBody">
 <div className="intro"><div className="eyebrow"><Leaf size={16}/> Community-led cleanups</div>
 <h1>Cleaner places.<br/><em>Greener planet.</em></h1>
 <p>Report waste, track local cleanups, and watch our shared Earth turn greener with every collection.</p>
 <ActionButtons/></div>
 <Earth goal={goal} retry={reload}/>
 </div></section>
 <section id="how" className="wrap how"><h2>How it works</h2>
 <div className="steps">{steps.map(({icon:I,title,info},i)=><article key={title}><div className="stepIcon"><I size={27}/></div><div><h3>{title}</h3><p>{info}</p></div></article>)}</div>
 {goal?.demo&&<div className="demoHint"><Globe2 size={18}/> Local demo with sample reports. <Link className="text" to="/login">Try a demo account <ArrowRight size={15}/></Link></div>}</section></>
}
function Title({head,sub,children}:{head:string;sub?:string;children?:React.ReactNode}){return <div className="pageTitle"><div><h1>{head}</h1>{sub&&<p>{sub}</p>}</div>{children}</div>}
function ErrorBox({error}:{error?:string}){return error?<div className="error" role="alert">{error}</div>:null}
function Busy(){return <div className="skeleton" aria-label="Loading" role="status"/>}
function Retry({run}:{run:()=>void}){return <div className="empty">Data unavailable. <button className="text" onClick={run}><RotateCcw size={16}/>Retry</button></div>}
function useAction(){
 const [pending,set]=useState(false),[error,fail]=useState('')
 async function run(fn:()=>Promise<void>){if(pending)return;set(true);fail('');try{await fn()}catch(e){fail((e as Error).message)}finally{set(false)}}
 return {pending,error,run}
}
function Submit({pending,children}:{pending:boolean;children:React.ReactNode}){return <button disabled={pending} className="btn" type="submit">{pending?<><LoaderCircle className="spin" size={18}/>Please wait…</>:<>{children}<ArrowRight size={18}/></>}</button>}
function Auth({register}:{register:boolean}){
 const {setUser,notify,goal}=useApp(),[show,toggle]=useState(false)
 const {pending,error,run}=useAction()
 const next=new URLSearchParams(location.search).get('next')||''
 const suffix=next?'?next='+encodeURIComponent(next):''
 function login(email:string,password:string,name?:string){
  run(async()=>{
   if(name!==undefined)await api('/auth/register','POST',{name,email,password})
   const u=remember(await api('/auth/login','POST',{email,password}))
   setUser(u);notify(register?'Account created.':'Signed in.')
   go(u.role==='Admin'?'/admin/reports':/^\/(reports|profile|rewards|dashboard)(\/new)?(\?|$)/.test(next)?next:'/dashboard',true)
  })
 }
 return <section className="authScenery"><div className="panel auth">
  <h1>{register?'Join CanopyLoop':'Welcome back'}</h1><p>{next.startsWith('/reports/new')?'Sign in or create an account to report waste.':register?'Start tracking cleanups in your community.':'Sign in to manage your cleanups.'}</p>
  <form className="stack" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);login(String(data.get('email')),String(data.get('password')),register?String(data.get('name')):undefined)}}>
   {register&&<label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={80}/></label>}
   <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com"/></label>
   <label>Password<div className="password"><input type={show?'text':'password'} name="password" autoComplete={register?'new-password':'current-password'} required minLength={8} placeholder="At least 8 characters"/><button type="button" className="icon" aria-label={show?'Hide password':'Show password'} onClick={()=>toggle(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
   <ErrorBox error={error}/><Submit pending={pending}>{register?'Create account':'Sign in'}</Submit>
  </form>
  <div className="switch">{register?'Already a member? ':'New to CanopyLoop? '}<Link className="text" to={(register?'/login':'/register')+suffix}>{register?'Sign in':'Create account'}</Link></div>
  {goal?.demo&&!register&&<div className="demoLogin"><span>Explore with sample data</span><div className="row"><button className="btn ghost" disabled={pending} onClick={()=>login('maya@demo.test','Canopy-demo1')}><UserRound size={16}/>Demo user</button><button className="btn ghost" disabled={pending} onClick={()=>login('admin@demo.test','Canopy-demo1')}><ShieldCheck size={16}/>Demo admin</button></div></div>}
 </div></section>
}
function Profile(){
 const {user,setUser,notify,logout}=useApp(),{run,pending,error}=useAction()
 const summary=useQuery({queryKey:['profile-summary',user?.id],queryFn:()=>api('/me/dashboard')})
 if(!user)return null
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const fields=new FormData(e.currentTarget)
  run(async()=>{setUser(await api('/me','PATCH',{name:fields.get('name'),profileData:{defaultArea:fields.get('area'),reducedMotion:fields.has('motion')}}));notify('Profile saved.')})
 }
 const stats=summary.data
 return <div className="page profilePage">
  <Title head="My profile" sub="Manage your personal details and account preferences."/>
  <section className="profileIdentity panel">
   <div className="profileAvatar">{user.name.trim().slice(0,1).toUpperCase()}</div>
   <div className="profileIdentityText"><h2>{user.name}</h2><p>{user.email}</p><div className="profileTags"><span>{user.role} account</span><span>CanopyLoop member</span></div></div>
   <Link className="btn ghost" to="/dashboard">View dashboard <ArrowRight size={17}/></Link>
  </section>
  <div className="profileGrid">
   <form onSubmit={save} className="stack panel profileForm">
    <div><h3>Personal information</h3><p>Update the details associated with your account.</p></div>
    <label>Full name<input name="name" required minLength={2} maxLength={80} defaultValue={user.name}/></label>
    <label>Email address<input value={user.email} readOnly aria-readonly="true"/><small>Email address is used for sign-in and cannot be changed here.</small></label>
    <label>Default area<input name="area" maxLength={100} defaultValue={user.profileData.defaultArea} placeholder="e.g. Adyar, Chennai"/></label>
    <div className="profilePreference"><div><strong>Reduce motion</strong><small>Limit animations and transitions across the website.</small></div><input type="checkbox" name="motion" defaultChecked={user.profileData.reducedMotion}/></div>
    <ErrorBox error={error}/><Submit pending={pending}>Save profile changes</Submit>
    <button type="button" className="text profileSignout" onClick={logout}><LogOut size={16}/>Sign out</button>
   </form>
   <aside className="stack profileAside">
    <section className="panel"><div className="listHead profilePanelHead"><h3>Your activity</h3><Link className="text" to="/reports">All reports <ArrowRight size={15}/></Link></div>
     {summary.isPending?<Busy/>:summary.isError?<Retry run={summary.refetch}/>:<div className="profileStats">
      <div><small>Waste reports</small><strong>{stats?.totalReports??0}</strong></div>
      <div><small>Biodegradable</small><strong>{stats?.biodegradable??0}</strong></div>
      <div><small>Non-biodegradable</small><strong>{stats?.nonBiodegradable??0}</strong></div>
      <div><small>Recyclable</small><strong>{stats?.recyclable??0}</strong></div>
     </div>}
    </section>
    <section className="panel profileAccount"><h3>Account information</h3><div><small>Account type</small><strong>{user.role}</strong></div><div><small>Sign-in email</small><strong>{user.email}</strong></div><div><small>Default area</small><strong>{user.profileData.defaultArea||'Not set'}</strong></div></section>
   </aside>
  </div>
 </div>
}
function ReportForm(){
 const {user,notify,reload}=useApp(),{run,error,pending}=useAction()
 const params=new URLSearchParams(location.search),prefill=params.get('type')||''
 const [type,setType]=useState(categories.includes(prefill)?prefill:''),[desc,setDesc]=useState('')
 const key=useRef(crypto.randomUUID())
 function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget))
  run(async()=>{
   const result=await api('/reports','POST',data,key.current)
   reload();go('/reports?id='+result._id,true);notify('Report submitted. Track its progress here.')
  })
 }
 return <div className="page narrow"><Title head="Report waste" sub="Give the community enough detail to find the waste spot."/>
 <form onSubmit={send} className="panel stack">
 <div className="grid2"><label>Area<input required minLength={2} maxLength={100} name="area" placeholder="e.g. Riverside Park" defaultValue={user?.profileData.defaultArea}/></label>
 <label>Landmark<input required minLength={2} maxLength={150} name="landmark" placeholder="e.g. East entrance"/></label></div>
 <label>Waste type<select required name="wasteType" value={type} onChange={e=>setType(e.target.value)}><option value="">Choose a category</option>{categories.map(k=><option key={k}>{k}</option>)}</select></label>
 {type==='Hazardous'&&<div className="warning">Keep your distance. Do not touch or move hazardous items. For immediate danger, contact local emergency services.</div>}
 <label>Description<textarea name="description" required minLength={10} maxLength={1000} rows={5} placeholder="What did you see, and where exactly is it?" value={desc} onChange={e=>setDesc(e.target.value)}/><small>Minimum 10 characters · {desc.trim().length}/1000</small></label>
 <ErrorBox error={error}/><Submit pending={pending}>Submit report</Submit>
 <small>Only you and the administrators can view this report.</small>
 </form></div>
}
function Identify(){
 const [term,setTerm]=useState(''),[result,setResult]=useState<any>(null),{run,pending,error}=useAction()
 const {user}=useApp()
 function search(item:string){
  setTerm(item);setResult(null);run(async()=>setResult(await api('/waste/identify','POST',{item})))
 }
 return <div className="page narrow"><Title head="Waste guide" sub="Describe one item to see how to dispose of it."/>
 <div className="panel stack"><form className="search" onSubmit={e=>{e.preventDefault();search(term)}}>
 <input aria-label="Waste item" value={term} onChange={e=>{setTerm(e.target.value);setResult(null)}} minLength={2} maxLength={150} required disabled={pending} placeholder="e.g. Plastic bottle"/>
 <button disabled={pending} className="btn"><Search size={18}/> Identify</button></form>
 <div className="chips">{['Banana peel','Cardboard','Phone battery','Glass jar'].map(item=><button key={item} disabled={pending} onClick={()=>search(item)}>{item}</button>)}</div>
 <ErrorBox error={error}/>{pending&&<Busy/>}
 {result&&<section aria-live="polite" className="result stack">
 <div><small>{result.region}</small><h2>{result.matched?result.category:'Tell us a little more'}</h2></div>
 {result.warnings.map((w:string)=><div key={w} className="warning"><TriangleAlert size={19}/>{w}</div>)}
 <p>{result.guidance}</p>
 {result.matched&&<small>Matched “{result.matched}” · Check local acceptance before disposal. {result.source&&<a className="text" href={result.source} target="_blank" rel="noreferrer">Source ↗</a>}</small>}
 {user?.role!=='Admin'&&<Link to={'/reports/new?type='+encodeURIComponent(result.category)} className="btn ghost">Report this waste <ArrowRight size={18}/></Link>}</section>}
 </div></div>
}

function Status({value}:{value:string}){return <span className={'status '+value}>{labels[value]}</span>}
function ReportDetail({row,admin,close,duplicate}:{row:ReportRow;admin:boolean;close:()=>void;duplicate:boolean}){
 const dlg=useRef<HTMLDialogElement>(null)
 const {notify,reload}=useApp(),{error,run,pending}=useAction()
 const [note,setNote]=useState('')
 useEffect(()=>{const el=dlg.current!;el.showModal();return()=>el.close()},[])
 function advance(){
  const verify=row.status==='InProgress'
  run(async()=>{
   const updated=await api('/admin/reports/'+row._id+(verify?'/verify':'/start'),verify?'POST':'PATCH',verify?{note}:{})
   reload();close()
   notify(verify?(updated.newlyAwarded?'Collection verified. 10 points awarded.':'Already verified. No additional points awarded.'):'Collection started.')
  })
 }
 return <dialog ref={dlg} onCancel={close} onClick={e=>{if(e.target===dlg.current)close()}}><div className="stack">
 <div className="row between"><Status value={row.status}/><button onClick={close} aria-label="Close details" className="icon"><X/></button></div>
 <div><small>{row.wasteType} · #{row._id.slice(-6)}</small><h2>{row.area}</h2><div className="row"><MapPin size={16}/>{row.landmark}</div></div>
 <p className="desc">{row.description}</p>
 <div className="timeline">{[row.date,row.startedAt,row.verification?.at].map((d,i)=><div key={i} className={'row '+(d?'done':'')}><CheckCircle2 size={18}/>{Object.values(labels)[i]}<small className="ml-auto">{d?date(d):'Pending'}</small></div>)}</div>
 {row.verification&&<div className="credit"><Award size={20}/>10 points awarded {admin?'to reporter':''}</div>}
 {admin&&row.verification?.note&&<p>Verification note · {row.verification.note}</p>}
 {admin&&duplicate&&<div className="warning">A similar open report appears in this list. Check for duplicates before proceeding.</div>}
 {admin&&row.status==='InProgress'&&<label>Pickup verification note<textarea rows={3} value={note} onChange={e=>setNote(e.target.value)} maxLength={300} placeholder="How did you confirm collection? (10+ characters)"/></label>}
 <ErrorBox error={error}/>
 {admin&&!row.verification&&<button className="btn" disabled={pending||(row.status==='InProgress'&&note.trim().length<10)} onClick={advance}>{row.status==='Reported'?'Start collection':'Verify collection'}<Check size={18}/></button>}
 </div></dialog>
}
function Records({mode}:{mode:'admin'|'mine'|'rewards'|'recent'}){
 const {user}=useApp()
 const admin=mode==='admin',rewards=mode==='rewards',recent=mode==='recent'
 const [status,setStatus]=useState(''),[type,setType]=useState(''),[area,setArea]=useState('')
 const [selected,select]=useState(new URLSearchParams(location.search).get('id')||'')
 const url=admin?'/admin/reports':rewards?'/me/points':'/reports/mine'
 const data=useInfiniteQuery({queryKey:[mode,user?.id,status,type,area],initialPageParam:'',
  queryFn:({pageParam})=>api(url+'?'+new URLSearchParams({status,wasteType:type,area,cursor:pageParam,limit:recent?'3':'15'})),
  getNextPageParam:d=>d.nextCursor||undefined})
 const rows:ReportRow[]=data.data?.pages.flatMap(p=>p.items)||[]
 const selectedRow=rows.find(r=>r._id===selected)
 const extra=useQuery({queryKey:['detail',selected],queryFn:()=>api('/reports/'+selected),enabled:!!selected&&!selectedRow})
 const row=selectedRow||extra.data
 function close(){select('');if(location.search)history.replaceState({},'',location.pathname)}
 const filters=!recent&&!rewards&&<div className="filters">
  <select value={status} aria-label="Filter by status" onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
  {admin&&<><select aria-label="Filter type" value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{categories.map(c=><option key={c}>{c}</option>)}</select><form onSubmit={e=>{e.preventDefault();setArea(String(new FormData(e.currentTarget).get('area')).trim())}}><input name="area" aria-label="Exact area" placeholder="Exact area" minLength={2} onChange={e=>{if(!e.target.value)setArea('')}}/><button className="icon" aria-label="Filter area"><Search size={18}/></button></form></>}
 </div>
 return <div className={recent?'':'page'}>
 {!recent&&<Title head={admin?'Collection queue':rewards?'My rewards':'My reports'} sub={admin?'Review reports, start pickups and verify completed collections.':rewards?'Earn 10 points each time an admin verifies one of your reports.':'Track each report from submission to collection.'}>{mode==='mine'&&<Link to="/reports/new" className="btn"><Plus size={18}/> Report waste</Link>}</Title>}
 {rewards&&<div className="rewardHero"><Award size={44}/><div><small>Lifetime points</small><h2>{data.data?.pages[0]?.total??'—'} points</h2></div></div>}
 <section className="panel reports">
 <div className="listHead"><h3>{admin?'Community reports':rewards?'Award history':recent?'Recent reports':'Report history'}</h3>{recent?<Link to="/reports" className="text">View all <ArrowRight size={16}/></Link>:filters}</div>
 {data.isPending?<Busy/>:data.isError?<Retry run={data.refetch}/>:!rows.length?<div className="empty"><ClipboardList size={30}/><h3>{status||type||area?'No matching reports':rewards?'No points earned yet':'No reports yet'}</h3>{!admin&&<Link className="text" to="/reports/new">Report waste <ArrowRight size={16}/></Link>}</div>:rows.map(r=><button className="record" key={r._id} onClick={()=>select(r._id)}>
 <span className="stamp">{rewards?<Award size={20}/>:<MapPin size={19}/>}</span>
 <span className="rowInfo"><strong>{r.area}</strong><small>{r.wasteType} · {r.landmark}</small></span>
 <small className="when">{date(rewards?r.verification!.at:r.date)}</small>
 {rewards?<b className="text">+10 pts</b>:<Status value={r.status}/>}<ChevronRight className="desktop" size={17}/></button>)}
 {!recent&&data.hasNextPage&&<button className="text load" onClick={()=>data.fetchNextPage()} disabled={data.isFetchingNextPage}>Load more <ChevronDown size={16}/></button>}
 {selected&&row&&<ReportDetail row={row} admin={admin} close={close} duplicate={rows.some(r=>r._id!==row._id&&!r.verification&&r.area.toLowerCase()===row.area.toLowerCase()&&r.landmark.toLowerCase()===row.landmark.toLowerCase()&&r.wasteType===row.wasteType)}/>}
 {selected&&extra.isError&&!row&&<ErrorBox error="Report unavailable."/>}
 </section></div>
}
function Dashboard(){
 const {user,goal,reload}=useApp()
 const summary=useQuery({queryKey:['dashboard',user?.id],queryFn:()=>api('/me/dashboard')})
 const stats=summary.data
 const categories:Record<string,number>=stats?.byCategory||{}
 const maxCategory=Math.max(1,...Object.values(categories).map(Number))
 const rows=Object.entries(categories).filter(([,count])=>Number(count)>0)
 return <div className="page dashboard"><div className="dashHero"><div><div className="eyebrow"><Sprout size={16}/>Personal dashboard</div><h1>Hi, {user?.name.split(' ')[0]}!</h1>
 <p className="dashWelcome">Your waste-management activity, progress and contribution in one place.</p>
 <ActionButtons/></div><Earth goal={goal} retry={reload}/></div>
 {summary.isPending?<Busy/>:summary.isError?<Retry run={summary.refetch}/>:<>
 <section className="dashStats" aria-label="Your waste management statistics">
  <article className="dashStat"><small>Total garbage reports</small><strong>{stats.totalReports}</strong><span>Reports submitted by you</span></article>
  <article className="dashStat"><small>Biodegradable reports</small><strong>{stats.biodegradable}</strong><span>Organic and paper waste</span></article>
  <article className="dashStat"><small>Non-biodegradable reports</small><strong>{stats.nonBiodegradable}</strong><span>Plastic, glass, metal and more</span></article>
  <article className="dashStat"><small>Recyclable reports</small><strong>{stats.recyclable}</strong><span>Reports in recyclable streams</span></article>
 </section>
 <div className="dashColumns">
  <section className="panel dashPanel"><div className="listHead"><h3>Waste category breakdown</h3><small>Your submitted reports</small></div>
   {rows.length?rows.map(([name,count])=><div className="categoryBar" key={name}><div className="row between"><strong>{name}</strong><span>{count}</span></div><div className="barTrack"><span style={{width:(Number(count)/maxCategory*100)+'%'}}/></div></div>):<div className="empty"><h3>No waste categories yet</h3><p>Identify an item or submit your first waste report.</p><Link to="/reports/new" className="text">Report waste <ArrowRight size={16}/></Link></div>}
  </section>
  <section className="panel dashPanel"><div className="listHead"><h3>Segregation overview</h3></div>
   <div className="segRow"><div><strong>Biodegradable</strong><small>Organic and paper reports</small></div><b>{stats.biodegradable}</b></div>
   <div className="segRow"><div><strong>Non-biodegradable</strong><small>Plastic, glass, metal and other streams</small></div><b>{stats.nonBiodegradable}</b></div>
   <div className="segRow"><div><strong>Recyclable streams</strong><small>Subject to material condition and local acceptance</small></div><b>{stats.recyclable}</b></div>
   <p className="dashNote">These totals are grouped from the category selected on each report. Mixed or contaminated materials may need a different classification.</p>
  </section>
 </div>

 </>}
 <Records mode="recent"/></div>
}

function Community(){
 const {goal}=useApp()
 const activity=useQuery<{items:{_id:string;area:string;landmark:string;wasteType:string;status:string;date:string}[]}>({queryKey:['community-activity'],queryFn:()=>api('/community/activity')})
 const collected=goal?.reportCount??0,progress=Math.min(100,Math.round((goal?.progress??0)*100))
 return <div className="page communityPage">
  <Title head="CanopyLoop community" sub="Small local actions add up to cleaner neighbourhoods and a healthier planet."/>
  <section className="communityHero panel"><div className="communityHeroCopy"><div className="eyebrow"><Users size={16}/> Together for cleaner places</div><h2>Make a difference<br/><em>where you live.</em></h2><p>Report garbage in public spaces and help the community make the Earth greener with every report.</p><div className="actions"><Link className="btn" to="/reports/new"><Plus size={18}/>Report public waste</Link><Link className="btn ghost" to="/identify"><ScanLine size={18}/>Identify waste</Link></div></div><div className="communityGoal"><div className="row between"><strong><Sprout size={19}/> Earth progress</strong><b>{progress}%</b></div><progress max="100" value={progress}/><h3>{collected} of {goal?.goal??100} garbage reports</h3><p>Every submitted garbage report adds a small green patch to the 3D Earth.</p></div></section>
  <div className="communityStats"><article className="panel"><Users/><strong>One shared effort</strong><span>Residents can contribute by reporting public waste.</span></article><article className="panel"><HeartHandshake/><strong>Every report matters</strong><span>Each submitted garbage report adds one small green patch to Earth.</span></article><article className="panel"><CalendarDays/><strong>Take action locally</strong><span>Choose a public place you know and submit a clear report.</span></article></div>
  <section className="panel communityFeed"><div className="listHead"><div><h3>Recent community reports</h3><p>Public cleanup activity. Personal account details are not displayed.</p></div><Link className="text" to="/reports/new">Add a report <ArrowRight size={15}/></Link></div>
   {activity.isPending?<Busy/>:activity.isError?<Retry run={activity.refetch}/>:activity.data?.items.length?activity.data.items.map(item=><article className="communityItem" key={item._id}><div className="stamp"><MapPin size={19}/></div><div className="communityItemMain"><strong>{item.area}</strong><span>{item.wasteType} · {item.landmark}</span></div><Status value={item.status}/><small>{date(item.date)}</small></article>):<div className="empty"><h3>No community reports yet</h3><p>Be the first to report a public waste issue in your neighbourhood.</p><Link to="/reports/new" className="text">Submit the first report <ArrowRight size={16}/></Link></div>}
  </section>
 </div>
}

function App(){
 const [path,setPath]=useState(location.pathname+location.search+location.hash)
 const [user,setUser]=useState<User|null>(null),[boot,loading]=useState(!!localStorage.getItem('cl-active'))
 const [message,notify]=useState('')
 const goal=useQuery<Goal>({queryKey:['progress'],queryFn:()=>api('/community/progress')})
 const reload=()=>{cache.invalidateQueries()}
 const route=path.split(/[?#]/)[0],admin=user?.role==='Admin'
 const home=admin?'/admin/reports':'/dashboard'
 const secured=['/reports/new','/reports','/profile','/dashboard','/admin/reports'].includes(route)
 function reset(){setUser(null);cache.clear();go('/login',true)}
 async function logout(){
  try{await api('/auth/logout','POST',{});clearAuth();reset();notify('Signed out.')}catch{notify('Sign out failed. Please retry.')}
 }
 useEffect(()=>{
  const move=()=>setPath(location.pathname+location.search+location.hash)
  const storage=(e:StorageEvent)=>{if(e.key==='cl-active'&&!e.newValue)reset()}
  addEventListener('popstate',move);addEventListener('signed-out',reset);addEventListener('storage',storage)
  if(boot)refresh().then(setUser).catch(clearAuth).finally(()=>loading(false))
  return ()=>{removeEventListener('popstate',move);removeEventListener('signed-out',reset);removeEventListener('storage',storage)}
 },[])
 useEffect(()=>{
  if(boot)return
  if(secured&&!user)return go('/login?next='+encodeURIComponent(path),true)
  if(user&&(['/login','/register'].includes(route)||(secured&&route!=='/profile'&&(admin!==(route==='/admin/reports')))))return go(home,true)
  if(location.hash==='#how')document.getElementById('how')?.scrollIntoView({behavior:user?.profileData.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  else window.scrollTo(0,0)
 },[path,user?.id,boot])
 useEffect(()=>{if(message){const t=setTimeout(()=>notify(''),3600);return()=>clearTimeout(t)}},[message])
 const screens:Record<string,React.ReactNode>={'/':<Landing/>,'/login':<Auth register={false}/>,'/register':<Auth register/>,'/identify':<Identify/>,'/dashboard':<Dashboard/>,'/community':<Community/>,'/profile':<Profile/>,'/reports':<Records mode="mine"/>,'/reports/new':<ReportForm/>,'/admin/reports':<Records mode="admin"/>,...extraScreens}
 return <Ctx.Provider value={{user,setUser,goal:goal.data,notify,logout,reload}}><div className={user?.profileData.reducedMotion?'site reduced':'site'}>
 <Header path={path}/><main key={path.split('#')[0]}>{boot||(secured&&(!user||route!=='/profile'&&admin!==(route==='/admin/reports')))?<Busy/>:screens[route]||<div className="page"><Title head="Page not found"/><Link to="/" className="text">Back home</Link></div>}</main>
 <footer><div className="wrap row between"><Brand/><small>{goal.data?.demo?'Local demo · Sample data':'Community waste management'}</small></div></footer>
 {message&&<div role="status" className="toast">{message}<button className="icon" aria-label="Dismiss" onClick={()=>notify('')}><X size={17}/></button></div>}
 </div></Ctx.Provider>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={cache}><App/></QueryClientProvider>)
