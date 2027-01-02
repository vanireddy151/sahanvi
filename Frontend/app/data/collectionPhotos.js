// Shown on a collection's card until it has a saree in stock. These are
// Sahanvi's own photos, cropped 4 by 5; change one here if it shows a
// different weave.
const photo = (name) => `/assets/collections/${name}.jpg`;

export const collectionPhotos = {
  "Kanjivaram Silks": photo("kanjivaram"),
  Pochampally: photo("pochampally"),
  "Banaras Silks": photo("banaras"),
  "Gadwal Pattu": photo("gadwal"),
  "Mysore Silk": photo("mysore"),
  "Paithani Silk": photo("paithani"),
  "Paithani Yellow": photo("gadwal"),
  "Jamdani Silk": photo("jamdani"),
  "Muga Silk": photo("tussar"),
  Tussar: photo("tussar"),
  Organza: photo("organza"),
  Ikkat: "/assets/fabrics/loom-silk.jpg",
  "Patola Silk": "/assets/fabrics/zari.jpg",
  "Patan Patola": photo("pochampally"),
  "Chanderi Silk": photo("chanderi"),
  "Kota Silk": photo("kota"),
  "Linen Silk": photo("linen"),
  "Kora Silk": photo("sage"),
  "Semi Kota": photo("chanderi"),
  "Soft Silk": photo("soft"),
  "Uppada Silk": photo("uppada"),
  Kalamkari: photo("kalamkari"),
  "Sahanvi Vintage": photo("paithani")
};
