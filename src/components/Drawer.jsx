import { useEffect } from 'react'
import { useShop } from '../ShopContext'
import { CartIcon, DocIcon, HeartIcon, PhoneIcon, SaveIcon, ShopIcon } from './Icons'

export default function Drawer() {
  const { drawerOpen, setDrawerOpen, view, goSection, wishlist, setWlOpen, policies } = useShop()
  const close = () => setDrawerOpen(false)
  useEffect(() => {
    document.body.classList.toggle('drawer-open', drawerOpen)
    const onKey = (e) => { if (e.key === 'Escape') setDrawerOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen, setDrawerOpen])
  const go = (sel) => (e) => { e.preventDefault(); close(); goSection(sel) }
  return (
    <>
      <div id="dscrim" className={drawerOpen ? 'open' : ''} onClick={close} />
      <aside id="drawer" className={drawerOpen ? 'open' : ''} aria-hidden={!drawerOpen} aria-label="Menu">
        <div className="dhead"><span className="dbrand">Abaidua Trading Enterprise</span><button className="dclose" type="button" onClick={close} aria-label="Close menu">×</button></div>
        <nav className="dlist">
          <a href="#shop" className={view === 'shop' ? 'on' : ''} onClick={go('#shop')}><ShopIcon /><span>Shop</span></a>
          <a href="#save" className={view === 'save' ? 'on' : ''} onClick={go('#save')}><SaveIcon /><span>Save-to-buy</span></a>
          <a href="#cart" onClick={go('#cart')}><CartIcon /><span>My cart</span></a>
          <a href="#" onClick={(e) => { e.preventDefault(); setWlOpen(true); close() }}><HeartIcon /><span>Wishlist<span id="wl_count">{wishlist.length ? ` (${wishlist.length})` : ''}</span></span></a>
          <a href="#contact" onClick={close}><PhoneIcon /><span>Contact</span></a>
          {policies.length > 0 && <a href="policies.html" id="drawerPol"><DocIcon /><span>Policies</span></a>}
        </nav>
      </aside>
    </>
  )
}
