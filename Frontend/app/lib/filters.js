export const filterFields = [
  ["type", "Saree type"],
  ["colour", "Body colour"],
  ["material", "Material"],
  ["design", "Design"],
  ["border", "Border"],
  ["blouse", "Blouse"],
  ["zariColour", "Zari colour"],
  ["weave", "Weave"],
  ["palluColour", "Pallu colour"],
  ["occasion", "Occasion"],
  ["kind", "Handloom or fancy"]
];

export const values = (value) => (Array.isArray(value) ? value : value ? [value] : []);

// Any of the ticked options in a group will do, but every group must agree.
export const matches = (saree, selected, price) =>
  Object.entries(selected).every(([field, wanted]) => !wanted.length || values(saree[field]).some((value) => wanted.includes(value))) &&
  (!price || (saree.price >= price[0] && saree.price <= price[1]));
