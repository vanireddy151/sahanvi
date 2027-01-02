import { media } from "./media";

// Shown on a collection's card until it has a saree in stock. These are
// Sahanvi's own photos; change one here if it shows a different weave.
const showcase = (name) => `/assets/showcase/${name}.jpg`;

export const collectionPhotos = {
  "Kanjivaram Silks": "/assets/reels/midnight-blue.jpg",
  Pochampally: showcase("red-navy-gold"),
  "Banaras Silks": showcase("purple-gold-checks"),
  "Gadwal Pattu": "/assets/banner-yellow-silk.jpg",
  "Paithani Silk": showcase("orange-gold-drape"),
  Ikkat: "/assets/fabrics/loom-silk.jpg",
  Organza: "/assets/collections/sage-organza.jpg",
  "Uppada Silk": showcase("pink-floral"),
  "Mysore Silk": showcase("red-zari-stripes"),
  "Patola Silk": "/assets/fabrics/zari.jpg",
  "Chanderi Silk": showcase("aqua-floral"),
  Tussar: showcase("gold-pink-blouse"),
  Kalamkari: "/assets/reels/saree-collection.jpg",
  "Jamdani Silk": media.homeSliderImage,
  "Linen Silk": "/assets/reels/peach-organza.jpg",
  "Kota Silk": media.bannerPerson2,
  "Paithani Yellow": "/assets/banner-yellow-silk.jpg",
  "Muga Silk": showcase("gold-pink-blouse"),
  "Patan Patola": showcase("red-navy-gold"),
  "Kora Silk": showcase("sage-floral"),
  "Semi Kota": showcase("aqua-floral"),
  "Soft Silk": "/assets/banner-pink-floral.jpg",
  "Sahanvi Vintage": showcase("orange-gold-drape")
};
