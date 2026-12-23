import {mongoStore} from '../server/mongo.js'
if(!process.env.MONGODB_URI||!process.argv[2])throw Error('Usage: npm run admin -- registered@email.example with MONGODB_URI configured')
const db=await mongoStore(process.env.MONGODB_URI)
try {
 const u=await db.update('users',{email:process.argv[2].toLowerCase()},{role:'Admin'})
 if(!u)throw Error('Register the account first.')
 console.log('Granted Admin to '+u.email)
} finally {await db.close()}
