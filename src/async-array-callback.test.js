import { describeRule } from "./rule-cases.js";

const DROPPED = "`.forEach()` drops the promise";
const FLOATING = "Nothing awaits the promises this `.map()` makes.";

const inAsync = (body) => `declare const items: Array<number>;
declare const groups: Array<Array<number>>;
declare const load: (item: number) => Promise<number>;

export const run = async () => {
  ${body}
};`;

const MISREAD_METHODS = [
  "every",
  "filter",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "flatMap",
  "some",
  "sort",
  "toSorted",
];

describeRule("no-async-array-callback", [
  {
    code: inAsync("items.forEach(async (item) => {\n    await load(item);\n  });"),
    expected: 1,
    message: DROPPED,
    name: "an async arrow in forEach",
  },
  {
    code: inAsync("items.forEach(async function each(item) {\n    await load(item);\n  });"),
    expected: 1,
    message: DROPPED,
    name: "an async function expression in forEach",
  },
  ...MISREAD_METHODS.map((method) => ({
    code: inAsync(`return items.${method}(async (item) => (await load(item)) > 1);`),
    expected: 1,
    message: `\`.${method}()\` does not await its callback`,
    name: `an async callback in ${method}`,
  })),
  {
    code: inAsync("return items.reduce(async (total, item) => total + (await load(item)), 0);"),
    expected: 1,
    message: "`.reduce()` does not await its callback",
    name: "a reduce that never awaits its accumulator",
  },
  {
    code: inAsync(
      "return items.reduceRight(async (total, item) => total + (await load(item)), 0);",
    ),
    expected: 1,
    message: "`.reduceRight()` does not await its callback",
    name: "a reduceRight that never awaits its accumulator",
  },
  {
    code: inAsync("items.map(async (item) => load(item));"),
    expected: 1,
    message: FLOATING,
    name: "a map whose result is discarded",
  },
  {
    code: inAsync("const loaded = items.map(async (item) => load(item));\n  return loaded.length;"),
    expected: 1,
    message: FLOATING,
    name: "a map kept in a variable nothing awaits",
  },
  {
    code: inAsync("return items.map(async (item) => load(item));"),
    expected: 1,
    message: FLOATING,
    name: "a map returned as an array of promises",
  },
  {
    code: inAsync("items?.map(async (item) => load(item));"),
    expected: 1,
    message: FLOATING,
    name: "a map behind an optional chain",
  },
  {
    code: inAsync(
      "await Promise.all(\n    items.map(async (item) => {\n      items.map(async (inner) => load(inner));\n\n      return load(item);\n    }),\n  );",
    ),
    expected: 1,
    message: FLOATING,
    name: "a map inside a callback that Promise.all collects",
  },
  {
    code: inAsync(
      "await Promise.all(groups.map((group) => group.map(async (item) => load(item))));",
    ),
    expected: 1,
    message: FLOATING,
    name: "a nested map that Promise.all does not flatten",
  },
  {
    code: inAsync("await Promise.all(items.map(async (item) => load(item)));"),
    expected: 0,
    name: "a map passed to Promise.all",
  },
  ...["allSettled", "any", "race"].map((combinator) => ({
    code: inAsync(`await Promise.${combinator}(items.map(async (item) => load(item)));`),
    expected: 0,
    name: `a map passed to Promise.${combinator}`,
  })),
  {
    code: inAsync("return Promise.all(items.map(async (item) => load(item)));"),
    expected: 0,
    name: "a map returned inside Promise.all",
  },
  {
    code: inAsync("await Promise.all([...items.map(async (item) => load(item)), load(1)]);"),
    expected: 0,
    name: "a map spread into the array Promise.all takes",
  },
  {
    code: inAsync("await Promise.all(items.filter(Boolean).map(async (item) => load(item)));"),
    expected: 0,
    name: "a map at the end of a chain passed to Promise.all",
  },
  {
    code: inAsync(
      "const tasks = items.map(async (item) => load(item));\n\n  await Promise.allSettled(tasks);",
    ),
    expected: 0,
    name: "a map kept in a variable that Promise.allSettled takes",
  },
  {
    code: inAsync(
      "const tasks = items.map(async (item) => load(item));\n\n  await Promise.all([...tasks, load(1)]);",
    ),
    expected: 0,
    name: "a map kept in a variable spread into Promise.all",
  },
  {
    code: inAsync(
      "for await (const value of items.map(async (item) => load(item))) {\n    await load(value);\n  }",
    ),
    expected: 0,
    name: "a map iterated with for await",
  },
  {
    code: inAsync(
      "await Promise.all(groups.flatMap((group) => group.map(async (item) => load(item))));",
    ),
    expected: 0,
    name: "a map flattened by flatMap into Promise.all",
  },
  {
    code: inAsync(
      "return items.reduce(\n    async (pending, item) => [...(await pending), await load(item)],\n    Promise.resolve([] as Array<number>),\n  );",
    ),
    expected: 0,
    name: "a reduce that awaits its accumulator to run in sequence",
  },
  {
    code: inAsync("return items.map((item) => item + 1).filter((item) => item > 1);"),
    expected: 0,
    name: "synchronous callbacks",
  },
  {
    code: `declare const Effect: { forEach: (items: Array<number>, each: (item: number) => Promise<void>) => void };\n\nEffect.forEach([1], async () => {});`,
    expected: 0,
    name: "an async callback that is not the first argument",
  },
  {
    code: `declare const map: (each: (item: number) => Promise<number>) => void;\n\nmap(async (item) => item);`,
    expected: 0,
    name: "a function named map that is not a method",
  },
  {
    code: `import { expect, it } from "vitest";\n\nit("loads", async () => {\n  const loaded = await Promise.all([1, 2].map(async (item) => item));\n\n  expect(loaded).toHaveLength(2);\n});`,
    expected: 0,
    name: "a collected map in a test",
  },
]);
