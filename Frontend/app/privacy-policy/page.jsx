import Header from "../components/Header";
import Footer from "../components/Footer";

export default function PrivacyPage() {
  return (
    <div className="next-page">
      <Header />
      <main className="policy-page">
        <article className="policy-panel">
          <h1>Privacy Policy</h1>
          <p>This policy explains what Sahanvi Handloom Sarees collects, why, and who can see it. It covers both buyers and sellers.</p>

          <h2>If You Buy</h2>
          <p>We collect:</p>
          <ul>
            <li>Your name, email address, mobile number and password. We store the password only in a scrambled form that we cannot read.</li>
            <li>Your delivery address and the sarees you order.</li>
            <li>The payment reference from Razorpay. You enter your card, UPI or bank details with Razorpay, and we do not receive or store them.</li>
            <li>Return requests, with the video of you opening the parcel, and messages you send us. Only the Sahanvi team can watch the video.</li>
          </ul>
          <p>If you buy without signing in, we create an account with your email and mobile number when you pay, so you can follow your order.</p>
          <p>We use these to take payment, deliver your order, send you updates, handle returns and refunds, and answer your questions.</p>
          <p>If you ask about a saree, start to pay but do not finish, or try sarees in the Digital Trial Room, our team may call, message or email you once or twice to offer help with buying. They see your name, contact details and the sarees, never your Trial Room photo or pictures. Tell us if you do not want this, and we will stop.</p>

          <h2 id="social">If You Meet Us on Instagram or Facebook</h2>
          <p>If you comment on our posts to ask about buying, our team sees your profile name and comment in our own system so that they can reply. If you fill in a form on one of our ads, Meta gives us the name, phone number and answer you entered, and we use them only to contact you about sarees.</p>

          <h2 id="sellers">If You Sell</h2>
          <p>We also collect:</p>
          <ul>
            <li>Your shop name, business details, experience, pickup address and mobile number.</li>
            <li>Your PAN number and a photo of the PAN card, and your GSTIN if you have one.</li>
            <li>Your bank account details and a photo of a cancelled cheque or passbook.</li>
            <li>Photos of your sarees, and your weaver card or Silk or Handloom Mark number if you give one.</li>
          </ul>
          <p>We use these to check who you are, approve your shop, pay you, and keep the records the law requires. We do not ask for your Aadhaar card. Please do not send it.</p>
          <p>PAN and bank account numbers are stored encrypted. The photos of your PAN card and cheque or passbook are kept private, and only the Sahanvi team can open them. Buyers can see your shop name, craft, town and saree listings, but not your phone number, full address, PAN or bank details.</p>

          <h2>Who We Share Information With</h2>
          <p>We do not sell or rent your information. We share only what is needed, with:</p>
          <ul>
            <li><b>The seller of your saree:</b> your name, mobile number and delivery address, so they can send your order. Our <a className="sv-link" href="/terms-conditions#sellers">seller rules</a> do not allow them to use these for anything else.</li>
            <li><b>Couriers:</b> your name, mobile number and address, for delivery.</li>
            <li><b>Razorpay:</b> buyers&apos; payment and contact details, and sellers&apos; details where needed to pay them.</li>
            <li><b>Companies that run our website:</b> hosting, database, photo storage and email services that store or send information for us.</li>
            <li><b>Government authorities:</b> where the law requires it, such as for tax.</li>
          </ul>
          <p>Some of these companies may store information outside India.</p>

          <h2 id="try-on">If You Use the Digital Trial Room</h2>
          <p>Where this is offered, you can take or upload your photo to see our sarees on you. Use only your own photo, and only if you are 18 or older.</p>
          <p>We send your photo to Google, whose AI makes the picture, and to nobody else. We use Google&apos;s paid service, where Google says it does not use photos to improve its products. Google may keep the photo and the picture for up to 55 days, only to detect misuse, and its staff may look at ones its systems flag. It may do this outside India.</p>
          <p>We do not save your photo. It stays in your own browser until you close the page or sign out. The finished pictures are kept in your private library for 7 days and are then deleted automatically, and you can delete them sooner. Only you can see them on our website. We never use your photo or pictures for advertising. Pictures made this way carry an invisible mark showing that AI made them.</p>
          <p>We keep a record of your payment, and, with each picture, which saree you tried and that you agreed to this.</p>

          <h2>Photos of Customers</h2>
          <p>Photos in Client Diaries are shown with the customer&apos;s permission. Write to us if you want yours removed.</p>

          <h2>Cookies and Your Browser</h2>
          <p>Our website does not use advertising or tracking cookies. It saves your sign-in, cart, wishlist and chosen Trial Room sarees in your own browser so they are there when you return. If you come from one of our posts or ads, it remembers which one until you close the page, and adds that to your message or order. Signing out removes the sign-in, and clearing your browser data removes the rest. Razorpay&apos;s payment window may use its own cookies, and so may Instagram if you play one of its videos on our site.</p>

          <h2>How Long We Keep Information</h2>
          <p>We keep your account details while your account is open. We keep order, payment and tax records for as long as the law requires, even if you close your account.</p>

          <h2>Your Choices</h2>
          <p>You can ask us for a copy of your information, ask us to correct or delete it, or withdraw your permission. Write to orders@sahanvi.com from your registered email address. We may have to keep some records, such as tax and payment records, where the law requires it.</p>

          <h2>Safety</h2>
          <p>We limit who can see your information and protect it in storage, but no website can promise complete safety. If something goes wrong that affects your information, we will tell you and the authorities as the law requires.</p>

          <h2>Other Websites</h2>
          <p>Our website links to others, such as Instagram and Facebook. Their own privacy policies apply there.</p>

          <h2>Contact Us</h2>
          <p>For privacy questions, requests or complaints, email orders@sahanvi.com or call +91 91605 59999.</p>
          <p>Last updated: 2 January 2027.</p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
