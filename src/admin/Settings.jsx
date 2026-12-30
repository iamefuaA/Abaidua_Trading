import { useState } from 'react'
import { useShop } from '../ShopContext'
import { cloud } from '../lib/supabase'
import { DEFAULT_CLOSURE } from '../lib/shop'

export default function Settings() {
  const { settings: D, setSettings } = useShop()
  const sv = D.save || { dep: 30, inst: 20, days: 5 }, mo = D.momo || {}
  const [f, setF] = useState({ manual: !!D.manualOrders, closed: !!D.tempClosed, msg: D.closureMessage || '', pick: D.pickup || '', dn: D.delivNote || '', mn: mo.n || '', ma: mo.a || '', dep: String(sv.dep), inst: String(sv.inst), days: String(sv.days) })
  const [note, setNote] = useState({ t: '', c: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const save = async () => {
    if (f.closed && !D.tempClosed && !confirm('Turn on Temporary Closure? Customers will not be able to order or pay until you turn it off.')) return
    const msg = f.msg.trim() || DEFAULT_CLOSURE
    const dp = parseFloat(f.dep), ip = parseFloat(f.inst), dd = parseInt(f.days, 10)
    const bad = !(dp >= 1 && dp <= 100) ? 'Minimum deposit must be between 1% and 100%.' : !(ip > 0) ? 'Minimum instalment must be more than 0.' : !(dd >= 0 && dd <= 30) ? 'Deadline working days must be between 0 and 30.' : ''
    if (bad) { setNote({ t: bad, c: '#c2410c' }); return }
    setBusy(true); setNote({ t: 'Saving…', c: '' })
    try {
      const r = await cloud.from('shop_settings').upsert({ id: 1, manual_orders: f.manual, temporarily_closed: f.closed, closure_message: msg, delivery_note: f.dn.trim(), pickup_note: f.pick.trim(), momo_name: f.mn.trim(), momo_account: f.ma.trim(), save_min_deposit_percent: dp, save_min_installment: ip, save_deadline_working_days: dd }, { onConflict: 'id' })
      if (r.error) throw r.error
      setSettings((s) => ({ ...s, manualOrders: f.manual, tempClosed: f.closed, closureMessage: msg, delivNote: f.dn.trim(), pickup: f.pick.trim(), momo: { n: f.mn.trim(), a: f.ma.trim() }, save: { dep: dp, inst: ip, days: dd } }))
      setNote({ t: 'Saved. The shop is updated.', c: 'var(--ok,#15803d)' })
    } catch (err) { setNote({ t: 'Save failed: ' + (err.message || err), c: '#c2410c' }) }
    setBusy(false)
  }

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <p className="small">Nothing changes on the shop until you press <b>Save settings</b>.</p>
      <div className="pfq"><label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: 0 }}><input type="checkbox" checked={f.closed} onChange={set('closed')} style={{ width: 'auto' }} /> Temporary closure (stops all orders and payments)</label><div className="help" style={{ marginTop: 6 }}>Customers can still look at products while this is on.</div></div>
      <div className="pfq"><label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: 0 }}><input type="checkbox" checked={f.manual} onChange={set('manual')} style={{ width: 'auto' }} /> Allow orders by WhatsApp or email</label><div className="help">These orders arrive unpaid. Confirm payment before sending goods.</div></div>
      <div className="pfq"><label htmlFor="st_msg">Closure message</label><div className="help">Shown to customers while the shop is closed.</div><textarea id="st_msg" rows="3" placeholder="We are temporarily closed. Please check back soon." value={f.msg} onChange={set('msg')} /></div>
      <div className="pfq"><label htmlFor="st_pick">Pickup location</label><div className="help">Shown to customers who choose Pickup.</div><input type="text" id="st_pick" value={f.pick} onChange={set('pick')} /></div>
      <div className="pfq"><label htmlFor="st_dn">Delivery note</label><div className="help">For example delivery fees or times.</div><input type="text" id="st_dn" value={f.dn} onChange={set('dn')} /></div>
      <div className="pfq"><label htmlFor="st_mn">MTN MoMo number or merchant code</label><input type="text" id="st_mn" value={f.mn} onChange={set('mn')} />
        <label htmlFor="st_ma" style={{ marginTop: 10 }}>Name the MoMo account is registered under</label><input type="text" id="st_ma" value={f.ma} onChange={set('ma')} /></div>
      <div className="pfq"><div className="lab">Save-to-buy rules</div>
        <label htmlFor="st_dep" style={{ marginTop: 6 }}>Minimum initial deposit (% of the order total)</label><input type="number" id="st_dep" min="1" max="100" step="1" value={f.dep} onChange={set('dep')} />
        <label htmlFor="st_inst" style={{ marginTop: 10 }}>Minimum instalment after the deposit (GH₵)</label><input type="number" id="st_inst" min="1" step="0.01" value={f.inst} onChange={set('inst')} /><div className="help">The last payment can be smaller if the balance is smaller.</div>
        <label htmlFor="st_days" style={{ marginTop: 10 }}>Payment deadline: working days before the delivery date</label><input type="number" id="st_days" min="0" max="30" step="1" value={f.days} onChange={set('days')} /><div className="help">Working days are Monday to Friday. Public holidays are not skipped.</div></div>
      <div className="pfbar"><button className="btn" type="button" disabled={busy} onClick={save}>Save settings</button><span className="small" role="status" style={{ color: note.c }}>{note.t}</span></div>
    </form>
  )
}
