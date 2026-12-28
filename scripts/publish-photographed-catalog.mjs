/** Publish owner-approved photographed products with conservative inventory.
 * Dry run by default. --apply required for database changes. Existing live
 * inventory/price never overwritten; unpublished verified import drafts only.
 * For the 2 unresolved generic-product collisions, a separate explicit
 * --allow-distinct-photographed-skus flag is required on top of --apply.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { BSON, MongoClient } from 'mongodb'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const source='Sri-Incense-15-Product-Photoshoot-Sets (2026-12-17)'
const normal=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'')
const photo=s=>`/images/products/${s}-02-photoshoot.jpg`
const money=n=>`₹${n}`
const known=[[1,'Javathu','javathu'],[2,'Jasmine','jasmine'],[4,'Lavender','lavender'],[5,'Screw Pine','thalampoo'],[6,'Rose','rose'],[7,'Sandal','sandal']]
// Prices: printed package MRP where verified; otherwise approved provisional
// selling price from the prior seed/import. No unverified strike-through MRP.
const specs=[
 {name:'CHAMPA Divine Fragrance',slug:'champa',subcategory:'Floral',price:20,aliases:['Champa','Champa Agarbathi','Champaka']},
 {name:'SAMBARANI Divine Fragrance',slug:'sambarani',subcategory:'Sambrani',price:20,aliases:['Sambarani','Sambrani','Sambirani','Sambrani Divine Fragrance'],ambiguous:['Sacred Resin']},
 {name:'CHADHANA RAAJAA Agarbathi',slug:'chandana-raaja',subcategory:'Sandal',price:60,aliases:['Chandana Raaja','Chandana Raja','Chadhana Raajaa','Chandhana Raja','Chandana Raaja Agarbathi']},
 {name:'Raja Parimala Champa',slug:'raja-parimala-champa',subcategory:'Floral',price:65,printed:'IMG_4626.DNG',aliases:['Raja Parimala Champa Agarbathi','Raja Parimala']},
 {name:'Sugandha Divya - gandha',slug:'divya-gandha',subcategory:'Traditional',price:70,printed:'IMG_4624.DNG',weight:'80 g',aliases:['Divya Gandha','Sugandha Divya Gandha Agarbathi','Divya Gandha Agarbathi']},
 {name:'CHANDANMALA',slug:'chandan',subcategory:'Sandal',price:100,printed:'IMG_4697.DNG',weight:'180 g Jar',aliases:['Chandan','Chandanmala Jar','Chandanmala 180g','Chandanmala Agarbathi','Chandan Sandalwood Incense']},
 {name:'Sakthi',slug:'sakthi',subcategory:'Fancy',price:60,aliases:['Shakti','Sakthi Agarbathi','Shakti Agarbathi']},
 {name:'Mukthi',slug:'mukthi',subcategory:'Fancy',price:60,aliases:['Mukti','Mukthi Agarbathi','Mukti Agarbathi']},
 {name:'Divine Fragrance Collections',slug:'divine-fragrance-collections',category:'Combos',subcategory:'Gift Combos',price:150,aliases:['Divine Fragrance Collection','Divine Collection','Divine Fragrance Collections Box'],ambiguous:['Complete Pooja Collection','gift','Gift Box','DIVINE GIFT HAMPER']},
]
const priorPrices = {champa:[20,20],'chandana-raaja':[60,70],'raja-parimala-champa':[60,70],'divya-gandha':[60,70],chandan:[100,100],sakthi:[60,70],mukthi:[60,70]}
const owns=(o,k)=>Object.hasOwn(o,k)
const eq=(o,k)=>owns(o,k)?{$eq:o[k],$exists:true}:{$exists:false}
const matchName=(r,s)=>[s.name,...s.aliases].map(normal).includes(normal(r.name))
const matchPhoto=(r,s)=>[r.image,...(Array.isArray(r.images)?r.images:[])].some(v=>v===photo(s.slug)||v===`/images/main-images/${s.slug}-02-photoshoot.jpg`)
const idName=r=>({id:r._id,name:r.name})
const visible=r=>r.visible!==false
const integerStock=r=>Number.isSafeInteger(r.stock)&&r.stock>=0
function plan(rows,allowDistinct=false){
 const updates=[],inserts=[],already=[],blocked=[]
 for(const [id,name,slug] of known){const r=rows.find(r=>r._id===id);if(!r||normal(r.name)!==normal(name)||r.image!==photo(slug)||!visible(r))blocked.push({name,reason:'Known live identity/photo missing; stop and inspect'});else already.push({...idName(r),price:r.price,stock:r.stock})}
 for(const s of specs){
  const related=rows.filter(r=>matchName(r,s)||matchPhoto(r,s)), ambiguous=rows.filter(r=>(s.ambiguous??[]).map(normal).includes(normal(r.name)))
  if(related.length>1){blocked.push({name:s.name,reason:'Multiple related rows',related:related.map(idName)});continue}
  if(related.length===1){const r=related[0];if(!matchName(r,s)||!matchPhoto(r,s)||r._id!==r.id){blocked.push({name:s.name,reason:'Name/photo identity mismatch',related:[idName(r)]});continue}
   if(visible(r)){already.push({...idName(r),price:r.price,stock:r.stock});continue}
   if(r.catalogImport?.source!==source){blocked.push({name:s.name,reason:'Hidden record is not the verified import draft; leave untouched',related:[idName(r)]});continue}
   if(!integerStock(r)){blocked.push({name:s.name,reason:'Unexpected stock field; inspect manually',related:[idName(r)]});continue}
   const change={visible:true,showOnHomepage:true}
   if(r.stock===0)change.status='Out of Stock'
   const prior=priorPrices[s.slug]
   // Admin modifications are not overwritten even if old provenance flags remain.
   if(r.catalogImport.priceNeedsConfirmation===true && prior && r.price===money(prior[0]) && r.mrp===money(prior[1])){change.price=money(s.price);change.mrp=money(s.price);change.catalogImport={...r.catalogImport,priceNeedsConfirmation:!s.printed,priceEvidence:s.printed??'owner-approved provisional selling price',publishedVia:'photographed-catalog-v2'}}
   updates.push({id:r._id,name:r.name,previous:Object.fromEntries(['id','visible','showOnHomepage','stock','status','price','mrp','image','images','catalogImport'].map(k=>[k,eq(r,k)])),change,stock:r.stock,price:change.price??r.price,category:r.category})
   continue
  }
  if(ambiguous.length&&!allowDistinct){blocked.push({name:s.name,reason:'Generic existing SKU could be same product. Owner must approve adding a separate unavailable photographed SKU or identify it.',related:ambiguous.map(idName)});continue}
  inserts.push({name:s.name,category:s.category??'Agarbathis',subcategory:s.subcategory,price:money(s.price),mrp:money(s.price),stock:0,status:'Out of Stock',sales:0,rating:0,visible:true,showOnHomepage:true,isBestSeller:false,image:photo(s.slug),images:[photo(s.slug)],...(s.weight?{weight:s.weight}:{}),catalogImport:{source,stockNeedsConfirmation:true,priceNeedsConfirmation:!s.printed,priceEvidence:s.printed??'owner-approved provisional selling price',publishedVia:'photographed-catalog-v2'},slug:s.slug})
 }
 return {updates,inserts,already,blocked}
}
function summary(p){return {existing:p.already,publishDrafts:p.updates.map(({id,name,stock,price,category})=>({id,name,stock,price,category})),newUnavailable:p.inserts.map(({name,price,stock,status})=>({name,price,stock,status})),blocked:p.blocked}}
function verifyAssets(){for(const s of [...known.map(r=>({slug:r[2]})),...specs]){const f=path.join(root,'public',photo(s.slug).slice(1));const bytes=fs.readFileSync(f);assert.ok(bytes.length>1000&&bytes[0]===255&&bytes[1]===216,'Missing confirmed JPEG '+s.slug)}}
const fields=['_id','id','name','category','subcategory','price','mrp','stock','status','visible','showOnHomepage','isBestSeller','image','images','catalogImport','weight','sales','rating','ratingCount','description','benefits','fragranceNotes','burnTime','numberOfSticks','keywords','sortOrder']
function backup(rows,counter,p,dbName){const dir=path.join(os.homedir(),'fragrance-catalog-backups');fs.mkdirSync(dir,{recursive:true,mode:0o700});const resolved=fs.realpathSync(dir), rel=path.relative(fs.realpathSync(root),resolved);if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('Backup must be outside checkout');const file=path.join(resolved,`publish-photographed-${Date.now()}-${process.pid}.json`);fs.writeFileSync(file,BSON.EJSON.stringify({dbName,source,rows,counter,plan:summary(p)},{relaxed:false}),{flag:'wx',mode:0o600});assert.equal(BSON.EJSON.parse(fs.readFileSync(file,'utf8'),{relaxed:false}).rows.length,rows.length);return file}
async function main(){
 const flags=process.argv.slice(2);verifyAssets();if(flags.includes('--self-test')){
  const rows=known.map(([id,name,slug])=>({_id:id,id,name,image:photo(slug),stock:100,price:'₹123',visible:true}));rows.push({_id:8,id:8,name:'Sacred Resin',stock:90,price:'₹499'},{_id:999,id:999,name:'Complete Pooja Collection',stock:60},{_id:1001,id:1001,name:'gift',stock:50});let id=1001;for(const s of specs.filter(s=>!s.ambiguous))rows.push({_id:++id,id,name:s.name,image:photo(s.slug),images:[photo(s.slug)],price:money(priorPrices[s.slug][0]),mrp:money(priorPrices[s.slug][1]),stock:0,status:'Out of Stock',visible:false,catalogImport:{source,priceNeedsConfirmation:true,stockNeedsConfirmation:true}})
  const p=plan(rows);assert.equal(p.already.length,6);assert.equal(p.updates.length,7);assert.equal(p.inserts.length,0);assert.equal(p.blocked.length,2);assert.equal(plan(rows,true).inserts.length,2);assert.ok(plan(rows,true).inserts.every(r=>r.stock===0&&r.status==='Out of Stock'));const r=p.updates.find(x=>x.name==='Raja Parimala Champa');assert.equal(r.price,'₹65');assert.equal(r.change.mrp,'₹65');assert.ok(p.updates.every(r=>!owns(r.change,'stock')));console.log('PASS: exact verified existing SKUs, seven draft updates, two ambiguity blocks, explicit distinct opt-in, noninvented stock and printed/provisional prices.');return
 }
 if(flags.some(f=>!['--apply','--allow-distinct-photographed-skus'].includes(f)))throw Error('Unknown flag');const apply=flags.includes('--apply'),allowDistinct=flags.includes('--allow-distinct-photographed-skus');if(!process.env.MONGODB_URI)throw Error('Set existing authorized database URI');const dbName=process.env.MONGODB_DB||'shrifragrance';const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});try{await client.connect();const db=client.db(dbName),products=db.collection('products'),counters=db.collection('counters');const projection=Object.fromEntries(fields.map(k=>[k,1]));const rows=await products.find({},{projection}).toArray();const p=plan(rows,allowDistinct);console.log(JSON.stringify({mode:apply?'apply':'dry-run read only',database:dbName,...summary(p)},null,2));if(!apply)return;if(p.blocked.some(x=>x.reason==='Known live identity/photo missing; stop and inspect'))throw Error('Wrong catalog; no write');if(p.blocked.length)throw Error('Unresolved catalog ambiguity; no writes. Resolve blockers first.');if(rows.length+p.inserts.length>500)throw Error('Product limit');if(!p.updates.length&&!p.inserts.length){console.log('Verified all photographed products already visible; no writes.');return}const file=backup(rows,await counters.findOne({_id:'products'}),p,dbName);const journal=file+'.journal.jsonl';const log=o=>fs.appendFileSync(journal,JSON.stringify({...o,time:new Date().toISOString()})+'\n',{mode:0o600}); const owner=randomUUID(),locks=db.collection('catalog_operation_locks'),lockId='publish-photographed-catalog-v2',leaseMs=300000; const now=new Date();const acquired=await locks.findOneAndUpdate({_id:lockId,$or:[{expiresAt:{$lte:now}},{expiresAt:{$exists:false}}]},{$set:{owner,expiresAt:new Date(Date.now()+leaseMs)}},{upsert:true,returnDocument:'after'});if(acquired?.owner!==owner)throw Error('Another catalog publication is running'); const renew=async()=>{const r=await locks.updateOne({_id:lockId,owner,expiresAt:{$gt:new Date()}},{$set:{expiresAt:new Date(Date.now()+leaseMs)}});if(r.matchedCount!==1)throw Error('Catalog lease expired; stopped safely')};try{log({event:'lease-acquired'});for(const u of p.updates){await renew();const res=await products.updateOne({_id:u.id,name:u.name,...u.previous},{$set:u.change});if(res.matchedCount!==1)throw Error(`Catalog changed at ${u.id}; stopped; rerun dry-run`);log({event:'published-draft',id:u.id,name:u.name})}for(const d of p.inserts){await renew();const spec=specs.find(s=>s.slug===d.slug);const fresh=await products.find({},{projection:{_id:1,name:1,image:1,images:1}}).toArray();if(fresh.some(r=>matchName(r,spec)||matchPhoto(r,spec)))throw Error('Related product appeared; stopped, rerun dry-run');const last=await products.findOne({},{projection:{_id:1},sort:{_id:-1}});if(last&&!Number.isSafeInteger(last._id))throw Error('Unexpected product id');const counter=await counters.findOneAndUpdate({_id:'products'},[{$set:{seq:{$add:[{$max:['$seq',last?._id??0]},1]}}}],{upsert:true,returnDocument:'after'});if(!Number.isSafeInteger(counter?.seq)||counter.seq<1)throw Error('Invalid new product ID');const {slug,...doc}=d;await products.insertOne({...doc,_id:counter.seq,id:counter.seq});log({event:'new-unavailable',id:counter.seq,name:d.name})}const after=await products.find({},{projection}).toArray();const verified=plan(after,allowDistinct);if(verified.blocked.length||verified.updates.length||verified.inserts.length||verified.already.length!==15)throw Error('Post-write verification incomplete; inspect journal');log({event:'post-write-verified',count:15});console.log(JSON.stringify({applied:true,verified:15,backup:file,journal,updated:p.updates.length,inserted:p.inserts.length}));}finally{await locks.deleteOne({_id:lockId,owner});log({event:'lease-released'})}}finally{await client.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
