import { useEffect, useState } from 'react'
import { useShop } from '../ShopContext'
import { cloud } from '../lib/supabase'
import { money } from '../lib/shop'
import ItemPicker from '../components/ItemPicker'
import SQL from '../../database/save-to-buy-items.sql?raw'

/** The database has the Save-to-buy columns once database/save-to-buy-items.sql has been run. */
export const hasSaveColumns = (products) => products.some((p) => p.save != null)

async function saveItem(id, change) {
  const r = await cloud.from('products').update(change).eq('legacy_id', String(id)).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data.length) throw new Error('nothing was changed. Please sign out and in again.')
}

function Setup() {
  const [msg, setMsg] = useState('')
  const copy = async () => { try { await navigator.clipboard.writeText(SQL); setMsg('Copied.') } catch (e) { setMsg('Select the text below and copy it.') } }
  return (
    <div className="pfq">
      <div className="lab">One-time setup needed</div>
      <p className="small">Until this is done, customers can choose any product for Save-to-buy.</p>
      <ol className="small" style={{ paddingLeft: 20 }}><li>Copy the code below.</li><li>In Supabase, open <b>SQL Editor</b>, start a new query, paste it and press <b>Run</b>.</li><li>Come back here and refresh the page.</li></ol>
      <button className="btn" type="button" onClick={copy}>Copy the code</button> <span className="small" role="status">{msg}</span>
      <pre className="sqlbox">{SQL}</pre>
    </div>
  )
}

function Row({ p, act }) {
  const [note, setNote] = useState(p.saveNote)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setNote(p.saveNote) }, [p.saveNote])
  const run = async (change, done) => { setBusy(true); await act(p, change, done); setBusy(false) }
  const changed = note.trim() !== p.saveNote
  return (
    <div className="prow saverow">
      {p.img ? <img className="pth" alt="" src={p.img} /> : <div className="pth">{p.e || '🎁'}</div>}
      <div className="pinfo">
        <b>{p.n}</b>{p.hide && <span className="badge">Hidden from shop</span>}{p.stock === 0 && <span className="badge">Out of stock</span>}
        <div className="small">{p.r > 0 ? money(p.r) : 'Wholesale only (not offered in Save-to-buy)'}{p.stock == null ? '' : ' · Stock: ' + p.stock}</div>
        {p.hide && <div className="small">Customers cannot see it here until you show it again under Products.</div>}
      </div>
      <button className="btn alt" type="button" disabled={busy} onClick={() => run({ save_to_buy: false }, '"' + p.n + '" was removed from Save-to-buy. It is still in the shop.')}>Remove</button>
      <div className="savenote">
        <input type="text" maxLength="200" aria-label={'Details for ' + p.n} placeholder="Details for customers (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        {changed && <button className="btn" type="button" disabled={busy} onClick={() => run({ save_note: note.trim() || null }, 'Details saved for "' + p.n + '".')}>Save</button>}
      </div>
    </div>
  )
}

export default function SaveItems({ addProduct }) {
  const { products, ready, loadStorefront } = useShop()
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  if (!ready) return <p className="small">Loading…</p>
  if (!hasSaveColumns(products)) return <Setup />

  const on = products.filter((p) => p.save), off = products.filter((p) => !p.save)
  const act = async (p, change, done) => {
    setMsg(null)
    try { await saveItem(p.id, change); await loadStorefront(); setMsg({ t: done }); return true } catch (e) { setMsg({ t: 'Could not save: ' + e.message, bad: true }); return false }
  }
  const add = async () => {
    const p = off.find((x) => String(x.id) === pick)
    if (!p) { setMsg({ t: 'Please select an item first.', bad: true }); return }
    setBusy(true)
    if (await act(p, { save_to_buy: true, save_note: note.trim() || null }, '"' + p.n + '" was added. Customers can now choose it.')) { setPick(''); setNote('') }
    setBusy(false)
  }
  return (
    <>
      <p className="small">Customers can only choose the items listed here when they start a Save-to-buy plan. Plans they have already started are not affected.</p>
      <div className="pfq">
        <div className="lab">Add an item</div>
        <div className="small">Item</div>
        <ItemPicker items={off} value={pick} onChange={setPick} label="Item to add" />
        <label htmlFor="si_note" className="small" style={{ marginTop: 10 }}>Details for customers (optional)</label>
        <input id="si_note" type="text" maxLength="200" placeholder="e.g. Delivered in a gift box" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="adminrow">
          <button className="btn" type="button" disabled={busy} onClick={add}>{busy ? 'Adding…' : 'Add to Save-to-buy'}</button>
          <button className="btn alt" type="button" onClick={addProduct}>Not in the shop yet? Create it</button>
        </div>
      </div>
      {msg && <p className="small" style={{ color: msg.bad ? '#c2410c' : 'var(--ok,#15803d)' }} role="status">{msg.t}</p>}
      <h3>Items on Save-to-buy ({on.length})</h3>
      {on.length ? <div className="plist">{on.map((p) => <Row key={p.id} p={p} act={act} />)}</div> : <p className="small">None yet. Customers see “no items available” until you add one.</p>}
    </>
  )
}
