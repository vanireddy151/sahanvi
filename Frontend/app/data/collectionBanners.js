import { media } from "./media";

// The photo at the top of each collection page. `focus` keeps the face and
// saree in view. Several collections share a photo until each has its own.
const loom = {
  src: "/assets/traditional-handloom.jpg",
  focus: "50% 62%",
  credit: { text: "Photo: Selvaganesh17, CC BY-SA 3.0", href: "https://commons.wikimedia.org/wiki/File:Silk_Handloom_Salem_TN_-_5.jpg" }
};
const orange = { src: "/assets/showcase/orange-gold-drape.jpg", focus: "50% 22%" };
const indigo = { src: media.homeSliderImage, focus: "50% 38%" };
const yellow = { src: "/assets/banner-yellow-silk.jpg", focus: "50% 3%" };
const red = { src: "/assets/showcase/red-zari-stripes.jpg", focus: "50% 60%" };
const pinkDrape = { src: "/assets/banner-pink-floral.jpg", focus: "50% 35%" };
const pink = { src: "/assets/showcase/pink-floral.jpg", focus: "50% 24%" };
const sage = { src: "/assets/showcase/sage-floral.jpg", focus: "50% 24%" };
const gold = { src: "/assets/showcase/gold-pink-blouse.jpg", focus: "50% 32%" };
const aqua = { src: "/assets/showcase/aqua-floral.jpg", focus: "50% 14%" };

export const collectionBanners = {
  "Kanjivaram Silks": orange,
  Pochampally: loom,
  "Banaras Silks": indigo,
  "Gadwal Pattu": yellow,
  "Mysore Silk": red,
  "Paithani Silk": pinkDrape,
  "Paithani Yellow": yellow,
  "Jamdani Silk": sage,
  "Muga Silk": gold,
  Tussar: gold,
  Organza: sage,
  Ikkat: loom,
  "Patola Silk": red,
  "Patan Patola": loom,
  "Chanderi Silk": aqua,
  "Kota Silk": aqua,
  "Linen Silk": aqua,
  "Kora Silk": sage,
  "Semi Kota": aqua,
  "Soft Silk": pinkDrape,
  "Uppada Silk": pink,
  Kalamkari: loom,
  "Sahanvi Vintage": orange,
  "New arrivals": pink
};
