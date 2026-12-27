// Save-to-buy helpers, shared by the plan form, My account and the admin plans page.
export const todayUTC = () => new Date().toISOString().slice(0, 10)

export function fmtDate(iso) {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
export function deadlineFor(delivery, days) {
  const d = new Date(delivery + 'T00:00:00Z')
  let n = days
  while (n > 0) { d.setUTCDate(d.getUTCDate() - 1); const w = d.getUTCDay(); if (w !== 0 && w !== 6) n-- }
  return d.toISOString().slice(0, 10)
}
export function earliestDelivery(days) {
  const t = todayUTC(), d = new Date(t + 'T00:00:00Z')
  for (let i = 0; i < 500; i++) {
    const s = d.toISOString().slice(0, 10)
    if (deadlineFor(s, days) >= t) return s
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return t
}
export const paidOf = (pays) => (pays || []).reduce((a, p) => (p.status === 'success' ? a + Math.round(Number(p.amount) * 100) : a), 0) / 100

export function allocate(items, paid) {
  let left = Math.round(paid * 100)
  const rows = (items || []).map((it) => {
    const up = Math.round(Number(it.unit_price || 0) * 100), q = Math.floor(Number(it.quantity || 0))
    const c = up > 0 ? Math.min(q, Math.floor(left / up)) : 0
    left -= c * up
    return { name: it.name, colour: it.colour || '', quantity: q, unit_price: Number(it.unit_price || 0), covered: c }
  })
  return { rows, leftover: left / 100 }
}
export function planState(o, paid) {
  const bal = Math.round((Number(o.total) - paid) * 100) / 100
  if (bal <= 0.004) return 'paid'
  if (o.payment_deadline && todayUTC() > o.payment_deadline) return 'closed'
  return 'open'
}
export function rules(settings) {
  const s = (settings && settings.save) || {}
  return { dep: s.dep > 0 ? Number(s.dep) : 30, inst: s.inst > 0 ? Number(s.inst) : 20, days: s.days != null && s.days >= 0 ? Number(s.days) : 5 }
}
export function statusLabel(o) {
  const pk = o.delivery_method === 'Pickup'
  const map = { new: 'Received', processing: 'Being prepared', ready: pk ? 'Ready for pickup' : 'Ready for delivery', delivered: pk ? 'Collected' : 'Delivered', completed: 'Completed', cancelled: 'Cancelled', save_to_buy: 'Payment plan open' }
  return map[o.order_status] || o.order_status || 'Received'
}
