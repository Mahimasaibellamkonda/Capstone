import {existsSync, mkdirSync, readFileSync, writeFileSync, renameSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {dirname} from 'node:path'
export const id=()=>randomBytes(12).toString('hex')
export const types=['Organic','Paper','Plastic','Glass','Metal','E-Waste','Hazardous','Other']
export const statuses=['Reported','InProgress','Collected']
// Single-process demo. Each conditional change is synchronous and committed by atomic rename.
export function fileStore(path) {
  const empty={users:[],reports:[],sessions:[]}
  let state=path&&existsSync(path)?JSON.parse(readFileSync(path,'utf8')):empty
  function commit(next){
    if(path){
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path+'.tmp',JSON.stringify(next),{mode:0o600})
      renameSync(path+'.tmp',path)
    }
    state=next
  }
  const match=(q)=>row=>Object.entries(q).every(([k,v])=>row[k]===v)
  return {
    find:(table,q)=>state[table].find(match(q)),
    insert(table,row){
      const key=table==='users'?{email:row.email}:table==='reports'?{requestKey:row.requestKey,reportedBy:row.reportedBy}:{_id:row._id}
      if(state[table].some(match(key)))throw Object.assign(Error('Duplicate'),{code:11000})
      let rows=state[table]
      if(table==='sessions')rows=rows.filter(s=>Date.parse(s.expiresAt)>Date.now()&&!s.revokedAt)
      commit({...state,[table]:[...rows,row]});return row
    },
    update(table,q,changes){
      const row=state[table].find(match(q));if(!row)return null
      const next={...row,...changes}
      commit({...state,[table]:state[table].map(r=>r===row?next:r)});return next
    },
    async list(q,before,limit){
      return state.reports.filter(match(q)).filter(r=>!before||r.date<before.date||(r.date===before.date&&r._id<before.id))
        .sort((a,b)=>b.date.localeCompare(a.date)||b._id.localeCompare(a._id)).slice(0,limit)
    },
    count:q=>state.reports.filter(match(q)).length,
    points:uid=>state.reports.filter(match({reportedBy:uid,status:'Collected'})).reduce((n,r)=>n+(r.verification?.points||0),0),
    dashboard:uid=>{
      const rows=state.reports.filter(match({reportedBy:uid}))
      const byCategory=Object.fromEntries(types.map(type=>[type,rows.filter(r=>r.wasteType===type).length]))
      const collected=rows.filter(r=>r.status==='Collected').length
      const recyclable=['Paper','Plastic','Glass','Metal','E-Waste'].reduce((n,type)=>n+byCategory[type],0)
      const biodegradable=byCategory.Organic+byCategory.Paper
      const nonBiodegradable=rows.length-biodegradable
      return {totalReports:rows.length,byCategory,status:{reported:rows.filter(r=>r.status==='Reported').length,inProgress:rows.filter(r=>r.status==='InProgress').length,collected},recyclable,biodegradable,nonBiodegradable,completedActivities:collected,contributionScore:rows.reduce((n,r)=>n+(r.verification?.points||0),0),earthProgress:Math.min(1,collected/20),earthGoal:20}
    }
  }
}
