import { food, ease } from "./FoodMotion";
export const notes = [
  [
    "Dough",
    "Wheat flour",
    "A slow rise fills the dough with tiny air pockets. They puff up in the oven and leave a chewy rim.",
  ],
  [
    "Tomato",
    "Crushed red",
    "Crushed tomatoes spread right to the rim. A little acidity cuts through the rich cheese.",
  ],
  [
    "Cheese",
    "Mozzarella",
    "Mozzarella melts into creamy pools. Look for the small golden blisters where the heat hits first.",
  ],
  [
    "Basil",
    "Fresh leaves",
    "Torn basil leaves go on at the end so their peppery aroma survives the heat.",
  ],
  [
    "Chilli",
    "Mild heat",
    "A pinch of chilli flakes adds a gentle kick without overpowering the tomato.",
  ],
  [
    "Olive oil",
    "Final drizzle",
    "A thin drizzle of olive oil catches the light. All six slices come together in one pizza.",
  ],
];
export const step = Math.PI / 3;
export function pose(p: number, j: number) {
  const k = j + 1,
    lift = ease((0.495 - Math.abs(k - p)) / 0.44);
  const angle = Math.min(6, Math.floor(p) + ease(((p % 1) - 0.08) / 0.84)) * step;
  return { lift, angle: angle - (j + 1) * step, flip: Math.PI * ease((lift - 0.08) / 0.89) };
}
export function Slices({ p }: { p: number }) {
  return (
    <div className="flat">
      {notes.map(([label], j) => {
        const { angle, lift, flip } = pose(p, j);
        return (
          <div
            key={label}
            className="wedge"
            style={{
              transform: `rotate(${-angle}rad) translateY(${-1 - lift * 5}%) rotateY(${flip}rad)`,
            }}
          >
            <img src={food("pizza")} alt="" style={{ transform: `rotate(${-(j + 1) * 60}deg)` }} />
            {lift > 0.5 && (
              <b style={{ transform: `rotateY(180deg)` }}>
                {label}
                <small>{notes[j][1]}</small>
              </b>
            )}
          </div>
        );
      })}
    </div>
  );
}
