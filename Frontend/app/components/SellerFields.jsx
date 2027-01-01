import { states } from "../data/states";

export default function SellerFields({ value = {} }) {
  const pickup = value.pickupAddress || {};
  return (
    <>
      <label>Shop or weaver name<input name="shopName" defaultValue={value.shopName} maxLength={80} required /><small>Buyers see this next to your sarees.</small></label>
      <div className="sv-form-pair">
        <label>Your name<input name="contactName" autoComplete="name" defaultValue={value.contactName} required /></label>
        <label>Mobile number<input name="phone" type="tel" inputMode="numeric" autoComplete="tel" defaultValue={value.phone} required /></label>
      </div>
      <label>What do you weave or sell?<input name="craft" defaultValue={value.craft} placeholder="Gadwal and Pochampally silk" /></label>
      <label>Pickup address<input name="line" autoComplete="street-address" defaultValue={pickup.line} required /></label>
      <div className="sv-form-pair">
        <label>Town or city<input name="city" defaultValue={pickup.city} required /></label>
        <label>PIN code<input name="pincode" inputMode="numeric" pattern="[1-9][0-9]{5}" title="6-digit PIN code" defaultValue={pickup.pincode} required /></label>
        <label>State<select name="state" defaultValue={pickup.state || ""} required><option value="" disabled>Choose</option>{states.map((state) => <option key={state}>{state}</option>)}</select></label>
        <label>GSTIN, if you have one<input name="gstin" defaultValue={value.gstin} maxLength={15} /></label>
      </div>
    </>
  );
}

export function readSeller(form) {
  const { line, city, state, pincode, ...rest } = Object.fromEntries(new FormData(form));
  return { ...rest, pickupAddress: { line, city, state, pincode } };
}
