import Header from "../components/Header";
import Footer from "../components/Footer";

export default function TermsPage() {
  return (
    <div className="next-page">
      <Header />
      <main className="policy-page">
        <article className="policy-panel">
          <h1>Terms & Conditions</h1>
          <p>Welcome to Sahanvi Saree. By browsing, accessing, or placing an order through our website, you agree to the terms outlined below along with our Privacy Policy, Shipping Policy, and Return & Exchange Policy. If you sell on Sahanvi, the <a className="sv-link" href="#sellers">seller rules</a> below also apply to you.</p>

          <h2>Website Usage</h2>
          <p>Website content is intended for general information, personal use, and online shopping. Product descriptions, pricing, images, and details may be updated or changed without prior notice.</p>

          <h2>Intellectual Property</h2>
          <p>All logos, product images, text, visual design, videos, and brand elements are the property of Sahanvi Saree or used with permission. They may not be copied or commercially used without written consent.</p>

          <h2>Product Representation</h2>
          <p>Many sarees are handcrafted or handwoven. Slight irregularities, texture differences, or weave variations are natural characteristics and should not be considered defects.</p>

          <h2>Order Acceptance & Cancellation</h2>
          <p>Orders are subject to confirmation and acceptance. We may refuse, limit, or cancel orders due to incorrect pricing, product unavailability, suspected fraud, payment issues, or policy violation.</p>

          <h2>Pricing & Payments</h2>
          <p>Payments are processed through approved methods or third-party gateways. Sahanvi Saree does not store customers&apos; card or banking details and is not responsible for third-party payment service failures.</p>

          <h2>Sarees From Other Sellers</h2>
          <p>Some sarees are sold and dispatched by independent sellers approved by Sahanvi. The seller&apos;s name is shown on the saree&apos;s page. You pay Sahanvi, and Sahanvi handles your order support, returns and refunds.</p>

          <h2>Customer Conduct</h2>
          <p>Customers are expected to communicate respectfully with support teams. Abusive or inappropriate behaviour may result in restricted access to services.</p>

          <h2 id="sellers">Seller Rules</h2>
          <p>These rules apply to everyone who sells on Sahanvi. You accept them when you send your seller application.</p>

          <h3>Joining</h3>
          <ul>
            <li>Your shop, PAN, GST and bank details must be true and must belong to you or your business.</li>
            <li>Sahanvi checks every application and may ask for corrections or refuse it.</li>
            <li>Tell us when your details change. A new bank account must be verified again before you can withdraw to it.</li>
          </ul>

          <h3>What you can sell</h3>
          <ul>
            <li>Only handloom and premium fancy sarees. You must say truthfully which one each saree is.</li>
            <li>Photos and descriptions must show the actual saree, including its fabric, colour and any fault.</li>
            <li>Use only photos you took or have permission to use. You allow Sahanvi to show them on its website and social media to promote your sarees.</li>
            <li>Sahanvi reviews each saree before it goes on sale and may send it back or remove it.</li>
          </ul>

          <h3>Price and stock</h3>
          <ul>
            <li>You set your price, before GST. Keep your stock correct, and do not list a saree you cannot send.</li>
            <li>A price change does not affect orders that are already paid.</li>
          </ul>

          <h3>Orders and dispatch</h3>
          <ul>
            <li>Pack every saree in Sahanvi&apos;s packing style, clean and neatly folded, with its tags. Ask us for the packing details before your first order.</li>
            <li>Seal the parcel well, send it to the address shown in your dashboard, and enter the real courier name and tracking number.</li>
            <li>Mark an order as dispatched only after you have handed it to the courier.</li>
            <li>Use the customer&apos;s name, phone number and address only to deliver that order. Do not share them or use them for marketing.</li>
          </ul>

          <h3>Service fee, GST and payment</h3>
          <ul>
            <li>Sahanvi keeps a service fee based on each saree&apos;s price before GST. Your rates are in your seller dashboard, under Payments, from the day you apply. Ask us if you want to know them before that.</li>
            <li>Sahanvi may change the rates. A change applies only to orders paid after it.</li>
            <li>The GST the customer pays is passed on to you. You are responsible for paying it to the government and filing your returns.</li>
            <li>You can withdraw your money after the saree is delivered and the customer&apos;s 24-hour return period has ended, if no return is open.</li>
          </ul>

          <h3>Returns</h3>
          <ul>
            <li>Customers can ask for a return within 24 hours of delivery, with a video of them opening the parcel. The saree must not be used or draped, and must be in its original packing. Sahanvi decides whether to approve it.</li>
            <li>While a return is being reviewed, you cannot withdraw the money for that order. If it is approved, the customer is refunded and you are not paid for it.</li>
          </ul>

          <h3>Pausing or closing a shop</h3>
          <ul>
            <li>Sahanvi may pause or close a shop for false details, fake or wrongly described sarees, false tracking numbers, misuse of customer details, or breaking these rules.</li>
            <li>Orders already paid must still be dispatched. Money you have properly earned remains due to you.</li>
          </ul>

          <p>Questions about selling? Email orders@sahanvi.com or call +91 91605 59999.</p>

          <h2>Governing Law</h2>
          <p>These terms are governed by the laws of India. Any dispute will be subject to the jurisdiction of the competent courts in India.</p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
