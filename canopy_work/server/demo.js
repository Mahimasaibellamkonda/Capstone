import {id} from './store.js'
import bcrypt from 'bcryptjs'
export async function seed(db){
 const member={_id:id(),name:'Maya Green',email:'maya@demo.test',role:'User',hashedPassword:await bcrypt.hash('Canopy-demo1',10),profileData:{defaultArea:'',reducedMotion:false}}
 const admin={...member,_id:id(),name:'Alex Park',email:'admin@demo.test',role:'Admin'}
 const other={...member,_id:id(),name:'Community member',email:'community@demo.test'}
 for(const user of [member,admin,other])await db.insert('users',user)
 const spots=[['Riverside Park','East walking trail','Plastic','Bottles left near the trail entrance.'],['West End','Library steps','Paper','Stack of cardboard boxes near the steps.'],['Lakeview','Café entrance','Glass','Empty glass jars next to the bin.'],['Maple Street','Bus stop','Metal','Several cans beside the shelter.'],['North Square','Garden gate','Organic','Fallen leaves covering the entrance.']]
 for(let i=0;i<70;i++){
  const [area,landmark,wasteType,description]=spots[i%5]
  const at=h=>new Date(Date.now()-(i*23+4-h)*3600000).toISOString()
  await db.insert('reports',{_id:id(),area,landmark,wasteType,description,date:at(0),reportedBy:i<6?member._id:other._id,requestKey:crypto.randomUUID(),status:i===0?'Reported':i===1?'InProgress':'Collected',...i&&{startedAt:at(1),startedBy:admin._id},...i>=2&&{verification:{by:admin._id,at:at(3),points:10,note:'Pickup confirmed in the demo log.'}}})
 }
}
