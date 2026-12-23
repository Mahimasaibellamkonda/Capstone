import {createApp} from '../server/app.js'
import {mongoStore} from '../server/mongo.js'

let ready

async function build(){
  const {MONGODB_URI,JWT_SECRET,APP_ORIGIN,REGION}=process.env
  if(!MONGODB_URI||!APP_ORIGIN||!JWT_SECRET||Buffer.byteLength(JWT_SECRET)<32)
    throw Error('Set MONGODB_URI, APP_ORIGIN and JWT_SECRET (32+ characters).')
  const db=await mongoStore(MONGODB_URI)
  const app=createApp({db,secret:JWT_SECRET,origin:APP_ORIGIN.replace(/\/$/,''),region:REGION||'general'})
  app.set('trust proxy',1)
  return app
}

export default async function handler(req,res){
  try{
    ready||=build()
    const app=await ready
    return app(req,res)
  }catch(e){
    ready=undefined
    console.error(e.message)
    res.statusCode=500
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({message:'Server setup failed. Check the Vercel logs.'}))
  }
}
