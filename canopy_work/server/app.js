import express from 'express'
import helmet from 'helmet'
import {rateLimit} from 'express-rate-limit'
import {parse} from 'cookie'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {SignJWT,jwtVerify} from 'jose'
import bcrypt from 'bcryptjs'
import {id,types,statuses} from './store.js'
import {identify} from './guidance.js'

const digest=value=>createHash('sha256').update(value).digest('hex')
const now=()=>new Date().toISOString()
const check=(valid,message,status=422)=>{if(!valid)throw Object.assign(new Error(message),{status})}
function field(value,label,min,max){
 check(typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max,label+' must be '+min+'–'+max+' characters.')
 return value.trim()
}
function pickUser({_id,name,email,role,profileData}){return {id:_id,name,email,role,profileData}}
const validId=x=>/^[a-f0-9]{24}$/.test(x)
const access={issuer:'canopyloop',audience:'canopyloop-web'}
export function createApp({db,secret,origin,region='general',demo=false,dev=false}){
 const app=express(), api=express.Router(), key=Buffer.from(secret)
 const secure=origin.startsWith('https:')
 const cookieOptions={httpOnly:true,path:'/api/v1/auth',sameSite:'strict',secure}
 const throttle=limit=>rateLimit({windowMs:60000,limit,standardHeaders:true,legacyHeaders:false,message:{message:'Too many requests. Please wait a minute.'}})
 app.disable('x-powered-by')
 app.use(helmet({contentSecurityPolicy:dev?false:{directives:{'upgrade-insecure-requests':secure?[]:null,'img-src':["'self'",'data:','blob:']}},strictTransportSecurity:secure?undefined:false}))
 app.use('/api/v1',api)
 api.use((req,res,next)=>{
  req.rid=randomUUID();res.set('Cache-Control','no-store')
  if(req.method!=='GET'){
   check(req.get('origin')===origin&&req.get('x-canopy')==='web','Origin check failed.',403)
   check(req.is('application/json'),'Send JSON.',400)
  }
  next()
 },express.json({limit:'16kb'}),(req,res,next)=>{
  if(req.method!=='GET')check(req.body&&!Array.isArray(req.body)&&typeof req.body==='object','Invalid request.',400)
  next()
 })
 const limits=throttle(18)
 const issue=async(user,sid,res)=>{
   const token=await new SignJWT({sid}).setSubject(user._id).setProtectedHeader({alg:'HS256'}).setIssuer(access.issuer).setAudience(access.audience).setIssuedAt().setExpirationTime('15m').sign(key)
   res.json({user:pickUser(user),token})
 }
 const refreshValue=()=>randomBytes(32).toString('base64url')
 const setCookie=(res,sid,value,expires)=>res.cookie('cl_refresh',sid+'.'+value,{...cookieOptions,expires:new Date(expires)})
 const readCookie=req=>{
  const [sid,value]=String(parse(req.headers.cookie||'').cl_refresh||'').split('.')
  check(validId(sid)&&value?.length===43,'Please sign in again.',401);return {sid,value}
 }
 const auth=async(req,res,next)=>{
  let p
  try{p=(await jwtVerify((req.headers.authorization||'').replace(/^Bearer /,''),key,{...access,algorithms:['HS256']})).payload}
  catch{check(false,'Please sign in again.',401)}
  const session=await db.find('sessions',{_id:p.sid,userId:p.sub,revokedAt:null})
  check(session&&Date.parse(session.expiresAt)>Date.now(),'Please sign in again.',401)
  req.user=await db.find('users',{_id:p.sub})
  check(req.user,'Session expired.',401);next()
 }
 const role=name=>(req,res,next)=>{check(req.user.role===name,'Insufficient access.',403);next()}
 const admin=role('Admin'),member=role('User')
 const email=v=>field(v,'Email',3,254).toLowerCase()
 api.post('/auth/register',limits,async(req,res)=>{
  const b=req.body,addr=email(b.email)
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr),'Enter a valid email.')
  check(!('role' in b),'Role cannot be supplied.',403)
  check(typeof b.password==='string'&&b.password.length>=8&&Buffer.byteLength(b.password)<=72,'Use at least 8 characters, up to 72 bytes.')
  const user={_id:id(),name:field(b.name,'Name',2,80),email:addr,role:'User',profileData:{defaultArea:'',reducedMotion:false},hashedPassword:await bcrypt.hash(b.password,12)}
  await db.insert('users',user);res.status(201).json(pickUser(user))
 })
 api.post('/auth/login',limits,async(req,res)=>{
  const user=await db.find('users',{email:email(req.body.email)}),pw=req.body.password
  const valid=typeof pw==='string'&&Buffer.byteLength(pw)<=72&&await bcrypt.compare(pw,user?.hashedPassword||'$2a$12$00000000000000000000000000000000000000000000000000000')
  check(user&&valid,'Incorrect email or password.',401)
  const value=refreshValue(),session={_id:id(),userId:user._id,digest:digest(value),expiresAt:new Date(Date.now()+604800000).toISOString(),revokedAt:null}
  await db.insert('sessions',session);setCookie(res,session._id,value,session.expiresAt);await issue(user,session._id,res)
 })
 api.post('/auth/refresh',throttle(90),async(req,res)=>{
  const {sid,value}=readCookie(req),next=refreshValue()
  const session=await db.update('sessions',{_id:sid,digest:digest(value),revokedAt:null},{digest:digest(next)})
  if(!session||Date.parse(session.expiresAt)<=Date.now()){
    await db.update('sessions',{_id:sid},{revokedAt:now()});check(false,'Session expired.',401)
  }
  const user=await db.find('users',{_id:session.userId});check(user,'Session expired.',401)
  setCookie(res,sid,next,session.expiresAt);await issue(user,sid,res)
 })
 api.post('/auth/logout',async(req,res)=>{
  if(parse(req.headers.cookie||'').cl_refresh){
    const {sid,value}=readCookie(req);await db.update('sessions',{_id:sid,digest:digest(value)},{revokedAt:now()})
  }
  res.clearCookie('cl_refresh',cookieOptions).status(204).end()
 })
 api.get('/me',auth,(req,res)=>res.json(pickUser(req.user)))
 api.get('/me/dashboard',auth,member,async(req,res)=>res.json(await db.dashboard(req.user._id)))
 api.patch('/me',auth,async(req,res)=>{
  const {name,profileData:p}=req.body
  check(Object.keys(req.body).every(k=>['name','profileData'].includes(k)),'Unsupported fields.')
  const changes={}
  if(name!==undefined)changes.name=field(name,'Name',2,80)
  if(p!==undefined){
   check(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>['defaultArea','reducedMotion'].includes(k)),'Invalid preferences.')
   if(p.reducedMotion!==undefined)check(typeof p.reducedMotion==='boolean','Invalid motion setting.')
   if(p.defaultArea!==undefined)p.defaultArea=field(p.defaultArea,'Area',0,100)
   changes.profileData={...req.user.profileData,...p}
  }
  check(Object.keys(changes).length,'No changes.')
  res.json(pickUser(await db.update('users',{_id:req.user._id},changes)))
 })
 function view(r,isAdmin){
   const {requestKey,startedBy,reportedBy,verification,...rest}=r
   return {...rest,...isAdmin&&{reportedBy,startedBy},...verification&&{verification:isAdmin?verification:{points:verification.points,at:verification.at}}}
 }
 api.post('/reports',auth,member,throttle(30),async(req,res)=>{
  const b=req.body,requestKey=req.get('Idempotency-Key')
  check(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestKey),'Missing submission key.',400)
  check(Object.keys(b).every(k=>['area','landmark','description','wasteType'].includes(k)),'Only report fields are accepted.')
  check(types.includes(b.wasteType),'Choose a waste type.')
  const fields={area:field(b.area,'Area',2,100),landmark:field(b.landmark,'Landmark',2,150),description:field(b.description,'Description',10,1000),wasteType:b.wasteType}
  const scope={requestKey,reportedBy:req.user._id}
  try{
   const r=await db.insert('reports',{...fields,...scope,_id:id(),status:'Reported',date:now()})
   return res.status(201).json(view(r,false))
  }catch(e){
   if(e.code!==11000)throw e
   const prev=await db.find('reports',scope)
   check(prev&&Object.keys(fields).every(k=>prev[k]===fields[k]),'This submission key was already used.',409)
   res.json(view(prev,false))
  }
 })
 const list=kind=>async(req,res)=>{
  const {cursor,status,wasteType,area}=req.query,limit=Number(req.query.limit||20)
  check(Number.isInteger(limit)&&limit>0&&limit<=50,'Invalid page size.')
  const q=kind==='admin'?{}:{reportedBy:req.user._id}
  if(status){check(statuses.includes(status),'Unknown status.');q.status=status}
  if(wasteType){check(types.includes(wasteType),'Unknown material.');q.wasteType=wasteType}
  if(area)q.area=field(area,'Area',2,100)
  if(kind==='points')q.status='Collected'
  let before
  if(cursor){
   const [date,id]=String(cursor).split('|')
   check(validId(id)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString()===date,'Invalid cursor.',400)
   before={date,id}
  }
  const rows=await db.list(q,before,limit+1),more=rows.length>limit
  const items=rows.slice(0,limit).map(x=>view(x,kind==='admin')),last=items.at(-1)
  res.json({items,nextCursor:more?last.date+'|'+last._id:null,...kind==='points'&&{total:await db.points(req.user._id)}})
 }
 api.get('/reports/mine',auth,member,list('mine'))
 api.get('/admin/reports',auth,admin,list('admin'))
 api.get('/me/points',auth,member,list('points'))
 api.get('/reports/:id',auth,async(req,res)=>{
  const isAdmin=req.user.role==='Admin'
  const r=validId(req.params.id)&&await db.find('reports',{_id:req.params.id,...!isAdmin&&{reportedBy:req.user._id}})
  check(r,'Report not found.',404);res.json(view(r,isAdmin))
 })
 const transition=verify=>async(req,res)=>{
  const _id=req.params.id
  check(validId(_id),'Report not found.',404)
  const row=await db.find('reports',{_id})
  check(row,'Report not found.',404)
  check(row.reportedBy!==req.user._id,'Cannot verify your own report.',403)
  const changes=verify?{status:'Collected',verification:{note:field(req.body.note,'Verification note',10,300),points:10,at:now(),by:req.user._id}}:{status:'InProgress',startedBy:req.user._id,startedAt:now()}
  const updated=await db.update('reports',{_id,status:verify?'InProgress':'Reported'},changes)
  const result=updated||await db.find('reports',{_id})
  check(result.status===changes.status,'The report status has changed. Refresh and retry.',409)
  res.json({...view(result,true),newlyAwarded:verify&&!!updated})
 }
 api.patch('/admin/reports/:id/start',auth,admin,transition(false))
 api.post('/admin/reports/:id/verify',auth,admin,transition(true))
 api.get('/community/progress',async(req,res)=>{
  const reportCount=await db.count({})
  res.json({reportCount,progress:Math.min(1,reportCount/100),goal:100,demo})
 })
 api.get('/community/activity',async(req,res)=>{
  const rows=await db.list({},null,9)
  res.json({items:rows.map(r=>({_id:r._id,area:r.area,landmark:r.landmark,wasteType:r.wasteType,status:r.status,date:r.date}))})
 })
 api.post('/waste/identify',throttle(60),(req,res)=>res.json(identify(field(req.body.item,'Item',2,150),region)))
 api.use((req,res)=>res.status(404).json({message:'Unknown endpoint.'}))
 api.use((err,req,res,next)=>{
   const status=err.code===11000?409:err.status||500
   if(status>=500)console.error(req.rid,err.name,err.code)
   res.status(status).json({requestId:req.rid,code:status,message:status>=500?'Something went wrong. Please retry.':err.code===11000?'Email already registered.':status===400?'Check the request format.':err.message})
 })
 return app
}
