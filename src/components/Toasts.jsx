import { useShop } from '../ShopContext'

export default function Toasts() {
  const { toastOn, hideToast, goSection, wlToast } = useShop()
  return (
    <>
      {toastOn && <div id="toast">Added to cart <a href="#cart" onClick={(e) => { e.preventDefault(); hideToast(); goSection('#cart') }}>View cart</a></div>}
      {wlToast && <div id="wlToast" role="status">{wlToast}</div>}
    </>
  )
}
