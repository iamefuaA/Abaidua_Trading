import { useEffect, useState } from 'react'
import { useShop } from '../ShopContext'
import { isOpenNow } from '../lib/shop'

export default function StatusBar() {
  const { closed, settings } = useShop()
  const [open, setOpen] = useState(isOpenNow)
  useEffect(() => { const t = setInterval(() => setOpen(isOpenNow()), 60000); return () => clearInterval(t) }, [])
  return (
    <div className="wrap">
      <div id="shopstatus" className="shopstatus" aria-live="polite">
        {closed
          ? <><strong>Temporary closure is active.</strong> The shop is open to browse, but ordering is paused.</>
          : <>Business status: <strong>{open ? 'Open now' : 'Closed now'}</strong> · Orders are accepted online 24/7. Business hours: Mon–Sat, 8:00 AM–5:30 PM; Sunday closed.</>}
      </div>
      {closed && (
        <div id="closureBanner" className="closure">
          <h2>Temporarily closed</h2>
          <p id="closureText">{settings.closureMessage}</p>
        </div>
      )}
    </div>
  )
}
