import { expect, it } from "vitest";
import { getMoonPhaseName } from "../moon";

it("names every phase with one short word", () => {
  const names = Array.from({ length: 100 }, (_, i) => getMoonPhaseName(i / 100));
  expect(names.every((n) => /^\S{1,10}$/.test(n))).toBe(true);
  expect([0, 0.12, 0.25, 0.5, 0.75, 0.88, 0.99].map(getMoonPhaseName)).toEqual([
    "Neumond", "Zunehmend", "Halbmond", "Vollmond", "Halbmond", "Abnehmend", "Neumond",
  ]);
});
