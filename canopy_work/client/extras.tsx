import React,{useState} from 'react'
import './extras.css'

// name, pattern, category, material, bio, degradable, recyclable, organic, method, reuse, compost, precaution, impact, reduce, where
const M:string[][]=[
['Food waste','food (?:waste|scraps?|leftovers?)|leftovers?|peels?|vegetables?|fruits?|eggshells?','Organic','Food','Yes','Yes','No','Organic','Compost it, or use a food-waste collection.','Only safe surplus food, as food','Yes; keep meat and oily food out of home compost','Remove all packaging.','Releases methane in landfill.','Plan meals and store food well.','Composting facility'],
['Plastic','(?<!glass |metal |steel )water bottles?|pet bottles?|plastics?|polymers?|polythene','Plastic','Plastic polymer','No','Very slowly','Depends on type','Inorganic','Rinse, dry and check the plastic code.','Clean containers can be reused','No','Never burn it.','Breaks into microplastics.','Carry a refillable bottle and bag.','Plastic collection centre'],
['Glass','glass(?:es)?','Glass','Glass','No','No practical breakdown','Yes, bottles and jars','Inorganic','Use separate glass collection.','Intact jars and bottles','No','Do not handle broken pieces with bare hands.','Persists for a very long time.','Choose refillable containers.','Glass recycling facility'],
['Paper and cardboard','paper(?: bags?)?|cardboard|cartons?|newspapers?','Paper','Plant fibre','Yes','Yes','Yes, if clean; cartons vary','Organic','Keep dry, flatten and recycle.','Boxes and bags','Only plain, uncoated paper','Keep greasy or soiled paper apart.','Uses trees and water to make.','Print less and reuse boxes.','Recycling centre'],
['Cloth','cloth(?:es|ing)?(?: bags?)?|textiles?|fabric','Other','Textile (fibre type unknown)','Depends on fibre','Yes, speed varies','Where textile recycling exists','Depends on fibre','Donate if usable, else textile recycling.','Yes','Only untreated natural fibre','Donate clean, dry items only.','Textile production uses much water.','Repair and buy less.','Textile donation or collection point'],
['Metal','metals?|alumini?um|tins?|cans?|steel|copper','Metal','Metal','No','Slowly, by corrosion','Yes','Inorganic','Empty, rinse and recycle.','Some tins','No','Watch for sharp edges.','Mining new metal is energy intensive.','Choose reusable containers.','Recycling centre'],
['Electronic waste','e.?waste|electronics?|phones?|laptops?|chargers?|cables?','E-Waste','Mixed metals and plastics','No','Very slowly','Yes, by specialists','Inorganic','Use an approved take-back programme.','Repair or donate working devices','No','Erase your data. Do not dismantle.','Can leak toxic substances.','Repair before replacing.','E-waste collection centre'],
['Battery','batter(?:y|ies)|power ?banks?','Hazardous','Chemical cells','No','Very slowly','Yes, by specialists','Inorganic','Take to a battery collection point.','No','No','Fire risk. Do not handle damaged or swollen batteries.','Toxic and can start fires.','Use rechargeables.','E-waste collection centre'],
['Medical waste','medical waste|needles?|syringes?|medicines?','Hazardous','Mixed','Unknown','Unknown','No','Unknown','Ask a health authority or pharmacy about approved disposal.','No','No','Do not touch sharps or put them in any household bin.','Risk of injury and infection.','Buy only what is needed.','Authorised medical-waste facility']]
const labels=['Waste category','Material','Biodegradable','Degradable','Recyclable','Organic / inorganic','Recommended method','Can it be reused?','Composting','Precautions','Environmental impact','Reduce it','Where to take it']
const sources=['Household','Industrial','Agricultural','Sewage','Drainage','Roadside garbage','Construction','Electronic','Medical','Organic','Other']
type Item={text:string;m:number;confidence:string}

function detect(text:string):Item[]{
 return text.toLowerCase().split(/[,;.\n]+|\band\b/).map(s=>s.trim()).filter(Boolean).flatMap(part=>{
  const found=M.flatMap((r,m)=>new RegExp('\\b(?:'+r[1]+')\\b').test(part)?[m]:[])
  if(!found.length)return [{text:part,m:-1,confidence:'Not recognised'}]
  return found.map(m=>({text:part,m,confidence:found.length>1||/pieces|stuff|waste|bags?/.test(part)?'Medium':'High'}))
 })
}
function WasteCheck(){
 const [text,setText]=useState(''),[source,setSource]=useState(''),[items,setItems]=useState<Item[]|null>(null)
 return <div className="page narrow"><div className="pageTitle"><div><h1>Identify your waste</h1><p>Describe several items at once, then confirm or correct each match.</p></div></div>
  <form className="panel stack" onSubmit={e=>{e.preventDefault();setItems(detect(text))}}>
   <label>Where is the waste from?<select value={source} onChange={e=>setSource(e.target.value)}><option value="">Not specified</option>{sources.map(s=><option key={s}>{s}</option>)}</select></label>
   {['Industrial','Sewage','Drainage','Medical'].includes(source)&&<div className="warning">This waste may be hazardous. Do not handle it; contact your municipal or authorised service.</div>}
   <label>Describe the waste<textarea required rows={4} maxLength={600} value={text} onChange={e=>{setText(e.target.value);setItems(null)}} placeholder="I have plastic bottles, food leftovers, cardboard and glass pieces"/></label>
   <button className="btn" type="submit">Identify materials</button>
  </form>
  <div aria-live="polite">{items?.map((it,i)=>{const r=M[it.m];return <section className="panel stack wasteCard" key={i}>
   <div className="row between"><h3>{r?r[0]:'Unknown item'}</h3><small>Confidence: {it.confidence}</small></div>
   <small>From “{it.text}”</small>
   <label>Correct the material<select value={it.m} onChange={e=>setItems(items.map((x,j)=>j===i?{...x,m:Number(e.target.value),confidence:'Confirmed by you'}:x))}><option value={-1}>Not sure</option>{M.map((x,n)=><option key={x[0]} value={n}>{x[0]}</option>)}</select></label>
   {r&&<><dl className="facts">{labels.map((l,n)=><div key={l}><dt>{l}</dt><dd>{r[n+2]}</dd></div>)}<div><dt>Food waste?</dt><dd>{r[0]==='Food waste'?'Yes':'No'}</dd></div></dl>
    <a className="text" href={'/reports/new?type='+encodeURIComponent(r[2])}>Report this waste →</a></>}
  </section>})}</div>
  {items&&<small>General guidance only. Check what your local collection service accepts.</small>}
 </div>
}
function About(){
 return <div className="page narrow"><div className="pageTitle"><div><h1>About CanopyLoop</h1><p>Every action towards proper waste management makes our planet greener.</p></div></div>
  <div className="panel stack"><p>CanopyLoop helps people report public waste, follow its collection and learn how to sort what they throw away.</p>
  <h3>Why it matters</h3><p>Poorly managed waste can block drains, pollute soil and water, and harm people and wildlife. Sorting at source makes reuse, recycling and composting easier.</p>
  <a className="text" href="/waste-check">Identify your waste →</a></div></div>
}
export const extraNav=[['Identify items','/waste-check'],['About','/about']]
export const extraScreens:Record<string,React.ReactNode>={'/waste-check':<WasteCheck/>,'/about':<About/>}
