import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { admin, closeDb, customer, db, orderBody, PASSWORD, product, stockOf, visitor, webhook } from './helpers.mjs'

after(closeDb)
const order = (id) => db.collection('orders').findOne({ _id: id })
const paidEvent = (id, rupees) => ({ orderId: id, paymentId: `pay_${id}`, amountPaise: rupees * 100, outcome: 'paid' })

test('an order waits for payment, then is confirmed once', async () => {
  const me = await customer()
  const id = await product()
  await me('PUT', '/api/cart', { items: [{ id, name: 'x', price: 600, image: '', quantity: 2 }] })
  const { data } = await me('POST', '/api/orders', orderBody([{ id, quantity: 2 }], 1200))
  assert.equal(data.order.status, 'Pending Payment')
  assert.equal(await stockOf(id), 8)

  assert.equal((await webhook(paidEvent(data.order.id, 1200), { sign: false })).status >= 400, true)
  assert.equal((await order(data.order.id)).status, 'Pending Payment')
  await webhook(paidEvent(data.order.id, 1))
  assert.equal((await order(data.order.id)).status, 'Pending Payment', 'a wrong amount must not confirm')

  await Promise.all([1, 2, 3].map(() => webhook(paidEvent(data.order.id, 1200))))
  const saved = await order(data.order.id)
  assert.equal(saved.status, 'Processing')
  assert.equal(saved.paymentInfo.status, 'paid')
  assert.equal(await stockOf(id), 8)
  assert.deepEqual((await me('GET', '/api/cart')).data.items, [])
})

test('the server decides prices, and never charges an unseen total', async () => {
  const me = await customer()
  const id = await product()
  const res = await me('POST', '/api/orders', orderBody([{ id, quantity: 1, price: 1 }], 50))
  assert.equal(res.status, 409)
  assert.equal(res.data.code, 'TOTAL_CHANGED')
  assert.equal(res.data.total, 600)
  assert.equal(await stockOf(id), 10)
})

test('simultaneous buyers cannot oversell', async () => {
  const id = await product({ stock: 3 })
  const buyers = await Promise.all([customer(), customer()])
  const results = await Promise.all([0, 1, 0, 1].map((b) => buyers[b]('POST', '/api/orders', orderBody([{ id, quantity: 2 }], 1200))))
  assert.equal(results.filter((r) => r.data.ok).length, 1)
  for (const r of results.filter((r) => !r.data.ok)) assert.equal(r.data.code, 'OUT_OF_STOCK')
  assert.equal(await stockOf(id), 1)
})

test('a partly unavailable order leaves no stock reserved', async () => {
  const me = await customer()
  const [a, b] = [await product(), await product({ stock: 1 })]
  const res = await me('POST', '/api/orders', orderBody([{ id: a, quantity: 1 }, { id: b, quantity: 2 }], 1800))
  assert.equal(res.data.code, 'OUT_OF_STOCK')
  assert.deepEqual([await stockOf(a), await stockOf(b)], [10, 1])
})

test('double submission creates one order', async () => {
  const me = await customer()
  const id = await product()
  const body = orderBody([{ id, quantity: 1 }], 600)
  const results = await Promise.all([1, 2, 3].map(() => me('POST', '/api/orders', body)))
  assert.equal(new Set(results.map((r) => r.data.order?.id)).size, 1)
  assert.equal(await stockOf(id), 9)
})

test('cancelling returns stock once; a late payment is marked for refund', async () => {
  const me = await customer()
  const id = await product()
  const { data } = await me('POST', '/api/orders', orderBody([{ id, quantity: 4 }], 2400))
  await Promise.all([1, 2].map(() => me('PATCH', `/api/orders/${data.order.id}`, { status: 'Cancelled' })))
  assert.equal(await stockOf(id), 10)
  await webhook(paidEvent(data.order.id, 2400))
  const saved = await order(data.order.id)
  assert.equal(saved.status, 'Cancelled')
  assert.equal(saved.paymentInfo.refundDue, true)
  assert.equal(await stockOf(id), 10)
})

test('order status only moves forward', async () => {
  const [me, boss] = await Promise.all([customer(), admin()])
  const id = await product()
  const { data } = await me('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  const path = `/api/orders/${data.order.id}`
  assert.equal((await boss('PATCH', path, { status: 'Shipped' })).data.ok, false, 'unpaid orders cannot ship')
  await me('POST', '/api/payments/mock', { orderId: data.order.id, outcome: 'paid' })
  assert.equal((await me('PATCH', path, { status: 'Delivered' })).data.ok, false, 'customers may only cancel')
  for (const status of ['Confirmed', 'Shipped', 'Delivered']) {
    const res = await boss('PATCH', path, { status, tracking: { courierName: 'Test', awbCode: 'AWB1' } })
    assert.equal(res.data.ok, true, `${status}: ${JSON.stringify(res.data)}`)
  }
  for (const status of ['Processing', 'Cancelled', 'nonsense']) {
    assert.equal((await boss('PATCH', path, { status })).data.ok, false, status)
  }
})

test('a coupon limit holds under concurrency and is released on cancel', async () => {
  await db.collection('coupons').insertOne({ id: 'c1', code: 'ONCE100', discountType: 'fixed', discountValue: 100, minOrderValue: 0, usageLimit: 1, usedCount: 0, expiresAt: null, active: true })
  const id = await product()
  const buyers = await Promise.all([customer(), customer()])
  const send = (b) => b('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 560, { couponCode: 'once100' }))
  const results = await Promise.all(buyers.map(send))
  assert.equal(results.filter((r) => r.data.ok).length, 1)
  assert.equal(await stockOf(id), 9)
  const winner = results.findIndex((r) => r.data.ok)
  await buyers[winner]('PATCH', `/api/orders/${results[winner].data.order.id}`, { status: 'Cancelled' })
  assert.equal((await db.collection('coupons').findOne({ code: 'ONCE100' })).usedCount, 0)
})

test('hidden products and bad input are refused, small orders allowed', async () => {
  const me = await customer()
  const hidden = await product({ visible: false })
  const cheap = await product({ price: '₹100' })
  const fine = await product()
  assert.equal((await me('POST', '/api/orders', orderBody([{ id: hidden, quantity: 1 }], 600))).data.code, 'ITEM_UNAVAILABLE')
  assert.equal((await me('POST', '/api/orders', orderBody([{ id: cheap, quantity: 1 }], 160))).data.ok, true)
  for (const quantity of [0, -1, 1.5, 1e9, '2; drop']) {
    const res = await me('POST', '/api/orders', orderBody([{ id: fine, quantity }], 600))
    assert.equal(res.data.ok, false, String(quantity))
    assert.ok(res.status < 500, `${quantity} → ${res.status}`)
  }
  assert.equal(await stockOf(fine), 10)
  const listed = (await visitor()('GET', '/api/products')).data.products
  assert.equal(listed.some((p) => p.id === hidden), false)
  assert.equal(listed.some((p) => 'reservations' in p), false)
})

test('an unpaid order expires and its stock returns', async () => {
  const me = await customer()
  const id = await product()
  const { data } = await me('POST', '/api/orders', orderBody([{ id, quantity: 5 }], 3000))
  // Left behind by a crash: reserved an hour ago for an order never saved.
  const orphan = await product({ stock: 7, reservations: [{ orderId: 'ORD-LOST', quantity: 3, at: Date.now() - 3_600_000 }] })
  await db.collection('orders').updateOne({ _id: data.order.id }, { $set: { 'paymentInfo.expiresAt': Date.now() - 1000 } })
  // The sweep runs with normal traffic, at most every 30 seconds.
  const deadline = Date.now() + 40_000
  while ((await order(data.order.id)).status === 'Pending Payment' && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500))
    await me('GET', '/api/orders')
  }
  assert.equal((await order(data.order.id)).status, 'Cancelled')
  assert.equal(await stockOf(id), 10)
  while ((await stockOf(orphan)) !== 10 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  assert.equal(await stockOf(orphan), 10)
})

test('parallel requests cannot get around the limit on unpaid orders', async () => {
  const id = await product({ stock: 50 })
  const buyer = await customer()
  const results = await Promise.all(Array.from({ length: 8 }, () => buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))))
  assert.equal(results.filter((r) => r.data.ok).length, 3)
  assert.equal(await stockOf(id), 47)
})

test('a customer can go on paying for an open order, but not for a closed one', async () => {
  const id = await product()
  const buyer = await customer()
  const body = orderBody([{ id, quantity: 1 }], 600)
  const { data } = await buyer('POST', '/api/orders', body)
  const path = `/api/orders/${data.order.id}`
  const open = await buyer('GET', `${path}/payment`)
  assert.equal(open.status, 200)
  assert.deepEqual(open.data.payment, data.payment)
  assert.equal((await (await customer())('GET', `${path}/payment`)).status, 404)
  await buyer('PATCH', path, { status: 'Cancelled' })
  assert.equal((await buyer('GET', `${path}/payment`)).status, 409)
  assert.equal((await buyer('POST', '/api/orders', body)).data.code, 'ORDER_CLOSED')
})

test('money that does not match the order is kept for review', async () => {
  const id = await product()
  const buyer = await customer()
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  const paid = (paymentId, amountPaise) => webhook({ orderId: data.order.id, paymentId, outcome: 'paid', amountPaise })
  const read = () => db.collection('orders').findOne({ _id: data.order.id })
  await paid('short', 100)
  assert.equal((await read()).status, 'Pending Payment')
  assert.match((await read()).paymentInfo.reviewNotes[0], /short/)
  await paid('full', 60000)
  assert.equal((await read()).status, 'Processing')
  await paid('again', 60000)
  // A later problem must not hide an earlier one.
  const notes = (await read()).paymentInfo.reviewNotes
  assert.equal(notes.length, 2)
  assert.match(notes[1], /again/)

  const path = `/api/orders/${data.order.id}`
  assert.equal((await buyer('PATCH', path, { settle: 'payment', note: notes[1] })).status, 403)
  for (const url of [path, '/api/orders']) {
    assert.equal(/reviewNotes|followUpAt|idempotencyKey/.test(JSON.stringify((await buyer('GET', url)).data)), false, 'internal notes stay inside')
  }
  const boss = await admin()
  assert.equal((await boss('PATCH', path, { settle: 'payment', note: notes[1] })).status, 200)
  await paid('again', 60000)
  assert.deepEqual((await read()).paymentInfo.reviewNotes, [notes[0]], 'a repeated event does not reopen a settled one')
})

test('money in another currency never confirms an order', async () => {
  const id = await product()
  const buyer = await customer()
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  await webhook({ ...paidEvent(data.order.id, 600), currency: 'USD' })
  const saved = await order(data.order.id)
  assert.equal(saved.status, 'Pending Payment')
  assert.match(saved.paymentInfo.reviewNotes[0], /USD/)
})

test('products of a disabled category cannot be ordered', async () => {
  const name = `Closed ${Date.now()}`
  await db.collection('categories').insertOne({ _id: name, name, slug: name, active: false })
  const id = await product({ category: name })
  const res = await (await customer())('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  assert.equal(res.data.code, 'ITEM_UNAVAILABLE')
  assert.equal(await stockOf(id), 10)
})

test('a refund is recorded once, by the shop only', async () => {
  const [buyer, boss, id] = await Promise.all([customer(), admin(), product()])
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  const path = `/api/orders/${data.order.id}`
  const refund = { settle: 'refund', amount: 600, reference: 'REF-1' }
  await webhook(paidEvent(data.order.id, 600))
  assert.equal((await boss('PATCH', path, refund)).status, 409, 'no refund is due yet')
  await buyer('PATCH', path, { status: 'Cancelled' })
  assert.equal((await order(data.order.id)).paymentInfo.refundDue, true)

  assert.equal((await buyer('PATCH', path, refund)).status, 403)
  for (const bad of [{ amount: 601 }, { amount: 0 }, { amount: -1 }, { amount: '600' }, { amount: 1.234 }, { reference: ' ' }]) {
    const res = await boss('PATCH', path, { ...refund, ...bad })
    assert.ok(res.status === 400 || res.status === 409, JSON.stringify(bad))
  }
  const results = await Promise.all([1, 2].map(() => boss('PATCH', path, refund)))
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  const { paymentInfo } = await order(data.order.id)
  assert.equal(paymentInfo.refundDue, false)
  assert.equal(paymentInfo.refund.references[0], 'REF-1')
  await webhook(paidEvent(data.order.id, 600))
  assert.equal((await order(data.order.id)).paymentInfo.refundDue, false, 'a repeated payment event changes nothing')
})

test('a partial refund keeps the rest due unless it is final', async () => {
  const [buyer, boss, id] = await Promise.all([customer(), admin(), product()])
  const cancelled = async () => {
    const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
    await webhook(paidEvent(data.order.id, 600))
    await buyer('PATCH', `/api/orders/${data.order.id}`, { status: 'Cancelled' })
    const send = async (amount, reference, final) => (await boss('PATCH', `/api/orders/${data.order.id}`, { settle: 'refund', amount, reference, final })).status
    return { send, info: async () => (await order(data.order.id)).paymentInfo }
  }
  const a = await cancelled()
  assert.equal(await a.send(100.5, 'A1'), 200)
  assert.equal((await a.info()).refundDue, true)
  assert.equal(await a.send(100.5, 'A1'), 409, 'same reference twice')
  assert.equal(await a.send(601, 'A2'), 409, 'more than was paid')
  assert.equal(await a.send(499.5, '$total'), 200)
  const done = await a.info()
  assert.deepEqual([done.refundDue, done.refund.amount, done.refund.references], [false, 600, ['A1', '$total']])

  const b = await cancelled()
  assert.equal(await b.send(500, 'B1', true), 200)
  assert.deepEqual([(await b.info()).refundDue, (await b.info()).refund.amount], [false, 500])
})

test('a returned parcel makes a refund due and does not restock by itself', async () => {
  const [buyer, boss, id] = await Promise.all([customer(), admin(), product()])
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 2 }], 1200))
  const path = `/api/orders/${data.order.id}`
  await webhook(paidEvent(data.order.id, 1200))
  assert.equal((await boss('PATCH', path, { status: 'Returned' })).status, 409, 'not shipped yet')
  await boss('PATCH', path, { status: 'Shipped' })
  assert.equal((await buyer('PATCH', path, { status: 'Returned' })).status, 403)
  assert.equal((await boss('PATCH', path, { status: 'Returned' })).status, 200)
  assert.equal((await order(data.order.id)).paymentInfo.refundDue, true)
  assert.equal(await stockOf(id), 8)
})

test('an account cannot be deleted while an order is open', async () => {
  const [buyer, id] = await Promise.all([customer(), product()])
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  const remove = () => buyer('DELETE', '/api/account', { password: PASSWORD })
  assert.equal((await remove()).status, 409)
  await webhook(paidEvent(data.order.id, 600))
  assert.equal((await remove()).status, 409, 'paid')
  await buyer('PATCH', `/api/orders/${data.order.id}`, { status: 'Cancelled' })
  assert.equal((await remove()).status, 409, 'refund due')
  await db.collection('orders').updateOne({ _id: data.order.id }, { $set: { 'paymentInfo.refundDue': false } })
  assert.equal((await remove()).status, 200)
})

test('one submission key cannot stand for two different orders', async () => {
  const [buyer, a, b] = await Promise.all([customer(), product(), product()])
  const body = orderBody([{ id: a, quantity: 1 }], 600)
  await buyer('POST', '/api/orders', body)
  for (const change of [{ items: [{ id: b, quantity: 1 }] }, { total: 601 }, { couponCode: 'OTHER' }, { shipment: { ...body.shipment, pincode: '600002' } }]) {
    const res = await buyer('POST', '/api/orders', { ...body, ...change })
    assert.equal(res.data.code, 'ORDER_CHANGED', JSON.stringify(change))
  }
  assert.equal(await stockOf(b), 10)
})

test('a payment can be resumed when the server stopped before opening it', async () => {
  const [buyer, id] = await Promise.all([customer(), product()])
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  await db.collection('orders').updateOne({ _id: data.order.id }, { $unset: { 'paymentInfo.action': '', 'paymentInfo.sessionId': '' } })
  const res = await buyer('GET', `/api/orders/${data.order.id}/payment`)
  assert.equal(res.data.payment.action.type, 'mock')
  assert.ok((await order(data.order.id)).paymentInfo.sessionId)
})

test('renaming a product leaves past orders alone', async () => {
  const [buyer, id] = await Promise.all([customer(), product({ name: 'Bought name' })])
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  await db.collection('products').updateOne({ _id: id }, { $set: { name: 'New name' } })
  assert.equal((await buyer('GET', `/api/orders/${data.order.id}`)).data.order.items[0].name, 'Bought name')
})

test('the admin sees units held by orders, visitors do not', async () => {
  const [buyer, boss, id] = await Promise.all([customer(), admin(), product()])
  await buyer('POST', '/api/orders', orderBody([{ id, quantity: 3 }], 1800))
  const seen = (await boss('GET', '/api/products?scope=admin')).data.products.find((p) => p.id === id)
  assert.deepEqual([seen.stock, seen.held], [7, 3])
  assert.equal((await visitor()('GET', '/api/products')).data.products.some((p) => 'held' in p), false)
})

test('visitors alone release expired orders and unfinished follow-ups run again', async () => {
  const [buyer, id] = await Promise.all([customer(), product({ stock: 2 })])
  const lost = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  await webhook(paidEvent(lost.data.order.id, 600))
  const { data } = await buyer('POST', '/api/orders', orderBody([{ id, quantity: 1 }], 600))
  const settled = Date.now() + 5000
  while ((await order(lost.data.order.id)).followUpAt && Date.now() < settled) await new Promise((r) => setTimeout(r, 100))
  await db.collection('activity_log').deleteMany({ ref: `order:${lost.data.order.id}` })
  await db.collection('orders').updateOne({ _id: lost.data.order.id }, { $set: { followUpAt: Date.now() - 600_000 } })
  await db.collection('orders').updateOne({ _id: data.order.id }, { $set: { 'paymentInfo.expiresAt': Date.now() - 1000 } })
  const deadline = Date.now() + 60_000
  const done = async () =>
    (await order(data.order.id)).status === 'Cancelled' && !(await order(lost.data.order.id)).followUpAt
  while (!(await done()) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000))
    await visitor()('GET', '/api/products')
  }
  assert.ok(await done())
  assert.equal(await stockOf(id), 1)
  assert.equal(await db.collection('activity_log').countDocuments({ ref: `order:${lost.data.order.id}` }), 1)
})

test('regional delivery fees, strict threshold, coupon net subtotal and no minimum order', async () => {
  const buyer = await customer()
  const cheap = await product({ price: '₹100', stock: 20 })
  const exact = await product({ price: '₹500', stock: 20 })
  const above = await product({ price: '₹501', stock: 20 })
  const high = await product({ price: '₹600', stock: 20 })
  const shipment = orderBody([],0).shipment
  const check = async (id,total,state,fee,extra={}) => {
    const response = await buyer('POST','/api/orders',orderBody([{id,quantity:1}],total,{shipment:{...shipment,state,pincode:state==='Tamil Nadu'?'600001':'560001'},...extra}))
    assert.equal(response.data.ok,true,JSON.stringify(response.data))
    const saved=await order(response.data.order.id)
    assert.equal(saved.total,total)
    assert.equal(saved.shippingFee,fee)
    await buyer('PATCH',`/api/orders/${saved.id}`,{status:'Cancelled'})
  }
  await check(cheap,160,'Tamil Nadu',60)
  await check(cheap,200,'Karnataka',100)
  await check(exact,560,'Tamil Nadu',60)
  await check(exact,600,'Karnataka',100)
  await check(above,501,'Tamil Nadu',0)
  await check(above,501,'Karnataka',0)
  await db.collection('coupons').insertOne({id:'region100',code:'REGION100',discountType:'fixed',discountValue:100,minOrderValue:0,usageLimit:null,usedCount:0,expiresAt:null,active:true})
  await check(high,560,'Tamil Nadu',60,{couponCode:'REGION100'})
  await check(high,600,'Karnataka',100,{couponCode:'REGION100'})
  const invalidState=await buyer('POST','/api/orders',orderBody([{id:above,quantity:1}],501,{shipment:{...shipment,state:'Unknown state'}}))
  assert.equal(invalidState.status,400)
  const badMethod=await buyer('POST','/api/orders',orderBody([{id:cheap,quantity:1}],160,{shipment:{...shipment,method:'express'}}))
  assert.equal(badMethod.status,400)
  assert.equal((await buyer('POST','/api/orders',orderBody([],60))).status,400)
  assert.equal(await stockOf(cheap),20)
  assert.equal(await stockOf(above),20)
})

test('shipping arithmetic uses paise and keeps ₹500 exactly outside free shipping', async () => {
  const { deliveryFee, checkoutTotal, qualifiesForFreeDelivery } = await import('../src/lib/delivery.ts')
  assert.equal(deliveryFee('Tamil Nadu',500),60)
  assert.equal(deliveryFee('Kerala',500),100)
  assert.equal(deliveryFee('Tamil Nadu',500.01),0)
  assert.equal(deliveryFee('Kerala',500.01),0)
  assert.equal(deliveryFee('Tamil Nadu',600.01,100),0)
  assert.equal(deliveryFee('Kerala',600,100),100)
  assert.equal(checkoutTotal(500.01,0,0),500.01)
  assert.equal(qualifiesForFreeDelivery(500.00),false)
  assert.equal(deliveryFee('fake',9999),null)
})
