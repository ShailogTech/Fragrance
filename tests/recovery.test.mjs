import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import { after, before, test } from 'node:test'
import { admin, closeDb, customer, db, orderBody, PASSWORD, product, visitor, webhook } from './helpers.mjs'

// A mail server on this machine that keeps what it is given. Nothing leaves it.
const mails = []
const smtp = createServer((socket) => {
  let buffer = ''
  let data = null
  const say = (line) => socket.write(`${line}\r\n`)
  say('220 test')
  socket.on('error', () => {})
  socket.on('data', (chunk) => {
    buffer += chunk
    for (let i; (i = buffer.indexOf('\r\n')) >= 0; ) {
      const line = buffer.slice(0, i)
      buffer = buffer.slice(i + 2)
      if (data) {
        if (line !== '.') data.push(line)
        else {
          mails.push(data.join('\n').replace(/=\n/g, '').replace(/=3D/g, '='))
          data = null
          say('250 ok')
        }
      } else if (/^EHLO/i.test(line)) socket.write('250-test\r\n250 AUTH PLAIN\r\n')
      else if (/^AUTH/i.test(line)) say('235 ok')
      else if (/^DATA/i.test(line)) {
        data = []
        say('354 go')
      } else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n')
      else say('250 ok')
    }
  })
})

const secret = randomBytes(12).toString('hex')
let mailPort
before(async () => {
  await new Promise((r) => smtp.listen(0, '127.0.0.1', r))
  mailPort = smtp.address().port
})
after(async () => {
  smtp.close()
  await closeDb()
})

const from = () => ({ 'CF-Connecting-IP': `198.51.100.${1 + Math.floor(Math.random() * 254)}` })
const forgot = (email, headers = from()) => visitor()('POST', '/api/auth/forgot-password', { email }, headers)
const reset = (token, password) => visitor()('POST', '/api/auth/reset-password', { token, password }, from())
const signIn = (email, password) => visitor()('POST', '/api/auth/login', { email, password }, from())
const mailsTo = (email) => mails.filter((m) => new RegExp(`^To: .*${email}`, 'im').test(m))
async function mailTo(email, count = 1) {
  const deadline = Date.now() + 5000
  while (mailsTo(email).length < count && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50))
  return mailsTo(email)[count - 1]
}
const tokenIn = (mail) => mail?.match(/#token=([0-9a-f]{64})/)?.[1]

test('without a mail server the customer is told so', async () => {
  const res = await forgot('someone@example.test')
  assert.equal(res.status, 503)
})

test('the saved mail password never goes to another server', async () => {
  const boss = await admin()
  const email = { smtpHost: '127.0.0.1', smtpPort: mailPort, smtpSecure: false, username: 'shop', password: secret, fromAddress: 'shop@example.test', ownerEmail: 'owner@example.test' }
  assert.equal((await boss('PUT', '/api/admin/settings', { email })).status, 200)
  for (const change of [{ smtpHost: 'other.example.test' }, { smtpPort: mailPort + 1 }, { username: 'x' }]) {
    assert.equal((await boss('PUT', '/api/admin/settings', { email: change })).status, 400, JSON.stringify(change))
  }
  const saved = await boss('PUT', '/api/admin/settings', { email: { ownerEmail: 'owner2@example.test' } })
  assert.equal(saved.status, 200)
  assert.equal(JSON.stringify(saved.data).includes(secret), false)
})

test('a reset link works once and ends every session', async () => {
  const me = await customer()
  assert.equal((await forgot(me.email)).status, 200)
  const mail = await mailTo(me.email)
  const token = tokenIn(mail)
  assert.ok(token)
  assert.match(mail, /https:\/\/[^/\s]+\/reset-password#token=/, 'the configured shop address, not the one of the request')
  const user = await db.collection('users').findOne({ email: me.email })
  assert.equal(JSON.stringify(user).includes(token), false, 'only the hash is stored')
  assert.equal(JSON.stringify((await me('GET', '/api/account')).data).includes('passwordReset'), false)

  const next = `n1${randomBytes(8).toString('hex')}`
  assert.equal((await reset(token, 'short')).status, 400)
  const results = await Promise.all([reset(token, next), reset(token, next)])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400])
  assert.equal((await reset(token, next)).status, 400)
  assert.equal((await me('GET', '/api/account')).status, 401)
  assert.equal((await signIn(me.email, PASSWORD)).status, 401)
  assert.equal((await signIn(me.email, next)).status, 200)
})

test('expired, replaced and made-up links are refused', async () => {
  const me = await customer()
  await forgot(me.email)
  const first = tokenIn(await mailTo(me.email))
  await forgot(me.email)
  const second = tokenIn(await mailTo(me.email, 2))
  assert.equal((await reset(first, PASSWORD)).status, 400, 'replaced')
  await db.collection('users').updateOne({ email: me.email }, { $set: { 'passwordReset.expiresAt': new Date(Date.now() - 1000) } })
  assert.equal((await reset(second, PASSWORD)).status, 400, 'expired')
  for (const token of ['', 'f'.repeat(64), { $ne: null }, null, createHash('sha256').update(second).digest('hex')]) {
    assert.equal((await reset(token, PASSWORD)).status, 400)
  }
})

test('changing the password closes an open reset link', async () => {
  const me = await customer()
  await forgot(me.email)
  const token = tokenIn(await mailTo(me.email))
  assert.equal((await me('POST', '/api/auth/change-password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}9` })).status, 200)
  assert.equal((await reset(token, PASSWORD)).status, 400)
})

test('the answer does not reveal accounts, and the admin gets no link', async () => {
  const me = await customer()
  const nobody = `nobody-${randomBytes(4).toString('hex')}@example.test`
  const answers = [await forgot(me.email), await forgot(nobody), await forgot('admin@example.test')]
  for (const { status, data } of answers) assert.deepEqual([status, data], [200, { ok: true }])
  await mailTo(me.email)
  await new Promise((r) => setTimeout(r, 300))
  assert.equal(mailsTo(nobody).length + mailsTo('admin@example.test').length, 0)
  assert.equal((await db.collection('users').findOne({ email: 'admin@example.test' })).passwordReset, undefined)
  assert.equal((await visitor()('POST', '/api/auth/forgot-password', { email: me.email }, { Origin: 'https://evil.example' })).status, 403)
})

test('one mailbox cannot be flooded', async () => {
  const me = await customer()
  for (let i = 0; i < 6; i++) assert.equal((await forgot(me.email)).status, 200)
  await mailTo(me.email, 3)
  await new Promise((r) => setTimeout(r, 500))
  assert.equal(mailsTo(me.email).length, 3)
})

test('order emails go out only after payment, once', async () => {
  const [me, id] = [await customer(), await product()]
  const address = `buyer-${randomBytes(4).toString('hex')}@example.test`
  const body = orderBody([{ id, quantity: 1 }], 649)
  const { data } = await me('POST', '/api/orders', { ...body, customer: { ...body.customer, email: address } })
  await new Promise((r) => setTimeout(r, 300))
  assert.equal(mailsTo(address).length, 0)
  const event = { orderId: data.order.id, paymentId: 'p1', amountPaise: 64900, outcome: 'paid' }
  await Promise.all([webhook(event), webhook(event)])
  assert.match(await mailTo(address), new RegExp(data.order.id))
  await new Promise((r) => setTimeout(r, 300))
  assert.equal(mailsTo(address).length, 1)
})

test('a reset lifts the block that wrong passwords caused', async () => {
  const me = await customer()
  for (let i = 0; i < 10; i++) await signIn(me.email, `wrong-${i}`)
  assert.equal((await signIn(me.email, PASSWORD)).status, 429)
  await forgot(me.email)
  const next = `n2${randomBytes(8).toString('hex')}`
  assert.equal((await reset(tokenIn(await mailTo(me.email)), next)).status, 200)
  assert.equal((await signIn(me.email, next)).status, 200)
})

test('a customer reset link cannot reset an account after it gains admin privileges', async () => {
  const me = await customer()
  await forgot(me.email)
  const token = tokenIn(await mailTo(me.email))
  assert.ok(token)
  await db.collection('users').updateOne({ email: me.email }, { $set: { role: 'admin' } })
  try {
    assert.equal((await reset(token, `${PASSWORD}9`)).status, 400)
  } finally {
    await db.collection('users').updateOne({ email: me.email }, { $set: { role: 'customer' }, $unset: { passwordReset: '' } })
  }
})
