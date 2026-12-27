import { useEffect, useId, useRef, useState } from 'react'
import { money } from '../lib/shop'

const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** Every word typed must appear in the name, category or colours. */
function match(p, text) {
  const hay = words([p.n, p.cat, (p.cols || []).join(' ')].join(' '))
  return words(text).split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
}

/**
 * A box to choose one product: tap to see the list, type to narrow it down.
 * value: product id or ''. onChange gets the new id, or '' when the box is emptied.
 */
export default function ItemPicker({ items, value, onChange, label, placeholder = 'Please select an item', disabled, blockSoldOut }) {
  const uid = useId()
  const box = useRef(null), input = useRef(null), list = useRef(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(null) // what is being typed; null = show the chosen item
  const [at, setAt] = useState(-1)
  const chosen = items.find((p) => String(p.id) === String(value))
  const found = text ? items.filter((p) => match(p, text)) : items
  const sold = (p) => blockSoldOut && p.stock === 0

  const show = () => { if (disabled || open) return; setOpen(true); setText(null); setAt(chosen ? items.indexOf(chosen) : -1) }
  const close = () => { setOpen(false); setText(null); setAt(-1) }
  const pick = (p) => { if (!p || sold(p)) return; onChange(String(p.id)); close() }
  const move = (d) => {
    if (!found.length) return
    let i = at
    for (let n = 0; n < found.length; n++) { i = (i + d + found.length + (i < 0 && d < 0 ? 1 : 0)) % found.length; if (!sold(found[i])) { setAt(i); return } }
  }

  useEffect(() => {
    if (!open) return
    const away = (e) => { if (!box.current.contains(e.target)) close() }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  // Keep the highlighted item in view inside the list.
  useEffect(() => {
    const el = open && at >= 0 && list.current && list.current.children[at]
    if (el) { const l = list.current; if (el.offsetTop < l.scrollTop) l.scrollTop = el.offsetTop; else if (el.offsetTop + el.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = el.offsetTop + el.offsetHeight - l.clientHeight }
  }, [open, at])

  const onKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) show(); else move(e.key === 'ArrowDown' ? 1 : -1) }
    else if (e.key === 'Enter') { e.preventDefault(); if (open) pick(found[at] || (text && found.length === 1 ? found[0] : null)) }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); close() }
    else if (e.key === 'Tab') close()
  }
  const type = (e) => {
    const v = e.target.value
    setText(v); setOpen(true); setAt(-1)
    if (!v && value) onChange('')
  }
  return (
    <div className={'picker' + (open ? ' open' : '')} ref={box}>
      <input ref={input} className="pickin" type="text" role="combobox" aria-label={label} aria-expanded={open} aria-controls={uid} aria-autocomplete="list"
        aria-activedescendant={open && at >= 0 ? uid + at : undefined} autoComplete="off" autoCorrect="off" spellCheck="false" disabled={disabled}
        placeholder={open ? 'Type the name of the item' : placeholder} value={text ?? (chosen ? chosen.n : '')}
        onClick={(e) => { if (!open) { show(); e.target.select() } }} onFocus={(e) => { show(); e.target.select() }} onChange={type} onKeyDown={onKey} />
      <button className="pickarrow" type="button" tabIndex={-1} aria-hidden="true" disabled={disabled} onClick={() => { if (open) close(); else { show(); input.current.focus() } }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="picklist">
          <ul id={uid} role="listbox" aria-label={label} ref={list}>
            {found.map((p, i) => (
              <li key={p.id} id={uid + i} role="option" aria-selected={p === chosen} aria-disabled={sold(p) || undefined} className={(i === at ? 'at' : '') + (p === chosen ? ' on' : '')}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}>
                {p.img ? <img src={p.img} alt="" loading="lazy" /> : <span className="picke">{p.e}</span>}
                <span className="pickn">{p.n}</span>
                <span className="pickp">{sold(p) ? 'Sold out' : money(p.r)}</span>
              </li>
            ))}
          </ul>
          {!found.length && <p className="small" role="status">{text ? 'No item matches “' + text.trim() + '”. Try another word.' : 'There are no items to choose from.'}</p>}
        </div>
      )}
    </div>
  )
}
