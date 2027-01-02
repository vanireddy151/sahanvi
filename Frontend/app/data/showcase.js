// The first photo is shown large when the rows still come out even (7, 12 or
// 17 photos); otherwise all are the same size. `alt` describes only what can be seen.
const photo = (name, alt) => ({ src: `/assets/showcase/${name}.jpg`, alt });

export const showcase = [
  photo("red-navy-gold", "Bright red saree with a wide navy border, woven pink bands and gold flowers, worn with a gold and pearl necklace"),
  photo("purple-gold-checks", "Purple saree with gold checks, a gold border and a pink edge, worn with traditional jewellery"),
  photo("orange-gold-drape", "Dark saree with a bright orange and gold pallu and temple jewellery"),
  photo("red-zari-stripes", "Red saree with fine gold stripes and a gold border, draped from a clay pot to show its orange and gold pallu"),
  photo("aqua-floral", "Aqua blue saree with large pink flowers, a gold border and a pink blouse"),
  photo("sage-floral", "Sheer sage green saree covered in embroidered pink and blue flowers"),
  photo("pink-floral", "Pink saree with woven flowers in orange and purple and a wide gold border"),
  photo("gold-pink-blouse", "Shimmering pale gold saree with fine red lines and a bright pink blouse")
];
