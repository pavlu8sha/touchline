import { empty, type Plan, type Listing } from "./data.ts";
export function split(price: number) {
  if (!Number.isSafeInteger(price) || price < 1 || price > 100000)
    throw Error("price");
  // Whole RUB as input, kopecks for calculations.
  const gross = price * 100,
    fee = price * 15;
  return { gross, fee, net: gross - fee };
}
export function saleCopy(source: Plan): Plan {
  return {
    ...empty(),
    title: source.title,
    age: source.age,
    players: source.players,
    goal: source.goal,
    time: source.time,
    blocks: source.blocks.map(({ exercise, min, phase }) => ({
      min,
      phase,
      note: "",
      exercise: exercise ? structuredClone(exercise) : undefined,
    })),
  };
}
export function purchase(items: Listing[], id: string) {
  const entry = items.find((a) => a.id === id);
  if (!entry?.published || entry.purchased) return items;
  return items.map((a) => (a.id === id ? { ...a, purchased: true } : a));
}
