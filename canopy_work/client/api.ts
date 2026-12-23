let token=''
let refreshPromise:Promise<any>|null=null
export function clearAuth(){token='';localStorage.removeItem('cl-active')}
export function remember(session:any){token=session.token;localStorage.setItem('cl-active','yes');return session.user}
export function refresh():Promise<any>{
 if(!refreshPromise){
  const work=async()=>remember(await api('/auth/refresh','POST',{}))
  refreshPromise=(navigator.locks?navigator.locks.request('canopy-refresh',work):work()).finally(()=>{refreshPromise=null})
 }
 return refreshPromise
}
export async function api(path:string,method='GET',data?:any,key?:string,retry=true):Promise<any>{
 const response=await fetch('/api/v1'+path,{method,headers:{'X-Canopy':'web','Content-Type':'application/json',...token&&{authorization:'Bearer '+token},...key&&{'Idempotency-Key':key}},body:data?JSON.stringify(data):undefined})
 if(response.status===204)return
 if(response.status===401&&retry&&!path.startsWith('/auth/')){
  try{await refresh()}catch{clearAuth();window.dispatchEvent(new Event('signed-out'));throw Error('Please sign in again.')}
  return api(path,method,data,key,false)
 }
 const payload=await response.json()
 if(!response.ok)throw Error(payload.message||'Request failed.')
 return payload
}
