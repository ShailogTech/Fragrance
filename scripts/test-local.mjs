// Runs tests/*.test.mjs against the production build and a throwaway database.
//
//   npm run build && npm test                     every test
//   npm test -- tests/orders.test.mjs             one file
//   npm test -- --test-name-pattern="oversell"    tests by name
//
// Needs MongoDB on this machine (MONGODB_URI in .env or the environment). The
// database is created for the run and dropped afterwards; any other host is
// refused, so tests can never touch a real store.

import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync } from 'node:fs'
import { createServer } from 'node:net'
import { MongoClient } from 'mongodb'

if (existsSync('.env')) process.loadEnvFile('.env')
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017'
if (!/^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(uri)) {
  console.error('Tests only run against MongoDB on this machine. Set MONGODB_URI=mongodb://127.0.0.1:<port>.')
  process.exit(1)
}
const distDir = process.env.NEXT_DIST_DIR || '.next'
if (!existsSync(`${distDir}/BUILD_ID`)) {
  console.error(`No production build in ${distDir}. Run "npm run build" first.`)
  process.exit(1)
}

const port = await new Promise((resolve) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address()
    probe.close(() => resolve(port))
  })
})
const env = {
  ...process.env,
  NODE_ENV: 'production',
  MONGODB_URI: uri,
  MONGODB_DB: `shri_test_${process.pid}`,
  AUTH_SECRET: randomBytes(32).toString('hex'),
  ADMIN_EMAILS: 'admin@example.test,second-admin@example.test',
  PAYMENT_PROVIDER: 'mock',
  LOCAL_PREVIEW: '1',
  SHIPPING_PROVIDER: '',
  // Made up for this run; seeds the admin and every test customer.
  TEST_PASSWORD: `t1${randomBytes(12).toString('hex')}`,
  TEST_BASE_URL: `http://127.0.0.1:${port}`,
}

const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 3000 }).connect()
const run = (args, options) => spawn(process.execPath, args, { env, ...options })
const server = run(['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], { stdio: ['ignore', 'ignore', 'inherit'] })
let code = 1
try {
  await new Promise((resolve, reject) => {
    run(['scripts/seed-admin.mjs', env.TEST_PASSWORD], { stdio: 'ignore' }).on('exit', (c) => (c ? reject(new Error('admin seed failed')) : resolve()))
  })
  for (let i = 0; ; i++) {
    if (await fetch(`${env.TEST_BASE_URL}/api/products`).then((r) => r.ok, () => false)) break
    if (i > 100 || server.exitCode !== null) throw new Error('The server did not start.')
    await new Promise((r) => setTimeout(r, 200))
  }
  const args = process.argv.slice(2)
  const files = args.some((a) => a.endsWith('.mjs'))
    ? []
    : readdirSync('tests').filter((f) => f.endsWith('.test.mjs')).map((f) => `tests/${f}`)
  code = await new Promise((resolve) => run(['--test', '--test-reporter=spec', ...args, ...files], { stdio: 'inherit' }).on('exit', resolve))
} catch (e) {
  console.error(e.message)
} finally {
  server.kill()
  await client.db(env.MONGODB_DB).dropDatabase()
  await client.close()
}
process.exit(code ?? 1)
