/**
 * One-time, idempotent catalog-photo repair and private draft import.
 * Defaults to read-only. Run with existing authorised store configuration:
 *   node --env-file=.env scripts/import-product-catalog.mjs
 *   node --env-file=.env scripts/import-product-catalog.mjs --apply
 *   node scripts/import-product-catalog.mjs --self-test
 * Only products and the existing products ID counter are touched.
 * Prices / stock of existing products never change. New products stay hidden,
 * unavailable, and require merchant confirmation of reference price and stock.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoClient, BSON } from 'mongodb'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = 'Sri-Incense-15-Product-Photoshoot-Sets (2026-12-17)'
const photo = (slug) => '/images/products/' + slug + '-02-photoshoot.jpg'
const normal = (value) => String(value ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right)
const owns = (object, key) => Object.hasOwn(object, key)
const confirmed = [
  [1, 'Javathu', 'javathu', ['JAVATHU Divine Fragrance', 'Javvadhu', 'Javvathu']],
  [2, 'Jasmine', 'jasmine', ['JASMINE Divine Fragrance']],
  [4, 'Lavender', 'lavender', ['LAVENDER Divine Fragrance']],
  [5, 'Screw Pine', 'thalampoo', ['THALAMPOO Divine Fragrance', 'Thalampoo', 'Screw Pine']],
  [6, 'Rose', 'rose', ['ROSE Divine Fragrance']],
  [7, 'Sandal', 'sandal', ['SANDAL Divine Fragrance', 'Sandalwood']],
]
const drafts = [
  { name: 'CHAMPA Divine Fragrance', slug: 'champa', subcategory: 'Floral', price: 20, mrp: 20, aliases: ['Champa', 'Champa Agarbathi', 'Champaka'] },
  { name: 'SAMBARANI Divine Fragrance', slug: 'sambarani', subcategory: 'Sambrani', price: 20, mrp: 20, aliases: ['Sambarani', 'Sambrani', 'Sambirani', 'Sambrani Divine Fragrance'], ambiguous: ['Sacred Resin'] },
  { name: 'CHADHANA RAAJAA Agarbathi', slug: 'chandana-raaja', subcategory: 'Sandal', price: 60, mrp: 70, aliases: ['Chandana Raaja', 'Chandana Raja', 'Chadhana Raajaa', 'Chandhana Raja', 'Chandana Raaja Agarbathi'] },
  { name: 'Raja Parimala Champa', slug: 'raja-parimala-champa', subcategory: 'Floral', price: 60, mrp: 70, aliases: ['Raja Parimala Champa Agarbathi', 'Raja Parimala'] },
  { name: 'Sugandha Divya - gandha', slug: 'divya-gandha', subcategory: 'Traditional', price: 60, mrp: 70, aliases: ['Divya Gandha', 'Sugandha Divya Gandha Agarbathi', 'Divya Gandha Agarbathi'] },
  { name: 'CHANDANMALA', slug: 'chandan', subcategory: 'Sandal', price: 100, mrp: 100, weight: '180 g Jar', aliases: ['Chandan', 'Chandanmala Jar', 'Chandanmala 180g', 'Chandanmala Agarbathi', 'Chandan Sandalwood Incense'] },
  { name: 'Sakthi', slug: 'sakthi', subcategory: 'Fancy', price: 60, mrp: 70, aliases: ['Shakti', 'Sakthi Agarbathi', 'Shakti Agarbathi'] },
  { name: 'Mukthi', slug: 'mukthi', subcategory: 'Fancy', price: 60, mrp: 70, aliases: ['Mukti', 'Mukthi Agarbathi', 'Mukti Agarbathi'] },
  { name: 'Divine Fragrance Collections', slug: 'divine-fragrance-collections', category: 'Combos', subcategory: 'Gift Combos', price: 150, mrp: 210, aliases: ['Divine Fragrance Collection', 'Divine Collection', 'Divine Fragrance Collections Box'], ambiguous: ['Complete Pooja Collection', 'gift', 'Gift Box', 'DIVINE GIFT HAMPER'] },
]

const catalogFields = [
  '_id', 'id', 'name', 'category', 'subcategory', 'price', 'mrp', 'stock', 'status',
  'sales', 'rating', 'ratingCount', 'image', 'images', 'description', 'benefits',
  'fragranceNotes', 'burnTime', 'weight', 'numberOfSticks', 'keywords', 'visible',
  'showOnHomepage', 'sortOrder', 'isBestSeller', 'catalogImport',
]
const projection = Object.fromEntries(catalogFields.map((key) => [key, 1]))
const catalogState = (rows) => rows.map((row) => ({
  id: row._id, name: row.name, image: row.image, images: row.images,
})).sort((a,b) => String(a.id).localeCompare(String(b.id)))
const imageState = (row) => {
  const result = {}
  for (const key of ['image', 'images']) {
    result[key] = owns(row, key) ? { $eq: row[key], $exists: true } : { $exists: false }
  }
  return result
}
const matchedByPhoto = (row, slug) => [row.image, ...(Array.isArray(row.images) ? row.images : [])].some(
  (url) => typeof url === 'string' && (url === photo(slug) || url === '/images/main-images/' + slug + '-02-photoshoot.jpg')
)
function isRelated(row, name, aliases, slug) {
  const names = new Set([name, ...aliases].map(normal))
  return names.has(normal(row.name)) || matchedByPhoto(row, slug)
}
function buildPlan(rows) {
  const updates = [], inserts = [], skips = []
  for (const [id, name, slug, aliases] of confirmed) {
    const row = rows.find((item) => item._id === id)
    if (!row || normal(row.name) !== normal(name) || (owns(row, 'id') && row.id !== id)) {
      skips.push({ name, reason: 'Expected ID/name identity not present; inspect manually', id })
      continue
    }
    const matches = rows.filter((item) => item._id !== id && isRelated(item, name, aliases, slug))
    if (matches.length > 0) {
      skips.push({ name, id, reason: 'Similar record already exists; inspect manually', related: matches.map(({_id, name}) => ({id:_id,name})) })
      continue
    }
    const image = photo(slug)
    if (row.image === image && same(row.images, [image])) {
      skips.push({ name, id, reason: 'Already correct; no change' })
      continue
    }
    updates.push({ id, name: row.name, image, previous: imageState(row) })
  }
  for (const item of drafts) {
    const duplicate = rows.filter((row) => isRelated(row, item.name, item.aliases, item.slug))
    const ambiguous = rows.filter((row) => (item.ambiguous ?? []).map(normal).includes(normal(row.name)))
    if (duplicate.length || ambiguous.length) {
      skips.push({
        name: item.name,
        reason: duplicate.length ? 'Already represented by known name/photo; no new record' : 'Potential existing generic/ambiguous SKU; inspect before creating duplicate',
        related: [...duplicate, ...ambiguous].map(({_id,name}) => ({id:_id,name})),
      })
      continue
    }
    const image = photo(item.slug)
    inserts.push({
      name: item.name, category: item.category ?? 'Agarbathis', subcategory: item.subcategory,
      price: '₹' + item.price, mrp: '₹' + item.mrp,
      stock: 0, status: 'Out of Stock', sales: 0, rating: 0,
      visible: false, showOnHomepage: false, isBestSeller: false,
      image, images: [image], ...(item.weight ? { weight: item.weight } : {}),
      catalogImport: { source, priceNeedsConfirmation: true, stockNeedsConfirmation: true },
    })
  }
  return { updates, inserts, skips }
}
function safeSummary(plan) {
  return {
    photoUpdates: plan.updates.map(({id,name,image}) => ({id,name,image})),
    hiddenDrafts: plan.inserts.map(({name,price,mrp,stock,visible,status,image}) => ({name,price,mrp,stock,visible,status,image})),
    skipped: plan.skips,
  }
}
function verifyAssets() {
  for (const slug of [...confirmed.map((row) => row[2]), ...drafts.map((row) => row.slug)]) {
    const asset = path.join(root, 'public', photo(slug).slice(1))
    const fd = fs.openSync(asset, 'r')
    try {
      const header = Buffer.alloc(3)
      assert.equal(fs.readSync(fd, header, 0, 3, 0), 3)
      assert.deepEqual([...header], [255,216,255], 'Not a JPEG: ' + slug)
      assert.ok(fs.fstatSync(fd).size > 1000, 'Empty image: ' + slug)
    } finally { fs.closeSync(fd) }
  }
}
function safeBackup(dbName, rows, counter, plan, directory) {
  // Only allow-listed catalog fields and the catalog ID sequence are exported.
  // No credentials or users/orders/customer data; no backup inside the checkout.
  const dir = path.resolve(directory)
  const relative = path.relative(root, dir)
  if (relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) {
    throw new Error('Backup directory must be outside the repository')
  }
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const actual = fs.realpathSync(dir)
  const actualRelative = path.relative(fs.realpathSync(root), actual)
  if (actualRelative === '' || (!actualRelative.startsWith('..' + path.sep) && actualRelative !== '..' && !path.isAbsolute(actualRelative))) {
    throw new Error('Resolved backup directory must be outside the repository')
  }
  const file = path.join(actual, 'fragrance-catalog-' + new Date().toISOString().replace(/[:.]/g,'-') + '-' + process.pid + '.json')
  const data = {
    createdAt: new Date().toISOString(), database: dbName, source,
    products: rows.map(row => Object.fromEntries(catalogFields.filter(key => owns(row,key)).map(key => [key,row[key]]))),
    counter: counter ? { _id: counter._id, seq: counter.seq } : null,
    plan: safeSummary(plan),
    rollbackNote: 'Restore only image/images for modified IDs if current values still equal import values; remove inserted draft IDs only if still unchanged with no orders. Do not reset live prices/stock or rewind counter.',
  }
  fs.writeFileSync(file, BSON.EJSON.stringify(data, {relaxed:false}), {flag:'wx',mode:0o600})
  // Confirm the on-disk copy before any write.
  const check = BSON.EJSON.parse(fs.readFileSync(file,'utf8'), {relaxed:false})
  assert.equal(check.products.length, rows.length)
  return file
}
async function applyPlan(products, counters, plan, session, hooks = {}) {
  const patched = [], inserted = []
  for (const update of plan.updates) {
    await hooks.beforeWrite?.()
    const res = await products.updateOne(
      {_id:update.id, name:update.name, ...update.previous},
      {$set:{image:update.image,images:[update.image]}},
      {session},
    )
    if (res.matchedCount !== 1) throw new Error('Catalog changed for product ' + update.id + '; stopped safely')
    patched.push(update.id)
    await hooks.afterWrite?.({event:'photo-updated',id:update.id,name:update.name,image:update.image})
  }
  for (const draft of plan.inserts) {
    await hooks.beforeWrite?.()
    if (hooks.recheckDraft && !(await hooks.recheckDraft(draft))) {
      await hooks.afterWrite?.({event:'draft-skipped',name:draft.name,reason:'A similar product appeared before insert'})
      continue
    }
    // Use existing API's ID allocation sequence, never reusing IDs.
    const last = await products.findOne({}, {projection:{_id:1},sort:{_id:-1},session})
    if (last && (!Number.isSafeInteger(last._id) || last._id < 0)) throw new Error('Unexpected product ID type; stopped safely')
    const counter = await counters.findOneAndUpdate(
      {_id:'products'},
      [{$set:{seq:{$add:[{$max:['$seq',last?._id ?? 0]},1]}}}],
      {upsert:true,returnDocument:'after',session},
    )
    if (!Number.isSafeInteger(counter?.seq) || counter.seq < 1) throw new Error('Unsafe generated ID; stopped safely')
    const id = counter.seq
    await products.insertOne({...draft,_id:id,id},{session})
    inserted.push({id,name:draft.name})
    await hooks.afterWrite?.({event:'hidden-draft-added',id,name:draft.name,image:draft.image})
  }
  return {patched,inserted}
}
async function selfTest() {
  // Pure synthetic fixture: never starts a DB client or uses .env.
  verifyAssets()
  const rows = confirmed.map(([id,name]) => ({_id:id,id,name,price:'₹123',stock:200,description:'keep',images:['old']}))
  rows.push({_id:8,id:8,name:'Sacred Resin'}, {_id:999,id:999,name:'Complete Pooja Collection'}, {_id:1000,id:1000,name:'SPECIAL FLORAL'}, {_id:1001,id:1001,name:'gift'})
  const before = JSON.stringify(rows)
  const plan = buildPlan(rows)
  assert.equal(JSON.stringify(rows),before)
  assert.equal(plan.updates.length,6)
  assert.equal(plan.inserts.length,7)
  assert.ok(plan.inserts.every(d => d.stock === 0 && d.visible === false && d.status === 'Out of Stock' && d.catalogImport.stockNeedsConfirmation && d.catalogImport.priceNeedsConfirmation))
  assert.ok(plan.skips.some(d => d.name === 'SAMBARANI Divine Fragrance' && d.related[0].id === 8))
  assert.ok(plan.skips.some(d => d.name === 'Divine Fragrance Collections'))
  const next = structuredClone(rows)
  let seq = 1001
  const writes = []
  const fakeProducts = {
    async updateOne(filter, op) {
      assert.deepEqual(Object.keys(op),['$set'])
      assert.deepEqual(Object.keys(op.$set).sort(),['image','images'])
      const match = next.find(r=>r._id===filter._id && r.name===filter.name)
      assert.ok(match)
      for(const key of ['image','images']){
        if(filter[key].$exists === false) assert.ok(!owns(match,key))
        else assert.deepEqual(filter[key].$eq,match[key])
      }
      Object.assign(match,op.$set)
      writes.push({type:'photo',id:match._id})
      return {matchedCount:1}
    },
    async findOne(){return {_id:Math.max(...next.map(x=>x._id))}},
    async insertOne(doc){assert.ok(!next.some(x=>x._id===doc._id));next.push(doc);writes.push({type:'insert',id:doc._id});return {insertedId:doc._id}},
  }
  const fakeCounters = {async findOneAndUpdate(filter,op){assert.deepEqual(filter,{_id:'products'});assert.ok(op[0].$set.seq.$add);return {seq:++seq}}}
  const res = await applyPlan(fakeProducts,fakeCounters,plan,null)
  assert.equal(res.patched.length,6)
  assert.equal(res.inserted.length,7)
  assert.equal(writes.length,13)
  for(const r of rows){
    const n = next.find(x=>x._id===r._id)
    const omitPhotos = ({image:unused1,images:unused2,...rest})=>rest
    assert.deepEqual(omitPhotos(n),omitPhotos(r))
  }
  const repeat = buildPlan(next)
  assert.equal(repeat.updates.length,0)
  assert.equal(repeat.inserts.length,0)
  const changed = structuredClone(rows)
  changed[0].name = 'Unrelated'
  assert.ok(!buildPlan(changed).updates.some(x=>x.id===1))
  const duplicate = [...rows,{_id:222,id:222,name:'Champa Agarbathi'}]
  assert.ok(!buildPlan(duplicate).inserts.some(x=>x.name==='CHAMPA Divine Fragrance'))
  const duplicateExisting = [...rows,{_id:223,id:223,name:'Jasmine Divine Fragrance'}]
  assert.ok(!buildPlan(duplicateExisting).updates.some(x=>x.id===2))
  await assert.rejects(()=>applyPlan({updateOne: async()=>({matchedCount:0})},fakeCounters,plan,null),/stopped safely/)
  console.log('PASS: 15 JPEG headers; 6 photo-only patches; 7 hidden drafts; ambiguous duplicates skipped; unchanged non-photo fields; rerun no-op; guarded ID/name and duplicate checks; CAS conflict refused.')
}
async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) {
    if(args.length !== 1) throw new Error('Use --self-test alone')
    return selfTest()
  }
  const apply = args.includes('--apply')
  const backupFlag = args.find(a=>a.startsWith('--backup-dir='))
  if (args.some(a=>a !== '--apply' && !a.startsWith('--backup-dir='))) throw new Error('Unknown argument')
  if (args.filter(a=>a==='--apply').length > 1 || args.filter(a=>a.startsWith('--backup-dir=')).length > 1) throw new Error('Duplicate argument')
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing; supply existing authorised store configuration')
  verifyAssets()
  const dbName = process.env.MONGODB_DB || 'shrifragrance'
  const client = new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000})
  try{
    await client.connect()
    const db = client.db(dbName)
    const products = db.collection('products'), counters = db.collection('counters')
    const rows = await products.find({}, {projection}).toArray()
    if(rows.length===0) throw new Error('Refusing empty catalog; choose the correct store DB')
    const plan = buildPlan(rows)
    console.log(JSON.stringify({mode:apply?'apply':'dry-run (read only)',database:dbName,...safeSummary(plan)},null,2))
    if(!apply || (!plan.updates.length && !plan.inserts.length)) return
    if (rows.length + plan.inserts.length > 500) throw new Error('Catalog product limit would be exceeded')
    // Strictly require known live identities in apply mode. No accidental writes
    // to an unrelated database or catalog with replaced/reused legacy IDs.
    for(const [id,name] of confirmed){
      const row=rows.find(r=>r._id===id)
      if(!row || normal(row.name)!==normal(name)) throw new Error('Expected store identity missing for ID '+id+'; no write')
    }
    const counter = await counters.findOne({_id:'products'},{projection:{_id:1,seq:1}})
    const dir = backupFlag ? backupFlag.slice('--backup-dir='.length) : path.join(process.env.LOCALAPPDATA || os.homedir(),'Shailog','Fragrance','catalog-backups')
    if(!dir) throw new Error('Backup directory is missing')
    const backup = safeBackup(dbName,rows,counter,plan,dir)
    console.log('Verified catalog-only backup: '+backup)
    // Standalone MongoDB and replica sets both work. A short-lived lease on
    // the existing counter prevents competing import runs, not normal admin
    // ID allocation. Each photo patch is compare-and-set; draft inserts have
    // a fresh duplicate recheck and atomic ID counter. There is intentionally
    // no bulk rollback, which could overwrite concurrent admin/order changes.
    const journal = backup.replace(/\.json$/, '.progress.jsonl')
    const report = (event) => {
      fs.appendFileSync(journal, JSON.stringify({time:new Date().toISOString(),...event}) + '\n', {mode:0o600,flush:true})
      console.log(JSON.stringify(event))
    }
    report({event:'backup-verified',database:dbName})
    const token = randomUUID()
    const leaseMs = 10 * 60 * 1000
    const leaseUntil = () => new Date(Date.now() + leaseMs)
    const now = new Date()
    let leased = false, result
    const refresh = async () => {
      const res = await counters.updateOne({_id:'products','catalogImportLease.token':token,'catalogImportLease.expiresAt':{$gt:new Date()}},{$set:{'catalogImportLease.expiresAt':leaseUntil()}})
      if(res.matchedCount!==1) throw new Error('Import lease expired or changed; stopped safely')
    }
    try {
      let locked
      try{
        locked = await counters.findOneAndUpdate(
          {_id:'products',$or:[{catalogImportLease:{$exists:false}},{'catalogImportLease.expiresAt':{$lte:now}}]},
          {$set:{catalogImportLease:{token,expiresAt:leaseUntil()}}},
          {upsert:true,returnDocument:'after'},
        )
      }catch(error){
        if(error?.code===11000) throw new Error('Another catalog import holds a lease; rerun later')
        throw error
      }
      if(locked?.catalogImportLease?.token!==token) throw new Error('Could not secure import lease')
      leased=true
      report({event:'lease-acquired'})
      const fresh = await products.find({}, {projection}).toArray()
      const freshCounter = await counters.findOne({_id:'products'},{projection:{_id:1,seq:1}})
      // An absent counter can be created by the lease; sequence remains absent.
      const seqBefore = counter?.seq ?? null, seqNow = freshCounter?.seq ?? null
      if(!same(catalogState(fresh),catalogState(rows)) || !same(seqNow,seqBefore)) throw new Error('Catalog or ID sequence changed since backup; rerun dry-run')
      result = await applyPlan(products,counters,plan,undefined,{
        beforeWrite:refresh,
        recheckDraft:async(draft)=>{
          const latest = await products.find({}, {projection}).toArray()
          return buildPlan(latest).inserts.some(item=>item.name===draft.name)
        },
        afterWrite:report,
      })
      report({event:'writes-finished',...result})
    }catch(error){
      // Keep the exact successful progress from prior steps; rerun sees the
      // existing product names and photo URLs. Never revert a live edit.
      report({event:'stopped',message:'Import interrupted; any prior verified changes remain. Re-run dry-run to inspect remaining work.'})
      throw error
    }finally{
      if(leased){
        const released = await counters.updateOne({_id:'products','catalogImportLease.token':token},{$unset:{catalogImportLease:''}})
        report({event:'lease-released',matched:released.matchedCount})
      }
    }
    // Reopen every changed record. If verification fails, do not report success.
    for(const update of plan.updates){
      const row=await products.findOne({_id:update.id},{projection})
      if(!row || row.name!==update.name || row.image!==update.image || !same(row.images,[update.image])) throw new Error('Post-commit photo verification failed for '+update.id)
    }
    for(const inserted of result.inserted){
      const row=await products.findOne({_id:inserted.id},{projection})
      const expected=plan.inserts.find(x=>x.name===inserted.name)
      if(!row || !expected || row.visible!==false || row.stock!==0 || row.status!=='Out of Stock' || row.image!==expected.image || row.price!==expected.price || row.mrp!==expected.mrp || row.name!==expected.name || !same(row.images,expected.images)) throw new Error('Post-commit draft verification failed for '+inserted.id)
    }
    report({event:'post-write-verified',verified:true,...result})
    console.log(JSON.stringify({verified:true,...result},null,2))
  } finally { await client.close() }
}
main().catch(error=>{
  // Do not print connection strings, credentials, image blobs, or raw driver
  // errors; operator can inspect local logs if needed.
  const message=String(error?.message ?? error).replace(/mongodb(?:\+srv)?:\/\/[^\s"']+/gi,'[connection redacted]').slice(0,500)
  console.error('Catalog import stopped:',message)
  process.exitCode=1
})
