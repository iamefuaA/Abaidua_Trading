import { ShopProvider } from './ShopContext'
import StatusBar from './components/StatusBar'
import Header from './components/Header'
import Hero from './components/Hero'
import ShopSection from './components/ShopSection'
import CartSection from './components/CartSection'
import Contact from './components/Contact'
import Footer from './components/Footer'
import ProductModal from './components/ProductModal'
import Toasts from './components/Toasts'
import AccountModal from './components/AccountModal'
import Drawer from './components/Drawer'
import WishlistModal from './components/WishlistModal'

function Page() {
  return (
    <>
      <StatusBar />
      <Header />
      <main id="top">
        <Hero />
        <ShopSection />
        <Contact />
      </main>
      <Footer />
      <CartSection />
      <ProductModal />
      <Toasts />
      <AccountModal />
      <Drawer />
      <WishlistModal />
    </>
  )
}

export default function ShopApp() {
  return <ShopProvider><Page /></ShopProvider>
}
