import Link from "next/link";
import { media } from "../data/media";

const columns = [
  ["Shop", [["/new-arrivals", "New arrivals"], ["/try-on", "Trial Room"], ["/collections", "All collections"], ["/Kanjivaram%20Silks", "Kanjivaram"], ["/Gadwal%20Pattu", "Gadwal"], ["/Pochampally", "Pochampally"]]],
  ["Help", [["/contact", "Contact us"], ["/shipping-payments", "Shipping and payments"], ["/return-exchange-policy", "Returns and exchanges"], ["/terms-conditions", "Terms"], ["/privacy-policy", "Privacy"]]],
  ["Sahanvi", [["/about", "About us"], ["/sell", "Sell on Sahanvi"], ["/vendor", "Seller dashboard"]]]
];

export default function Footer() {
  return (
    <footer className="sv-footer">
      <div className="sv-footer-grid">
        <div>
          <img className="sv-footer-logo" src={media.logo} alt="Sahanvi by Swapnavani" />
          <p>Flat-406 Vaishnovi TNR, Vasavi Colony,<br />Saroor Nagar, Hyderabad, Telangana</p>
          <p><a href="tel:+919160559999">+91 91605 59999</a><br /><a href="mailto:orders@sahanvi.com">orders@sahanvi.com</a></p>
        </div>
        {columns.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
          </nav>
        ))}
        <nav aria-label="Follow us">
          <h2>Follow</h2>
          <a href="https://www.instagram.com/sahanvibyswapnavani/" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a href="https://www.facebook.com/people/Sahanvi-BySwapnavani/61582255929673/" target="_blank" rel="noopener noreferrer">Facebook</a>
          <a href="https://chat.whatsapp.com/FkYxepCjCd0Bon2kS2eMZB" target="_blank" rel="noopener noreferrer">WhatsApp group</a>
        </nav>
      </div>
      <div className="sv-footer-credit">
        <p suppressHydrationWarning>Copyright &copy; {new Date().getFullYear()} <b>Sahanvi by Swapnavani</b>. All rights reserved.</p>
        <p>Website designed by <b>Inventor Heads Animation Studios Pvt Ltd.</b></p>
      </div>
    </footer>
  );
}
