import { CameraIcon, ChatIcon, MailIcon, NoteIcon, PhoneIcon } from './Icons'

const LINKS = [
  [PhoneIcon, 'Call us', '0596216750', 'tel:0596216750'],
  [ChatIcon, 'WhatsApp', 'Chat with us', 'https://wa.me/message/EDEWBNLIHNDVI1'],
  [MailIcon, 'Email', <>orders<wbr />@abaiduatrading.com</>, 'mailto:orders@abaiduatrading.com'],
  [CameraIcon, 'Instagram', '@abaidua_trading_ent', 'https://www.instagram.com/abaidua_trading_ent'],
  [NoteIcon, 'TikTok', '@abaidua_trading_ent', 'https://www.tiktok.com/@abaidua_trading_ent'],
]

export default function Contact() {
  return (
    <section id="contact"><div className="wrap">
      <h2>Contact us</h2>
      <p className="sub">Questions about an item, a bulk order or a delivery? Reach us any way you like.</p>
      <div className="contacts">
        {LINKS.map(([Icon, label, value, href]) => (
          <a key={label} className="ccard" aria-label={label + ': ' + (typeof value === 'string' ? value : 'orders@abaiduatrading.com')} title={label} href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>
            <i aria-hidden="true"><Icon /></i><span aria-hidden="true"><b>{label}</b><small>{value}</small></span>
          </a>
        ))}
      </div>
    </div></section>
  )
}
