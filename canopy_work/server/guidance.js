// Order is deliberate: check hazards before normal materials. Site-specific packs may
// override ordinary advice, but never suppress a safety warning.
const sources={general:'https://www.epa.gov/recycle/how-do-i-recycle-common-recyclables',battery:'https://www.epa.gov/recycle/used-lithium-ion-batteries',special:'https://www.epa.gov/hw/household-hazardous-waste-hhw'}
const rules=[
 ['Hazardous','batteries|battery|lithium|power banks?|powerbanks?','Contact a specialist battery collection service for instructions.','Fire risk. Keep out of regular rubbish and mixed recycling. Do not handle a damaged battery.',sources.battery],
 ['Hazardous','needles?|syringes?|sharps?|medical waste|medicines?|pills?','Ask a local health authority for an approved disposal service.','Do not touch exposed sharps or put them in recycling.',null],
 ['Hazardous','bleach|chemicals?|paints?|solvents?|pesticides?|fluorescent|mercury|motor oil|aerosols?|gas cylinders?|leaking|swollen','Contact your local hazardous waste service.','Do not touch, open, mix or pour out the contents.',sources.special],
 ['Glass','broken glass|shattered glass','Ask your local waste provider about separate broken glass collection.','Cut risk. Avoid handling loose shards.'],
 ['E-Waste','e waste|electronics?|phones?|smartphones?|chargers?|laptops?|computers?|cables?|earphones?|headphones?|televisions?|tv|keyboards?|monitors?','Use an approved electronics take-back program. Keep battery-powered devices out of household bins.'],
 ['Other','plastic bags?|wrappers?|plastic film|chip packets?|styrofoam|coffee cups?|disposable cups?|greasy cardboard|oily cardboard|soiled paper','Check for a dedicated local collection program. Keep these out of mixed recycling unless explicitly accepted.'],
 ['Organic','food|scraps?|peels?|banana[s]?|fruit|vegetables?|leaves|garden waste|coffee grounds|eggshells?|apple[s]?','Separate from packaging. Use a compost or food waste service if it accepts this item.'],
 ['Paper','paper|cardboard|cartons?|magazines?|newspapers?|notebooks?|books?|packaging boxes?','Keep clean and dry. Flatten boxes. Check local acceptance of coated paper and cartons.'],
 ['Glass','glass|glass bottles?|glass jars?','Empty intact bottles and jars and check which colors your glass collection accepts.'],
 ['Plastic','plastic|pet bottles?|water bottles?|shampoo bottles?|milk jugs?','Empty the container and check its plastic code against your local recycling list.'],
 ['Metal','metal|aluminium|aluminum|tin|soda cans?|drink cans?|steel|copper','Empty food and drink cans. Check local collection for other metals.']
]
export const regions={general:{name:'General guidance'},campus:{name:'Sample campus',Organic:'Take accepted food scraps to the dining hall compost station. Remove wrappers first.',Paper:'Place clean, dry paper in the library paper collection box.'}}
export function identify(item,region='general'){
 const words=item.toLowerCase().normalize('NFKC').replace(/[^a-z0-9]+/g,' ').trim()
 const pack=regions[region]||regions.general
 const matches=rules.map(([category,pattern,guidance,warning,source])=>{
  const match=words.match(new RegExp('\\b(?:'+pattern+')\\b'))
  return match&&{category,matched:match[0],guidance:warning?guidance:(pack[category]||guidance),warning,source:source===undefined?sources.general:source}
 }).filter(Boolean)
 const hazards=matches.filter(m=>m.warning)
 const special=matches.find(m=>m.category==='Other')
 const ambiguous=new Set(matches.map(m=>m.category)).size>1
 const result=hazards[0]||special||(!ambiguous&&matches[0])||{category:'Other',matched:null,guidance:'What is it made of, and what did it contain? Try a more specific description or ask your local waste service.'}
 return {...result,warnings:[...new Set(hazards.map(m=>m.warning))],region:pack.name,version:'1.0'}
}
