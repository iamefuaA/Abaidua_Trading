import { cloud } from './supabase'
import { fromRow, toRow, settingsFromRow, initialProducts, initialSettings } from './shop'

/** Loads shop settings and the product catalogue from the database. Missing pieces stay null. */
export async function fetchStorefront() {
  const out = { settings: null, products: null }
  const st = await cloud.from('shop_settings').select('*').eq('id', 1).maybeSingle()
  if (!st.error && st.data) out.settings = settingsFromRow(st.data)
  const pr = await cloud.from('products').select('*').order('created_at', { ascending: true })
  if (!pr.error && pr.data && pr.data.length) out.products = pr.data.map(fromRow)
  return out
}

/** Uploads a product photo that is not yet in storage (a data URL or a bundled file) and returns its public URL. */
export async function uploadProductImage(p) {
  const img = p.img || ''
  if (!img) return null
  if (/^https?:\/\//.test(img) && !img.startsWith(location.origin)) return img
  const blob = await (await fetch(img)).blob()
  const ext = (blob.type || 'image/jpeg').indexOf('png') >= 0 ? 'png' : 'jpg'
  const path = String(p.id).replace(/[^a-zA-Z0-9_-]/g, '_') + '/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.' + ext
  const up = await cloud.storage.from('product-images').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
  if (up.error) throw up.error
  return cloud.storage.from('product-images').getPublicUrl(path).data.publicUrl
}

/** First admin sign-in on an empty database: copy the bundled catalogue and settings into it. */
export async function seedProductsIfEmpty(say) {
  const q = await cloud.from('products').select('id', { count: 'exact', head: true })
  if (q.error) { say('Database check failed: ' + q.error.message); return }
  if (q.count > 0) return
  say('Setting up the original shop products and photos for the first time…')
  try {
    for (const p of initialProducts()) {
      const image = await uploadProductImage(p)
      const up = await cloud.from('products').upsert(toRow(p, image), { onConflict: 'legacy_id' })
      if (up.error) throw up.error
    }
    const D = initialSettings()
    await cloud.from('shop_settings').upsert({ id: 1, temporarily_closed: !!D.tempClosed, closure_message: D.closureMessage, payment_url: D.payUrl, delivery_note: D.delivNote, pickup_note: D.pickup, momo_name: D.momo.n, momo_account: D.momo.a }, { onConflict: 'id' })
    say('Original products have been copied into the database.')
  } catch (e) {
    say('Initial product setup could not finish: ' + (e.message || e))
  }
}

function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16) })
}

/** Saves an order sent by WhatsApp or email, so it shows up in the admin dashboard. */
export async function recordCustomerOrder(payload) {
  const id = uuid()
  const ss = await cloud.auth.getSession()
  const uid = ss.data && ss.data.session ? ss.data.session.user.id : null
  const row = { id, ...payload }
  if (uid) row.user_id = uid
  let r = await cloud.from('orders').insert(row)
  if (r.error && uid && /user_id/.test(r.error.message || '')) { delete row.user_id; r = await cloud.from('orders').insert(row) }
  if (r.error) throw r.error
  return id
}

async function payError(err, data) {
  try {
    if (data && data.error) return data.error
    if (err && err.context && typeof err.context.json === 'function') { const j = await err.context.json(); if (j && (j.error || j.message)) return j.error || j.message }
  } catch (e) { /* ignore */ }
  return (err && err.message) || 'Unknown error'
}

/** Asks the paystack_checkout edge function for a checkout page and goes there. Throws a friendly message on failure. */
export async function startPaystack(body) {
  const r = await cloud.functions.invoke('paystack_checkout', { body })
  const data = r.data || {}
  if (r.error || !data.success || !data.checkout_url) throw new Error((await payError(r.error, data)) || 'Could not prepare payment.')
  window.location.href = data.checkout_url
}

export async function verifyPayment(reference) {
  return cloud.functions.invoke('paystack_verify', { body: { reference } })
}

export function sendExternal(how, subject, text, phone, email) {
  location.href = how === 'wa'
    ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)
    : 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text)
}
