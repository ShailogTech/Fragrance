import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { after, test } from 'node:test'
import { PASSWORD, admin, closeDb, customer, db, orderBody, product, visitor } from './helpers.mjs'

after(closeDb)

test('customers cannot see or change each other’s orders', async () => {
  const [alice, bob] = await Promise.all([customer(), customer()])
  const id = await product()
  const { data } = await alice('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  const path = `/api/orders/${data.order.id}`
  assert.equal((await alice('GET', path)).status, 200)
  for (const res of [
    await bob('GET', path),
    await bob('PATCH', path, { status: 'Cancelled' }),
    await bob('GET', `${path}/tracking`),
    await bob('POST', '/api/payments/mock', { orderId: data.order.id, outcome: 'paid' }),
  ]) assert.ok([403, 404].includes(res.status), String(res.status))
  assert.equal((await bob('GET', '/api/orders')).data.orders.length, 0)
  assert.equal((await visitor()('GET', path)).status, 401)
})

test('admin APIs refuse customers and guests', async () => {
  const [me, boss, guest] = [await customer(), await admin(), visitor()]
  const reads = ['/api/orders?all=1', '/api/products?scope=admin', '/api/admin/settings', '/api/admin/customers', '/api/admin/coupons', '/api/admin/categories']
  for (const path of reads) {
    assert.equal((await guest('GET', path)).status, 401, `guest ${path}`)
    assert.equal((await me('GET', path)).status, 403, `customer ${path}`)
    assert.equal((await boss('GET', path)).status, 200, `admin ${path}`)
  }
  for (const [method, path] of [['POST', '/api/products'], ['PATCH', '/api/products'], ['DELETE', '/api/products?id=1']]) {
    assert.equal((await me(method, path, method === 'DELETE' ? undefined : { id: 1, changes: { price: '₹1' } })).status, 403, `${method} ${path}`)
  }
})

test('settings never return secrets', async () => {
  const boss = await admin()
  const response = await boss('GET', '/api/admin/settings')
  assert.equal(response.status, 200)
  assert.equal(response.data.ok, true)
  // Concurrent mail tests may configure SMTP. The boolean hasPassword flag
  // is intentional write-only metadata, never the stored password itself.
  function assertNoSecrets(value) {
    if (!value || typeof value !== 'object') return
    for (const [key, entry] of Object.entries(value)) {
      if (key === 'hasPassword') assert.equal(typeof entry, 'boolean')
      else assert.doesNotMatch(key, /password$|token$/i)
      assertNoSecrets(entry)
    }
  }
  assertNoSecrets(response.data.settings)
})

test('requests from another site are refused', async () => {
  const me = await customer()
  const res = await me('PUT', '/api/cart', { items: [] }, { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' })
  assert.equal(res.status, 403)
})

test('nobody can sign up as the administrator, and logging out ends the session', async () => {
  const res = await visitor()('POST', '/api/auth/signup', { email: 'Admin@example.test', name: 'Not Admin', password: PASSWORD })
  assert.equal(res.data.ok, false)
  const me = await customer()
  await me('POST', '/api/auth/logout')
  assert.equal((await me('GET', '/api/account')).status, 401)
})

test('payments stay off when the visitor is not on this machine', async () => {
  const me = await customer()
  const res = await me('POST', '/api/orders', orderBody([{ id: 1, quantity: 1 }], 600), { 'X-Forwarded-Host': 'shop.example', 'X-Forwarded-Proto': 'https' })
  assert.equal(res.data.ok, false)
})

test('changing the e-mail address cannot be used to look up accounts', async () => {
  const me = await customer()
  const change = (email, currentPassword) => me('PUT', '/api/account', { profile: { email }, currentPassword })
  assert.notEqual((await change('someone@example.test', 'wrong-password')).status, 200)
  const statuses = []
  for (let i = 0; i < 6; i++) statuses.push((await change('admin@example.test', PASSWORD)).status)
  assert.deepEqual(statuses, [409, 409, 409, 409, 409, 429])
})

test('signing out ends that session on the server, and only that one', async () => {
  const phone = await customer()
  const laptop = visitor()
  const res = await laptop('POST', '/api/auth/login', { email: phone.email, password: PASSWORD })
  const copied = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  const replay = () => visitor()('GET', '/api/account', undefined, { Cookie: copied })
  assert.equal((await replay()).status, 200)
  assert.equal((await laptop('POST', '/api/auth/logout')).status, 200)
  assert.equal((await replay()).status, 401)
  // The same signature can be spelled in more than one way.
  const [, value] = copied.match(/shri_session=([^;]+)/)
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  const respelled = value.slice(0, -1) + abc[abc.indexOf(value.at(-1)) ^ 1]
  assert.equal((await visitor()('GET', '/api/account', undefined, { Cookie: `shri_session=${respelled}` })).status, 401)
  assert.equal((await phone('GET', '/api/account')).status, 200)
})

test('oversized and malformed bodies are refused before they are parsed', async () => {
  const [me, boss] = await Promise.all([customer(), admin()])
  const huge = JSON.stringify({ code: 'a '.repeat(1_000_000) })
  for (const [call, method, path] of [
    [visitor(), 'POST', '/api/coupons/validate'],
    [visitor(), 'POST', '/api/auth/forgot-password'],
    [me, 'POST', '/api/orders'],
    [me, 'PATCH', '/api/orders/ORD-TEST1234'],
    [boss, 'POST', '/api/admin/coupons'],
    [boss, 'PUT', '/api/admin/settings'],
  ]) {
    assert.equal((await call(method, path, huge)).status, 413, path)
    for (const bad of ['null', '[]', '{', '"x"']) {
      const { status } = await call(method, path, bad)
      assert.equal(status, 400, `${path} ${bad}`)
    }
  }
  // Without a Content-Length the limit still holds.
  const stream = new Response(huge).body
  const res = await fetch(`${process.env.TEST_BASE_URL}/api/coupons/validate`, { method: 'POST', body: stream, duplex: 'half', headers: { 'Content-Type': 'application/json' } })
  assert.equal(res.status, 413)
})

test('a listed address alone does not make an account the admin', async () => {
  const users = db.collection('users')
  const { passwordHash } = await users.findOne({ email: 'admin@example.test' })
  const email = 'second-admin@example.test'
  const signIn = (path) => visitor()('POST', path, { email, password: PASSWORD })
  try {
    // Neither for a new account nor, as the shop has an admin, for an old one.
    for (const createdAt of [new Date('2027-01-15'), new Date('2026-11-01')]) {
      await users.insertOne({ email, name: 'Second', passwordHash, role: 'customer', createdAt })
      assert.equal((await signIn('/api/auth/admin-login')).status, 401)
      assert.equal((await signIn('/api/auth/login')).data.session.role, 'customer')
      await users.deleteOne({ email })
    }
    const signup = await visitor()('POST', '/api/auth/signup', { email, name: 'Second', password: PASSWORD }, { 'CF-Connecting-IP': '203.0.113.9' })
    assert.equal(signup.status, 409)
  } finally {
    await users.deleteOne({ email })
  }
})

test('a session ends when the role in it no longer fits the account', async () => {
  const me = await customer()
  const users = db.collection('users')
  const { _id, tokenVersion } = await users.findOne({ email: me.email })
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 600
  const sign = (role) => {
    const text = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: String(_id), email: me.email, name: 'x', role, tv: tokenVersion, exp })}`
    return `${text}.${createHmac('sha256', process.env.AUTH_SECRET).update(text).digest('base64url')}`
  }
  const read = (role) => visitor()('GET', '/api/account', undefined, { Cookie: `shri_session=${sign(role)}` })
  assert.equal((await read('customer')).status, 200)
  assert.equal((await read('admin')).status, 401)
})

test('anonymous cross-site analytics writes are refused and same-site traffic is rate limited', async () => {
  const body = { type: 'page_view', visitorId: 'test-visitor', sessionId: 'test-session', path: '/' }
  const headers = { 'User-Agent': 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36', 'X-Forwarded-Host': 'shop.example.test', 'X-Forwarded-Proto': 'https', 'CF-Connecting-IP': '203.0.113.137' }
  assert.equal((await visitor()('POST', '/api/analytics/track', body, { ...headers, Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  const call = visitor()
  for (let i = 0; i < 120; i++) assert.equal((await call('POST', '/api/analytics/track', body, { ...headers, 'Sec-Fetch-Site': 'same-origin' })).status, 202)
  assert.equal((await call('POST', '/api/analytics/track', body, { ...headers, 'Sec-Fetch-Site': 'same-origin' })).status, 429)
})
