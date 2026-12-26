// Local preview: production build, private database, made-up accounts, test
// payments. Nothing leaves this machine.
//
//   npm run build && npm run preview        then open http://localhost:3300
//
// Uses the MongoDB at MONGODB_URI (.env) and starts one from local-preview/mongo
// when nothing is listening there. MONGOD points to the program if it is not
// on the PATH.

import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { MongoClient } from 'mongodb'

if (existsSync('.env')) process.loadEnvFile('.env')
const uri = process.env.MONGODB_URI || ''
const local = uri.match(/^mongodb:\/\/(?:localhost|127\.0\.0\.1)(?::(\d+))?\/?$/)
if (!local) {
  console.error('The preview only uses a database on this machine. Set MONGODB_URI=mongodb://127.0.0.1:27117 in .env.')
  process.exit(1)
}
const port = process.env.PORT || '3300'
const connect = () => new MongoClient(uri, { serverSelectionTimeoutMS: 1500 }).connect().then((c) => c.close()).then(() => true, () => false)

function findMongod() {
  if (process.env.MONGOD) return process.env.MONGOD
  const root = 'C:/Program Files/MongoDB/Server'
  const versions = existsSync(root) ? readdirSync(root).sort() : []
  return versions.length ? `${root}/${versions.at(-1)}/bin/mongod.exe` : 'mongod'
}

const children = []
if (!(await connect())) {
  mkdirSync('local-preview/mongo', { recursive: true })
  children.push(spawn(findMongod(), ['--dbpath', 'local-preview/mongo', '--port', local[1] || '27017', '--bind_ip', '127.0.0.1', '--quiet'], { stdio: 'ignore' }).on('error', (e) => console.error(`Could not start MongoDB: ${e.message}`)))
  for (let i = 0; !(await connect()); i++) {
    if (i > 10) process.exit(1)
  }
}

// One made-up password for both preview accounts, kept next to the preview
// database and out of Git.
const passwordFile = 'local-preview/password.txt'
if (!existsSync(passwordFile)) {
  mkdirSync('local-preview', { recursive: true })
  writeFileSync(passwordFile, `preview1-${randomBytes(6).toString('hex')}`)
}
const PASSWORD = readFileSync(passwordFile, 'utf8').trim()
const CUSTOMER = { email: 'customer@example.test', name: 'Preview Customer', password: PASSWORD }
// Its own database and admin address, so a development database stays untouched.
const ADMIN = 'admin@example.test'
const env = {
  ...process.env,
  MONGODB_DB: 'shri_preview',
  ADMIN_EMAILS: ADMIN,
  AUTH_SECRET: process.env.AUTH_SECRET || randomBytes(32).toString('hex'),
  PAYMENT_PROVIDER: 'mock',
  LOCAL_PREVIEW: '1',
  SHIPPING_PROVIDER: '',
}
spawnSync(process.execPath, ['scripts/seed-admin.mjs', PASSWORD], { stdio: ['ignore', 'ignore', 'inherit'], env })

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', port], {
  stdio: 'inherit',
  env,
})
children.push(server)
const stop = () => children.reverse().forEach((c) => c.kill())
process.on('SIGINT', stop).on('SIGTERM', stop)
server.on('exit', () => {
  stop()
  process.exit()
})

const base = `http://127.0.0.1:${port}`
while (!(await fetch(`${base}/api/health`).then(() => true, () => false))) await new Promise((r) => setTimeout(r, 200))
await fetch(`${base}/api/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(CUSTOMER) })
console.log(`
Store     http://localhost:${port}
Admin     http://localhost:${port}/admin   ${ADMIN}
Customer  ${CUSTOMER.email}
Password  ${PASSWORD}   (both accounts)
Stop with Ctrl+C.
`)
