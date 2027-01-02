import Header from "../components/Header";
import Footer from "../components/Footer";

export default function ReturnPage() {
  return (
    <div className="next-page">
      <Header />
      <main className="policy-page">
        <article className="policy-panel">
          <h1>Return & Exchange Policy</h1>
          <p>At Sahanvi Saree, every saree is thoughtfully handcrafted and carefully inspected before it reaches you. Return and exchange requests are reviewed by the Sahanvi team and processed according to the policy below.</p>

          <h2 id="video">Record a Video When You Open the Parcel</h2>
          <p>Please record one video as you open your parcel. <b>We cannot accept a return, even for damage, without this video.</b></p>
          <ul>
            <li>Start before you open the parcel, and show that it is sealed, with the address label.</li>
            <li>Record without stopping or cutting, until the saree is fully out of its packing.</li>
            <li>Show any damage clearly and close up.</li>
          </ul>

          <h2>Eligibility</h2>
          <ul>
            <li>The saree must not be used, draped, worn or washed, and must be in its original condition.</li>
            <li>It must come back in its original Sahanvi packing, folded as you received it, with its tags, invoice copy, labels and barcode stickers. Our sarees are premium pieces, and the packing is part of them.</li>
            <li>The request must be initiated within 24 hours of delivery.</li>
            <li>Only one return or exchange request will be accepted per order.</li>
          </ul>

          <h2>Not Considered Defects</h2>
          <p>Minor colour variation due to lighting or display settings, natural handwoven variations, and personal preference around texture, colour, weave, design, or fabric feel will not be treated as defects.</p>

          <h2>Non-Returnable Products</h2>
          <p>Sarees with blouse stitching, fall/pico, tassel work, blouse detachment, custom tailoring, clearance offers, or signs of use, perfume, stains, damage, or tampering are not eligible for return, exchange, or refund.</p>

          <h2>Return Process</h2>
          <p>Within 24 hours of delivery, sign in, open My orders, choose Request a return and upload your opening video. If the video does not upload, email it to orders@sahanvi.com within the same 24 hours with your order number. We watch the video and tell you our decision. After approval, pack the saree in its original Sahanvi packing and send it by a reliable courier with tracking.</p>
          <p>We check the saree again when it reaches us. If it has been used or draped, or its Sahanvi packing is missing, we may refuse the return and send it back to you.</p>

          <h2>Refunds & Shipping</h2>
          <p>Approved refunds are paid back to your original payment method within 7 days of your return request. If the issue is not attributable to Sahanvi Saree, return shipping charges are borne by the customer.</p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
