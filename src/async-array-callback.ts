import type { Context, ESTree } from "@oxlint/plugins";
import { defineRule } from "@oxlint/plugins";

type MessageId = "dropped" | "floating" | "misread";

const MESSAGE_BY_METHOD = new Map<string, MessageId>([
  ["every", "misread"],
  ["filter", "misread"],
  ["find", "misread"],
  ["findIndex", "misread"],
  ["findLast", "misread"],
  ["findLastIndex", "misread"],
  ["flatMap", "misread"],
  ["forEach", "dropped"],
  ["map", "floating"],
  ["reduce", "misread"],
  ["reduceRight", "misread"],
  ["some", "misread"],
  ["sort", "misread"],
  ["toSorted", "misread"],
]);

const COMBINATORS = new Set(["all", "allSettled", "any", "race"]);

const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);

const isCombinatorCall = (node: ESTree.Node): boolean =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  node.callee.object.type === "Identifier" &&
  node.callee.object.name === "Promise" &&
  node.callee.property.type === "Identifier" &&
  COMBINATORS.has(node.callee.property.name);

const isAwaitedLoop = (node: ESTree.Node, child: ESTree.Node): boolean =>
  node.type === "ForOfStatement" && node.await && node.right === child;

const isFlattenedCallback = (node: ESTree.Node): boolean =>
  node.type === "ArrowFunctionExpression" &&
  !node.async &&
  node.parent.type === "CallExpression" &&
  node.parent.arguments[0] === node &&
  node.parent.callee.type === "MemberExpression" &&
  node.parent.callee.property.type === "Identifier" &&
  node.parent.callee.property.name === "flatMap";

const isCollected = (node: ESTree.Node): boolean => {
  let child = node;
  let current = node.parent;

  while (current !== null && (!FUNCTION_TYPES.has(current.type) || isFlattenedCallback(current))) {
    if (isCombinatorCall(current) || isAwaitedLoop(current, child)) {
      return true;
    }

    child = current;
    current = current.parent;
  }

  return false;
};

const isCollectedLater = (node: ESTree.CallExpression, context: Context): boolean => {
  const declarator = node.parent;

  if (declarator.type !== "VariableDeclarator" || declarator.init !== node) {
    return false;
  }

  return context.sourceCode
    .getDeclaredVariables(declarator)
    .some((variable) =>
      variable.references.some(
        ({ identifier }) => identifier !== declarator.id && isCollected(identifier),
      ),
    );
};

const awaitsAccumulator = (node: ESTree.CallExpression, context: Context): boolean => {
  const [callback] = node.arguments;

  const [accumulator] =
    callback === undefined ? [] : context.sourceCode.getDeclaredVariables(callback);

  return (
    accumulator?.references.some(
      ({ identifier }) => identifier.parent.type === "AwaitExpression",
    ) ?? false
  );
};

const methodOf = (node: ESTree.CallExpression): string | undefined => {
  const [callback] = node.arguments;

  const isAsyncCallback =
    (callback?.type === "ArrowFunctionExpression" || callback?.type === "FunctionExpression") &&
    callback.async;

  return isAsyncCallback &&
    node.callee.type === "MemberExpression" &&
    !node.callee.computed &&
    node.callee.property.type === "Identifier"
    ? node.callee.property.name
    : undefined;
};

// shortcut: the receiver's type is unknown, so a stream or an async iterator named like an array method is reported too; read the type once this plugin runs type-aware.
const noAsyncArrayCallbackRule = defineRule({
  create(context) {
    return {
      CallExpression(node) {
        const method = methodOf(node) ?? "";
        const messageId = MESSAGE_BY_METHOD.get(method);

        if (messageId === undefined) {
          return;
        }

        const isSound =
          messageId === "floating"
            ? isCollected(node) || isCollectedLater(node, context)
            : method.startsWith("reduce") && awaitsAccumulator(node, context);

        if (isSound) {
          return;
        }

        context.report({ data: { method }, messageId, node: node.callee });
      },
    };
  },
  meta: {
    docs: {
      description:
        "Disallow an async callback in an array method that does not await it; only a `.map()` handed to a `Promise` combinator collects its promises.",
    },
    messages: {
      dropped:
        "`.forEach()` drops the promise an async callback returns: nothing waits for it and its rejection is unhandled. Use `for...of` with `await`, or `await Promise.all(items.map(...))`.",
      floating:
        "Nothing awaits the promises this `.map()` makes. Pass the array to `await Promise.all(...)`, or use `for...of` with `await`.",
      misread:
        "`.{{method}}()` does not await its callback, so it works on the promise and never on the value behind it. Resolve the values first with `await Promise.all(items.map(...))`, or use `for...of` with `await`.",
    },
    type: "problem",
  },
});

export { noAsyncArrayCallbackRule };
