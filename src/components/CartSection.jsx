import { useEffect, useRef, useState } from 'react'
import { useShop } from '../ShopContext'
import { EMAIL, EMAIL_RE, PHONE, money } from '../lib/shop'
import { recordCustomerOrder, sendExternal, startPaystack } from '../lib/services'
import { CartIcon, CloseIcon } from './Icons'
import DeliveryFields, { checkDelivery, useDelivery } from './DeliveryFields'

export default function CartSection() {
  const { cart, P_, unit, lineTotalQty, removeFromCart, goSection, closed, settings, user, withSignIn, policies } = useShop()
  const [nm, setNm] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const dlv = useDelivery()

  // Prefill from the signed-in customer's account.
  useEffect(() => {
    if (!user) return
    const md = user.user_metadata || {}
    setNm((v) => v || md.full_name || '')
    setPhone((v) => v || md.phone || '')
    setEmail((v) => v || user.email || '')
  }, [user])

  const lines = cart.map((c) => ({ c, p: P_(c.id), u: unit(c) })).filter((x) => x.p)
  const total = lines.reduce((a, x) => a + x.u * x.c.q, 0)
  const gone = cart.some((c) => P_(c.id) && (c.m === 'w' ? !P_(c.id).t.length : !(P_(c.id).r > 0)))
  const short = cart.some((c) => c.m === 'w' && P_(c.id) && lineTotalQty(c) < P_(c.id).moq)
  const blocked = !cart.length || short

  const deliveryOk = () => { const d = checkDelivery(dlv.d); dlv.setErr(d.e || ''); return d.e ? null : d }
  const address = () => { const d = dlv.d; return d.m === 'Delivery' ? [d.a.trim(), d.t.trim(), d.l.trim()].filter(Boolean).join(', ') : '' }

  const payNow = () => withSignIn('#cart', async () => {
    if (closed) { alert('We are temporarily closed and cannot accept payments right now.'); return }
    if (!cart.length) { alert('Your cart is empty.'); return }
    if (!nm.trim() || !phone.trim() || !email.trim()) { alert('Please enter your name, phone number and email address.'); return }
    if (!EMAIL_RE.test(email.trim())) { alert('Please enter a valid email address.'); return }
    if (gone) { alert('An item in your cart is no longer sold that way. Please remove it and add it again.'); return }
    if (short) { alert('Some wholesale items are below their minimum order quantity.'); return }
    if (!deliveryOk()) return
    const d = dlv.d
    const addr = d.m === 'Delivery' ? [d.a.trim(), d.t.trim(), d.l.trim(), 'Delivery phone: ' + d.p.trim(), d.x.trim()].filter(Boolean).join(', ') : settings.pickup || 'Pickup'
    setBusy(true)
    try {
      await startPaystack({
        customer_name: nm.trim(), customer_phone: phone.trim(), customer_email: email.trim(), delivery_method: d.m, delivery_address: addr,
        items: cart.map((c) => ({ id: String(c.id), quantity: Number(c.q), colour: c.col || '', mode: c.m === 'w' ? 'wholesale' : 'retail' })),
      })
    } catch (e) {
      alert('Payment could not start: ' + (e.message || e) + '\n\nPlease try again, or contact us.')
      setBusy(false)
    }
  })

  const send = (how) => withSignIn('#cart', async () => {
    if (closed) { alert('Online ordering is temporarily unavailable.'); return }
    if (!cart.length) return
    if (!nm.trim() || !phone.trim()) { alert('Please enter your name and phone number before sending the order.'); return }
    const text = ['Hello Abaidua Trading Enterprise, I would like to order:', '']
    const items = []
    lines.forEach(({ c, p, u }) => {
      items.push({ product_id: String(c.id), name: p.n, colour: c.col || '', mode: c.m, quantity: c.q, unit_price: u, line_total: u * c.q })
      text.push('- ' + p.n + (c.col ? ' [' + c.col + ']' : '') + ' (' + (c.m === 'w' ? 'wholesale' : 'retail') + '): ' + c.q + ' x ' + money(u) + ' = ' + money(u * c.q))
    })
    text.push('', 'Total: ' + money(total), 'Name: ' + nm.trim(), 'Phone: ' + phone.trim())
    if (email.trim()) text.push('Email: ' + email.trim())
    const d = deliveryOk(); if (!d) return
    text.push(...d.l)
    try {
      const id = await recordCustomerOrder({ customer_name: nm.trim(), customer_phone: phone.trim(), customer_email: email.trim() || null, delivery_method: dlv.d.m, delivery_address: address(), items, total, payment_status: 'pending', order_status: 'new', manual_order: true })
      text.push('Order reference: ' + id)
      sendExternal(how, 'New order ' + id, text.join('\n'), PHONE, EMAIL)
    } catch (e) {
      alert('Your order could not be saved. Please try again or contact the shop directly. ' + (e.message || ''))
    }
  })

  const wrap = (inner) => <CartPage count={cart.length}>{inner}</CartPage>
  if (!lines.length) {
    return wrap(
        <div className="cart empty">
          <CartIcon />
          <b>Your cart is empty</b>
          <span className="small">Items you add will show here, ready to check out.</span>
          <button className="btn" type="button" onClick={() => goSection('#shop')}>Browse products</button>
        </div>
    )
  }

  const momo = settings.momo || {}
  return wrap(
      <div className="cart cols">
        <div className="col">
        <div id="items">
          {lines.length ? lines.map(({ c, p, u }, i) => (
            <div className="row" key={i}>
              {p.img ? <img className="rth" src={p.img} alt="" /> : <span className="rth">{p.e}</span>}
              <span className="rname"><b>{p.n}</b>{c.col ? ' (' + c.col + ')' : ''} <span className="moq">{c.m === 'w' ? 'Wholesale' : 'Retail'}</span><span className="small">{c.q} × {money(u)}</span></span>
              <span className="rprice"><b>{money(u * c.q)}</b><button type="button" onClick={() => removeFromCart(i)}>Remove</button></span>
            </div>
          )) : null}
        </div>
        <div className="tot"><span>Total</span><span id="total">{money(total)}</span></div>
        {momo.n && <div className="howpay small">How to pay: send MTN MoMo to {momo.n}{momo.a ? ' (' + momo.a + ')' : ''}. After paying, send your payment screenshot on WhatsApp so we can confirm.</div>}
        <p className="warn">{short ? 'Some wholesale items are below their minimum order quantity. Add more to continue.' : ''}</p>
        </div>
        <div className="col">
        <input className="nm" placeholder="Your name" autoComplete="name" value={nm} onChange={(e) => setNm(e.target.value)} />
        <input className="nm" type="tel" placeholder="Your phone number" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className="nm" type="email" placeholder="Your email address" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <DeliveryFields dlv={dlv} settings={settings} />
        <button className="btn" disabled={blocked || busy} onClick={payNow}>{busy ? 'Preparing payment…' : cart.length ? 'Pay ' + money(total) + ' online' : 'Pay online'}</button>
        {policies.length > 0 && <p className="small">By ordering you agree to our <a href="policies.html">policies</a>.</p>}
        {settings.manualOrders && (
          <details>
            <summary className="small" style={{ cursor: 'pointer', margin: '8px 0' }}>Prefer to order by WhatsApp or email instead?</summary>
            <button className="btn alt" disabled={blocked} onClick={() => send('wa')}>Send order on WhatsApp</button>
            <button className="btn alt" disabled={blocked} onClick={() => send('em')}>Send order by email</button>
          </details>
        )}
        <p className="small">We’ll confirm availability, delivery and payment with you after we receive your order.</p>
        </div>
      </div>
  )
}

/** Full-screen cart page that opens over the shop. Stays mounted so typed details are kept. */
function CartPage({ count, children }) {
  const { cartOpen, closeCart } = useShop()
  const back = useRef(null)
  useEffect(() => {
    document.body.classList.toggle('cart-open', cartOpen)
    if (!cartOpen) return
    const el = document.getElementById('cart')
    if (el) el.scrollTop = 0
    if (back.current) back.current.focus({ preventScroll: true })
    // Escape closes the cart, unless a sign-in window is open on top of it.
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) closeCart() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('cart-open') }
  }, [cartOpen, closeCart])
  return (
    <div id="cart" className={'cartpage' + (cartOpen ? ' open' : '')} role="dialog" aria-modal="true" aria-labelledby="cartTitle" hidden={!cartOpen}>
      <div className="cartbar">
        <button ref={back} className="cartback" type="button" onClick={closeCart}><span aria-hidden="true">←</span> Continue shopping</button>
        <img className="cartlogo" src="logo.png" alt="" />
        <button className="cartx" type="button" aria-label="Close cart" onClick={closeCart}><CloseIcon /></button>
      </div>
      <div className="cartmain">
        <h2 id="cartTitle">Your cart{count > 0 && <span className="small"> · {count} {count === 1 ? 'item' : 'items'}</span>}</h2>
        {children}
      </div>
    </div>
  )
}
