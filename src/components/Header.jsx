import { useShop } from '../ShopContext'
import { CartIcon, MenuIcon, UserIcon } from './Icons'

export default function Header() {
  const { cart, drawerOpen, setDrawerOpen, goSection, user, openAcct } = useShop()
  const account = user ? 'My account' : 'Sign in'
  return (
    <header>
      <div className="wrap">
        <a className="brand" href="#top"><img className="lg" alt="" src="logo.png" /><span>Abaidua Trading Enterprise</span></a>
        <nav className="topnav" aria-label="Main">
          <button type="button" className="navbtn" aria-label="Menu" aria-expanded={drawerOpen} aria-controls="drawer" onClick={() => setDrawerOpen(!drawerOpen)}><MenuIcon /><span className="lbl">Menu</span></button>
          <a className="navbtn" href="#cart" aria-label={'Cart, ' + cart.length + (cart.length === 1 ? ' item' : ' items')} onClick={(e) => { e.preventDefault(); goSection('#cart') }}><CartIcon /><span className="lbl">Cart</span>{cart.length > 0 && <span className="count">{cart.length}</span>}</a>
          <button type="button" className="navbtn" id="cx_link" aria-label={account} onClick={() => openAcct()}><UserIcon /><span className="lbl">{account}</span></button>
        </nav>
      </div>
    </header>
  )
}
