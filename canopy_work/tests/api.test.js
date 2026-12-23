import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createApp} from '../server/app.js'
import {fileStore} from '../server/store.js'
import {seed} from '../server/demo.js'
import {identify} from '../server/guidance.js'
import {randomBytes,randomUUID} from 'node:crypto'
test('hazard priority, unknown and regional rules',()=>{
 assert.equal(identify('lithium-ion battery in a plastic case').category,'Hazardous')
 assert.ok(identify('broken glass').warnings.length)
 assert.equal(identify('container').matched,null)
 assert.equal(identify('glass and paper').matched,null)
 assert.match(identify('banana peel','campus').guidance,/dining hall/)
})
test('the goal caps at 100 while the collected count continues',async t=>{
 const db=fileStore()
 const server=createApp({db,secret:randomBytes(32),origin:'http://localhost'}).listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const progress=async()=>await (await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/community/progress')).json()
 for (const [count,ratio] of [[0,0],[37,.37],[100,1],[137,1]]){
  while(db.count({status:'Collected'})<count){
   db.insert('reports',{_id:randomUUID(),requestKey:randomUUID(),reportedBy:'test',status:'Collected',verification:{points:10}})
  }
  const state=await progress()
  assert.equal(state.collectedCount,count)
  assert.equal(state.progress,ratio)
  assert.equal(db.points('test'),count*10)
 }
})
test('register → authenticate → report → verify once → logout',async t=>{
 const db=fileStore(),origin='http://localhost'
 await seed(db)
 const s=createApp({db,secret:randomBytes(32),origin}).listen(0,'127.0.0.1')
 await new Promise(r=>s.once('listening',r))
 t.after(()=>s.close())
 async function call(path,method='GET',body,token,headers={}){
  const response=await fetch('http://127.0.0.1:'+s.address().port+'/api/v1'+path,{method,headers:{origin,'x-canopy':'web','content-type':'application/json',...token&&{authorization:'Bearer '+token},...headers},body:JSON.stringify(body)})
  return {status:response.status,body:response.status===204?{}:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]}
 }
 const creds={name:'Tester',email:'tester@example.test',password:'Excellent2'}
 assert.equal((await call('/auth/register','POST',{...creds,role:'Admin'})).status,403)
 assert.equal((await call('/auth/register','POST',creds)).status,201)
 const login=await call('/auth/login','POST',creds)
 const user=login.body.token
 assert.ok(user);assert.equal(login.body.user.hashedPassword,undefined)
 const admin=(await call('/auth/login','POST',{email:'admin@demo.test',password:'Canopy-demo1'})).body.token
 assert.equal((await call('/admin/reports','GET',undefined,user)).status,403)
 const report={area:'East',landmark:'Bus stop',description:'0123456789',wasteType:'Paper'}
 const key={'Idempotency-Key':randomUUID()}
 const create=b=>call('/reports','POST',b,user,key)
 assert.equal((await create({...report,description:' 123456789 '})).status,422)
 const made=await create(report),id=made.body._id
 assert.equal(made.status,201);assert.equal((await create(report)).body._id,id)
 assert.equal((await create({...report,area:'West'})).status,409)
 const other=(await call('/auth/login','POST',{email:'maya@demo.test',password:'Canopy-demo1'})).body.token
 assert.equal((await call('/reports/'+id,'GET',undefined,other)).status,404)
 const url='/admin/reports/'+id,verify=()=>call(url+'/verify','POST',{note:'Pickup confirmed at stop.'},admin)
 assert.equal((await verify()).status,409)
 assert.equal((await call(url+'/start','PATCH',{},admin)).status,200)
 const results=await Promise.all([verify(),verify()])
 assert.equal(results.filter(r=>r.body.newlyAwarded).length,1)
 assert.equal((await call('/me/points','GET',undefined,user)).body.total,10)
 assert.equal((await call('/community/progress')).body.collectedCount,69)
 const result=await call('/reports/'+id,'GET',undefined,user)
 assert.equal(result.body.verification.note,undefined)
 const dashboard=await call('/me/dashboard','GET',undefined,user)
 assert.equal(dashboard.status,200);assert.equal(dashboard.body.totalReports,1)
 assert.equal(dashboard.body.status.collected,1);assert.equal(dashboard.body.contributionScore,10)
 assert.notEqual((await call('/me/dashboard','GET',undefined,other)).body.totalReports,dashboard.body.totalReports)
 const session=await call('/auth/refresh','POST',{},null,{cookie:login.cookie})
 assert.equal(session.status,200)
 assert.equal((await call('/auth/logout','POST',{},null,{cookie:session.cookie})).status,204)
 assert.equal((await call('/me','GET',undefined,user)).status,401)
})

test('personal dashboard summary is isolated by user and counts verified activity',()=>{
 const db=fileStore()
 const a='aaaaaaaaaaaaaaaaaaaaaaaa',b='bbbbbbbbbbbbbbbbbbbbbbbb'
 const add=(reportedBy,wasteType,status,points=0)=>db.insert('reports',{_id:randomBytes(12).toString('hex'),requestKey:randomUUID(),reportedBy,area:'Area',landmark:'Landmark',description:'A sample waste report.',wasteType,status,date:new Date().toISOString(),...(status==='Collected'?{verification:{points,at:new Date().toISOString()}}:{})})
 add(a,'Organic','Collected',10);add(a,'Plastic','Reported');add(a,'Paper','InProgress');add(b,'Glass','Collected',10)
 const mine=db.dashboard(a),other=db.dashboard(b)
 assert.equal(mine.totalReports,3)
 assert.equal(mine.byCategory.Organic,1)
 assert.equal(mine.byCategory.Plastic,1)
 assert.equal(mine.status.collected,1)
 assert.equal(mine.completedActivities,1)
 assert.equal(mine.contributionScore,10)
 assert.equal(mine.biodegradable,2)
 assert.equal(mine.nonBiodegradable,1)
 assert.equal(mine.recyclable,2)
 assert.equal(other.totalReports,1)
 assert.equal(other.contributionScore,10)
})
