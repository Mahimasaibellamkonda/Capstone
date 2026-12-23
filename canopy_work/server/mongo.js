import mongoose from 'mongoose'
import {types,statuses} from './store.js'
const {Schema}=mongoose
const userRef={type:Schema.Types.ObjectId,ref:'User'}
const requiredString=(minlength,maxlength)=>({type:String,trim:true,required:true,minlength,maxlength})
const options={strict:'throw',versionKey:false}
const userSchema=new Schema({
  name:requiredString(2,80),email:{...requiredString(3,254),lowercase:true,unique:true},
  hashedPassword:{type:String,required:true,select:false}, role:{type:String,enum:['User','Admin'],default:'User'},
  profileData:{defaultArea:{type:String,maxlength:100,default:''},reducedMotion:{type:Boolean,default:false}}
},options)
const verification=new Schema({by:{...userRef,required:true},at:{type:Date,required:true},note:requiredString(10,300),points:{type:Number,enum:[10],required:true}},{...options,_id:false})
const reportSchema=new Schema({
  area:requiredString(2,100),landmark:requiredString(2,150),description:requiredString(10,1000),
  wasteType:{type:String,enum:types,required:true},status:{type:String,enum:statuses,default:'Reported'},
  reportedBy:{...userRef,required:true,immutable:true},date:{type:Date,default:Date.now,immutable:true},
  startedAt:Date,startedBy:userRef,verification,requestKey:{type:String,required:true,immutable:true}
},options)
reportSchema.index({reportedBy:1,requestKey:1},{unique:true})
reportSchema.index({reportedBy:1,date:-1,_id:-1})
reportSchema.index({status:1,date:-1,_id:-1})
const sessionSchema=new Schema({userId:{...userRef,required:true},digest:{type:String,required:true,unique:true},expiresAt:{type:Date,expires:0,required:true},revokedAt:{type:Date,default:null}},options)
const plain=x=>x==null?null:JSON.parse(JSON.stringify(x))
export async function mongoStore(uri){
  const conn=await mongoose.createConnection(uri,{serverSelectionTimeoutMS:8000}).asPromise()
  const models={users:conn.model('User',userSchema),reports:conn.model('WasteReport',reportSchema),sessions:conn.model('Session',sessionSchema)}
  await Promise.all(Object.values(models).map(m=>m.init()))
  return {
    close:()=>conn.close(),
    async find(table,q){
      const op=models[table].findOne(q)
      if(table==='users'&&q.email)op.select('+hashedPassword')
      return plain(await op.lean())
    },
    async insert(table,row){return plain(await models[table].create(row))},
    async update(table,q,changes){return plain(await models[table].findOneAndUpdate(q,{$set:changes},{new:true,runValidators:true}).lean())},
    async list(q,before,limit){
      const filter=before?{...q,$or:[{date:{$lt:before.date}},{date:before.date,_id:{$lt:before.id}}]}:q
      return plain(await models.reports.find(filter).sort({date:-1,_id:-1}).limit(limit).lean())
    },
    count:q=>models.reports.countDocuments(q),
    async dashboard(uid){
      const userId=new mongoose.Types.ObjectId(uid)
      const [rows,points]=await Promise.all([models.reports.find({reportedBy:userId}).select('wasteType status').lean(),models.reports.aggregate([{$match:{reportedBy:userId,status:'Collected'}},{$group:{_id:null,total:{$sum:'$verification.points'}}}])])
      const byCategory=Object.fromEntries(types.map(type=>[type,0]))
      const status={reported:0,inProgress:0,collected:0}
      for(const row of rows){byCategory[row.wasteType]=(byCategory[row.wasteType]||0)+1;status[row.status==='Reported'?'reported':row.status==='InProgress'?'inProgress':'collected']++}
      const biodegradable=byCategory.Organic+byCategory.Paper
      const recyclable=['Paper','Plastic','Glass','Metal','E-Waste'].reduce((n,type)=>n+byCategory[type],0)
      return {totalReports:rows.length,byCategory,status,recyclable,biodegradable,nonBiodegradable:rows.length-biodegradable,completedActivities:status.collected,contributionScore:points[0]?.total||0,earthProgress:Math.min(1,status.collected/20),earthGoal:20}
    },
    async points(uid){
      const [result]=await models.reports.aggregate([{$match:{reportedBy:new mongoose.Types.ObjectId(uid),status:'Collected'}},{$group:{_id:null,total:{$sum:'$verification.points'}}}])
      return result?.total||0
    }
  }
}
