// The first photo is shown large. `alt` describes only what can be seen.
const photo = (name, alt) => ({ src: `/assets/showcase/${name}.jpg`, alt });

export const showcase = [
  photo("purple-gold-checks", "Purple saree with gold checks, a gold border and a pink edge, worn with traditional jewellery"),
  photo("orange-gold-drape", "Dark saree with a bright orange and gold pallu and temple jewellery"),
  photo("aqua-floral", "Aqua blue saree with large pink flowers, a gold border and a pink blouse"),
  photo("sage-floral", "Sheer sage green saree covered in embroidered pink and blue flowers"),
  photo("pink-floral", "Pink saree with woven flowers in orange and purple and a wide gold border"),
  photo("gold-tissue", "Shimmering pale gold saree with a bright pink blouse"),
  photo("gold-pink-blouse", "Pale gold saree with fine red lines, seen close up")
];
