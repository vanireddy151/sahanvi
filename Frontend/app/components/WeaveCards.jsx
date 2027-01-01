import Link from "next/link";
import { imageSrc, typePath } from "../lib/shop";
import Weave from "./Weave";

// Each card shows a saree of that type that is really on sale, or the weave's
// pattern until there is one.
export default function WeaveCards({ types, sarees }) {
  return (
    <div className="sv-weaves">
      {types.map((type) => {
        const own = (sarees || []).filter((saree) => saree.type === type);
        return (
          <Link key={type} href={typePath(type)} className="sv-weave-tile">
            <span className="sv-weave-photo">{own[0]?.imageUrl ? <img src={imageSrc(own[0].imageUrl)} alt="" loading="lazy" /> : <Weave type={type} />}</span>
            <b>{type}</b>
            {sarees ? <small>{own.length ? `${own.length} saree${own.length === 1 ? "" : "s"}` : "Coming soon"}</small> : null}
          </Link>
        );
      })}
    </div>
  );
}
