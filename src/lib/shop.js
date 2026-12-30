import catalog from '../data/catalog.json'

export const CUR = catalog.cur
export const PHONE = catalog.phone
export const EMAIL = catalog.email
export const DEFAULT_CLOSURE = 'We are temporarily closed and are not accepting orders right now.'

const DEFCAT = { cups: 'Cups & Tumblers', tumb: 'Cups & Tumblers', bott: 'Bottles', pers: 'Bottles', colr: 'Bottles', towl: 'Towels', keys: 'Keyholders', bows: 'Gifts & Packaging', bags: 'Gifts & Packaging', bowl: 'Home & Kitchen', clip: 'Grooming' }

/** The catalogue that ships with the site; used until the database answers. */
export function initialProducts() {
  return catalog.products.map((p) => ({ ...p, cat: p.cat === undefined ? DEFCAT[p.id] || '' : p.cat }))
}

export function initialSettings() {
  return {
    tempClosed: !!catalog.tempClosed,
    closureMessage: catalog.closureMessage || DEFAULT_CLOSURE,
    payUrl: catalog.payUrl || '',
    pickup: catalog.pickup || '',
    delivNote: catalog.delivNote || '',
    momo: catalog.momo || { n: '', a: '' },
    save: { dep: 30, inst: 20, days: 5 },
  }
}

export const money = (n) => CUR + Number(n || 0).toFixed(2)
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function tier(p, q) {
  let x = p.t[0] || [1, p.r] // retail-only items have no wholesale levels
  p.t.forEach((t) => { if (q >= t[0]) x = t })
  return x
}
export const catName = (p) => p.cat || 'Other'
export const stockLeft = (p) => (p.stock === undefined || p.stock === null || p.stock === '' ? Infinity : p.stock)
export const visible = (products) => products.filter((p) => !p.hide)
export function allCats(products) {
  const o = []
  products.forEach((p) => { if (p.cat && !o.includes(p.cat)) o.push(p.cat) })
  return o
}

/** Database row <-> product object (same mapping as the original site). */
export function fromRow(r) {
  return {
    id: r.legacy_id || r.id, n: r.name, e: r.emoji || '🎁', img: r.image_url || '', r: Number(r.price || 0),
    moq: Number(r.wholesale_minimum || 1),
    t: Array.isArray(r.wholesale_tiers) ? r.wholesale_tiers : [[Number(r.wholesale_minimum || 1), Number(r.wholesale_price || r.price || 0)]],
    cols: r.colours || [], cat: r.category || '', stock: r.stock, hide: !!r.hidden, was: Number(r.old_price || 0), desc: r.description || '',
    save: r.save_to_buy, saveNote: r.save_note || '', // undefined until database/save-to-buy-items.sql has been run
  }
}
export function toRow(p, img) {
  return {
    legacy_id: String(p.id), name: p.n, emoji: p.e || '🎁', description: p.desc || '', category: p.cat || '',
    price: Number(p.r || 0), old_price: p.was > p.r && p.r > 0 ? Number(p.was) : null, wholesale_minimum: Number(p.moq || (p.t && p.t[0] ? p.t[0][0] : 1)),
    wholesale_price: p.t && p.t.length ? Number(p.t[0][1]) : null, wholesale_tiers: p.t || [],
    stock: p.stock == null ? null : Number(p.stock), colours: p.cols || [], image_url: img || null, hidden: !!p.hide,
    ...(p.save == null ? {} : { save_to_buy: !!p.save }),
  }
}
export function settingsFromRow(x) {
  return {
    tempClosed: !!x.temporarily_closed,
    closureMessage: x.closure_message || 'Online ordering is temporarily unavailable.',
    payUrl: x.payment_url || '', delivNote: x.delivery_note || '', pickup: x.pickup_note || '', manualOrders: !!x.manual_orders,
    momo: { n: x.momo_name || '', a: x.momo_account || '' },
    save: {
      dep: Number(x.save_min_deposit_percent != null ? x.save_min_deposit_percent : 30),
      inst: Number(x.save_min_installment != null ? x.save_min_installment : 20),
      days: Number(x.save_deadline_working_days != null ? x.save_deadline_working_days : 5),
    },
  }
}

/** Business hours status in Ghana time: Mon–Sat 8:00–17:30. */
export function isOpenNow() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Accra', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  const v = {}
  parts.forEach((p) => { v[p.type] = p.value })
  const mins = Number(v.hour) * 60 + Number(v.minute)
  return v.weekday !== 'Sunday' && mins >= 480 && mins < 1050
}

/** Shrinks a picked photo to at most 520px and returns a JPEG data URL. */
export function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onerror = reject
    r.onload = () => {
      const im = new Image()
      im.onerror = reject
      im.onload = () => {
        const c = document.createElement('canvas'), k = Math.min(1, 520 / Math.max(im.width, im.height))
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', 0.72))
      }
      im.src = r.result
    }
    r.readAsDataURL(file)
  })
}

export const PAY_LABEL = { pending: 'Awaiting payment', paid: 'Paid', failed: 'Payment failed' }
