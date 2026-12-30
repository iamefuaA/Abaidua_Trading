import { createContext, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// Browsers print the page address in the footer, so show the shop's address while printing.
let adminUrl = ''
const restore = () => { if (adminUrl) history.replaceState(history.state, '', adminUrl); adminUrl = '' }
const showShopUrl = () => {
  if (!adminUrl) adminUrl = location.href
  history.replaceState(history.state, '', '/')
  // Put the admin address back the next time the page is used, after the print window has closed.
  setTimeout(() => ['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, restore, { once: true, capture: true })), 500)
}

const PrintCtx = createContext(() => {})
/** Returns print(content): renders content into the print-only area, then opens the print dialog. */
export const usePrint = () => useContext(PrintCtx)

export function PrintProvider({ children }) {
  const [job, setJob] = useState(null)
  useEffect(() => { if (job) { const t = setTimeout(() => { showShopUrl(); window.print() }, 50); return () => clearTimeout(t) } }, [job])
  useEffect(() => {
    window.addEventListener('beforeprint', showShopUrl)
    return () => window.removeEventListener('beforeprint', showShopUrl)
  }, [])
  return (
    <PrintCtx.Provider value={(content) => setJob({ content, at: Date.now() })}>
      {children}
      {createPortal(<div id="printArea" aria-hidden="true">{job && job.content}</div>, document.body)}
    </PrintCtx.Provider>
  )
}

export const orderNo = (o) => (o.order_number ? 'AT-' + o.order_number : '#' + String(o.id).slice(0, 8).toUpperCase())
