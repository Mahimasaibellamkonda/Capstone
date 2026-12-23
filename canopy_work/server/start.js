import {createApp} from './app.js'
import {fileStore} from './store.js'
import {seed} from './demo.js'
import {randomBytes} from 'node:crypto'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import express from 'express'
import {regions} from './guidance.js'

async function main(){
 const env=process.env,dev=process.argv.includes('--dev'),prod=env.NODE_ENV==='production'
 const portable=typeof PORTABLE_DEMO!=='undefined'&&PORTABLE_DEMO
 const demo=portable||!env.MONGODB_URI,port=Number(env.PORT||4173)
 const origin=env.APP_ORIGIN||'http://127.0.0.1:'+port
 if(prod&&(demo||dev||!origin.startsWith('https://')))throw Error('Production requires MongoDB, HTTPS and a client build.')
 if(!demo&&(!env.JWT_SECRET||Buffer.byteLength(env.JWT_SECRET)<32))throw Error('Set JWT_SECRET to a random secret of at least 32 bytes.')
 if(env.REGION&&!Object.hasOwn(regions,env.REGION))throw Error('Unknown REGION')
 const path=resolve('.data/demo.json'),fresh=!existsSync(path)
 const db=demo?fileStore(path):await (await import('./mongo.js')).mongoStore(env.MONGODB_URI)
 if(demo&&fresh&&env.EMPTY_DEMO!=='1')await seed(db)
 const app=createApp({db,dev,demo:demo&&env.EMPTY_DEMO!=='1',origin,region:env.REGION,secret:env.JWT_SECRET||randomBytes(32)})
 if(dev&&!portable){
   const vite=await import('vite')
   const server=await vite.createServer({server:{middlewareMode:true},appType:'spa'})
   app.use(server.middlewares)
 }else{
   if(!existsSync('dist/index.html'))throw Error('Run npm run build first.')
   app.use(express.static('dist'))
   app.get('/{*path}',(req,res)=>res.sendFile('index.html',{root:resolve('dist')}))
 }
 const host=demo?'127.0.0.1':env.HOST||'127.0.0.1'
 app.listen(port,host,()=>{
  console.log('CanopyLoop | '+(demo?'local demo':'MongoDB')+' | '+origin)
  if(demo&&process.platform==='win32'&&process.argv.includes('--open')&&origin==='http://127.0.0.1:'+port){
    import('node:child_process').then(({spawn})=>{
     const child=spawn('explorer.exe',[origin],{windowsHide:true,stdio:'ignore'})
     child.on('error',()=>console.log('Open '+origin+' in your browser.'))
    })
  }
 })
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
