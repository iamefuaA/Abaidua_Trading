import { createContext, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

const PrintCtx = createContext(() => {})
/** Returns print(content): renders content into the print-only area, then opens the print dialog. */
export const usePrint = () => useContext(PrintCtx)

export function PrintProvider({ children }) {
  const [job, setJob] = useState(null)
  useEffect(() => { if (job) { const t = setTimeout(() => window.print(), 50); return () => clearTimeout(t) } }, [job])
  return (
    <PrintCtx.Provider value={(content) => setJob({ content, at: Date.now() })}>
      {children}
      {createPortal(<div id="printArea" aria-hidden="true">{job && job.content}</div>, document.body)}
    </PrintCtx.Provider>
  )
}

export const orderNo = (o) => (o.order_number ? 'AT-' + o.order_number : '#' + String(o.id).slice(0, 8).toUpperCase())
