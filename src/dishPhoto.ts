// Size labels are catalogue variants of the same recipe. Keep the photo stable
// across menu searches, restaurant pages, pagination and Genie suggestions.
export function dishPhotoKey(dish: { id: string; name: string }) {
  const recipe = dish.name
    .split(" (", 1)[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const alternate =
    (recipe === "rava-upma" || recipe === "medu-vada") && Number(dish.id.slice(1)) % 2 === 0;
  return "dish-" + recipe + (alternate ? "-alt" : "");
}
