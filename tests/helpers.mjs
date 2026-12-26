import { createHmac, randomBytes } from 'node:crypto'
import { MongoClient } from 'mongodb'

const BASE = process.env.TEST_BASE_URL
if (!BASE) throw new Error('Run the tests with "npm test".')

const client = new MongoClient(process.env.MONGODB_URI)
export const db = client.db(process.env.MONGODB_DB)
export const closeDb = () => client.close()

export const PASSWORD = process.env.TEST_PASSWORD
export const newKey = () => randomBytes(16).toString('hex')

/** A browser-like client: keeps its cookies. */
export function visitor() {
  const jar = new Map()
  return async function call(method, path, body, headers = {}) {
    const res = await fetch(BASE + path, {
      method,
      redirect: 'manual',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(jar.size ? { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    for (const cookie of res.headers.getSetCookie()) {
      const [pair] = cookie.split(';')
      const i = pair.indexOf('=')
      if (/max-age=0/i.test(cookie) || i === pair.length - 1) jar.delete(pair.slice(0, i))
      else jar.set(pair.slice(0, i), pair.slice(i + 1))
    }
    const text = await res.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
    return { status: res.status, data, headers: res.headers }
  }
}

export async function customer() {
  const call = visitor()
  const email = `c-${newKey().slice(0, 10)}@example.test`
  const res = await call('POST', '/api/auth/signup', { email, name: 'Test Customer', password: PASSWORD }, {
    // Each test customer comes from their own address (sign-up is rate limited).
    'CF-Connecting-IP': `192.0.2.${1 + Math.floor(Math.random() * 254)}`,
  })
  if (!res.data.ok) throw new Error(`signup failed: ${JSON.stringify(res.data)}`)
  return Object.assign(call, { email })
}

export async function admin() {
  const call = visitor()
  const res = await call('POST', '/api/auth/admin-login', { email: 'admin@example.test', password: PASSWORD })
  if (!res.data.ok) throw new Error(`admin login failed: ${JSON.stringify(res.data)}`)
  return call
}

/** A private product, so tests that change stock do not affect each other. */
let nextId = 100_000 + (process.pid % 10_000) * 100
export async function product(fields = {}) {
  const id = nextId++
  const doc = { _id: id, id, name: `Test product ${id}`, category: 'Agarbathis', price: '₹600', stock: 10, status: 'Active', sales: 0, rating: 0, visible: true, ...fields }
  await db.collection('products').insertOne(doc)
  return id
}
export const stockOf = async (id) => (await db.collection('products').findOne({ _id: id })).stock

export function orderBody(items, total, extra = {}) {
  return {
    items,
    total,
    customer: { name: 'Test Customer', email: 'c@example.test', phone: '9876543210' },
    shipment: { address: '1 Temple Street', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001', method: 'standard' },
    idempotencyKey: newKey(),
    ...extra,
  }
}

/** Deliver a payment event the way the gateway would. */
export async function webhook(event, { sign = true } = {}) {
  const raw = JSON.stringify({ currency: 'INR', ...event })
  const signature = createHmac('sha256', `mock-payments:${process.env.AUTH_SECRET}`).update(raw).digest('hex')
  return visitor()('POST', '/api/payments/webhook/mock', raw, { 'x-mock-signature': sign ? signature : '00' })
}
