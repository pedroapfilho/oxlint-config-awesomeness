import type { Comment, ESTree } from "@oxlint/plugins";
import { defineRule } from "@oxlint/plugins";

import { groupRuns, shortcutOf } from "./comment-runs.js";

const LOGGER_PATTERN = /^(?:console|log|\w*logger)$/iv;

const GUARD_PATTERN =
  /\b(?:parse|decode)\w*\(|\bnew (?:URL|RegExp)\(|\bIntl\.\w+\(|\b(?:atob|BigInt)\(|\b(?:local|session)Storage\b|\.(?:get|set|remove)Item\(/v;

const AWAIT_PATTERN = /\bawait\b/v;

const IGNORE_ONLY_PATTERN =
  /^[\s*]*(?:ignored?(?: (?:it|this|errors?|the error))?|no-?op|nothing(?: to do)?|do nothing|swallow(?:ed)?(?: (?:it|errors?|the error))?|silent(?:ly)?(?: (?:fail|ignored?))?|intentional(?:ly)?(?: (?:empty|blank|ignored|left (?:empty|blank)))?|empty|pass)[\s.!]*$/iv;

const BODY_READERS = new Set(["formData", "json", "text"]);
const CONTROL_FLOW = new Set(["BreakStatement", "ContinueStatement", "EmptyStatement"]);
const FUNCTIONS = "ArrowFunctionExpression, FunctionDeclaration, FunctionExpression";
const FUNCTIONS_EXIT = `:matches(${FUNCTIONS}):exit`;

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function;

type Frame = {
  acts: boolean;
  depth: number;
  falls: boolean;
  logs: boolean;
  node: ESTree.Node;
};

const unwrap = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "UnaryExpression") {
    return unwrap(node.argument);
  }

  return node.type === "TSAsExpression" ||
    node.type === "TSSatisfiesExpression" ||
    node.type === "TSNonNullExpression"
    ? unwrap(node.expression)
    : node;
};

const isDummy = (node: ESTree.Node): boolean => {
  const value = unwrap(node);

  return (
    value.type === "Literal" ||
    (value.type === "Identifier" && value.name === "undefined") ||
    (value.type === "TemplateLiteral" && value.expressions.length === 0) ||
    (value.type === "ArrayExpression" && value.elements.length === 0) ||
    (value.type === "ObjectExpression" && value.properties.length === 0)
  );
};

const isLogger = (node: ESTree.Node): boolean => {
  if (node.type === "Identifier") {
    return LOGGER_PATTERN.test(node.name);
  }

  return (
    node.type === "MemberExpression" &&
    (isLogger(node.object) || (!node.computed && isLogger(node.property)))
  );
};

const isLoggingCall = (node: ESTree.CallExpression): boolean =>
  node.callee.type === "MemberExpression" && isLogger(node.callee.object);

const methodOf = (node: ESTree.Node | undefined): string | undefined =>
  node?.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  node.callee.property.type === "Identifier"
    ? node.callee.property.name
    : undefined;

const isCatchHandler = (node: ESTree.Node): boolean =>
  methodOf(node.parent ?? undefined) === "catch" &&
  node.parent?.type === "CallExpression" &&
  node.parent.arguments[0] === node;

const literalOf = (node: ESTree.Node | null | undefined): string | undefined =>
  node?.type === "Literal" ? `${typeof node.value}:${String(node.value)}` : undefined;

const returnedLiteral = (statement: ESTree.Node | undefined): string | undefined =>
  statement?.type === "ReturnStatement" ? literalOf(statement.argument) : undefined;

const resultOf = (node: ESTree.Node | undefined): string | undefined =>
  node?.type === "ArrowFunctionExpression" ? literalOf(node.body) : undefined;

const areDistinct = (first: string | undefined, second: string | undefined): boolean =>
  first !== undefined && second !== undefined && first !== second;

const answersWithLiteral = (node: ESTree.CatchClause, attempt: ESTree.BlockStatement): boolean =>
  node.body.body.length === 1 &&
  areDistinct(returnedLiteral(attempt.body.at(-1)), returnedLiteral(node.body.body[0]));

const isSettledAnswer = (handler: FunctionNode, promise: ESTree.Node): boolean =>
  methodOf(promise) === "then" &&
  promise.type === "CallExpression" &&
  areDistinct(resultOf(promise.arguments[0]), resultOf(handler));

const readsBody = (promise: ESTree.Node): boolean =>
  promise.type === "CallExpression" &&
  promise.arguments.length === 0 &&
  BODY_READERS.has(methodOf(promise) ?? "");

const isExemptHandler = (handler: FunctionNode): boolean => {
  const call = handler.parent;

  const promise =
    call.type === "CallExpression" && call.callee.type === "MemberExpression"
      ? call.callee.object
      : undefined;

  return promise !== undefined && (readsBody(promise) || isSettledAnswer(handler, promise));
};

const isReason = (comment: Comment): boolean => !IGNORE_ONLY_PATTERN.test(comment.value);

const isControlFlow = (statement: ESTree.Node): boolean =>
  CONTROL_FLOW.has(statement.type) ||
  (statement.type === "ReturnStatement" && statement.argument === null);

const isLeftAlone = (
  frame: Frame,
  body: ESTree.BlockStatement,
  comments: ReadonlyArray<Comment>,
): boolean => {
  const isCoreEmpty =
    frame.node.type === "CatchClause" && body.body.length === 0 && comments.length === 0;

  return isCoreEmpty || (body.body.every(isControlFlow) && comments.some(isReason));
};

const noSilentCatchRule = defineRule({
  create(context) {
    const { sourceCode } = context;
    const frames: Array<Frame> = [];
    let depth = 0;

    const act = (): void => {
      for (const frame of frames) {
        frame.acts = true;
      }
    };

    const isGuard = (node: ESTree.CatchClause): boolean => {
      const attempt = node.parent.type === "TryStatement" ? node.parent.block : undefined;
      const text = attempt === undefined ? "" : sourceCode.getText(attempt);

      return (
        (GUARD_PATTERN.test(text) && !AWAIT_PATTERN.test(text)) ||
        (attempt !== undefined && answersWithLiteral(node, attempt))
      );
    };

    const messageOf = (frame: Frame, body: ESTree.BlockStatement): string | undefined => {
      const comments = sourceCode.getCommentsInside(body);

      if (frame.acts || groupRuns(comments).some((run) => shortcutOf(run) !== undefined)) {
        return undefined;
      }

      if (frame.falls || frame.logs) {
        return frame.falls ? "fallback" : "logOnly";
      }

      return isLeftAlone(frame, body, comments) ? undefined : "empty";
    };

    const settle = (frame: Frame, body: ESTree.BlockStatement): void => {
      const messageId = messageOf(frame, body);

      if (messageId !== undefined) {
        context.report({ messageId, node: frame.node });
      }
    };

    const settleExpression = (frame: Frame, body: ESTree.Node): void => {
      if (isDummy(body)) {
        context.report({ messageId: "fallback", node: frame.node });
      } else if (frame.logs && !frame.acts) {
        context.report({ messageId: "logOnly", node: frame.node });
      }
    };

    return {
      AssignmentExpression: act,
      CallExpression(node) {
        const [handler] = node.arguments;

        if (handler !== undefined && isCatchHandler(handler) && isLogger(handler)) {
          context.report({ messageId: "logOnly", node: handler });
        }

        const top = frames.at(-1);

        if (!isLoggingCall(node)) {
          act();
        } else if (top !== undefined) {
          top.logs = true;
        }
      },
      CatchClause(node) {
        frames.push({ acts: false, depth, falls: false, logs: false, node });
      },
      "CatchClause:exit"(node: ESTree.CatchClause) {
        const frame = frames.pop();

        if (frame !== undefined && !isGuard(node)) {
          settle(frame, node.body);
        }
      },
      [FUNCTIONS](node: FunctionNode) {
        depth += 1;

        if (isCatchHandler(node)) {
          frames.push({ acts: false, depth, falls: false, logs: false, node });
        }
      },
      [FUNCTIONS_EXIT](node: FunctionNode) {
        depth -= 1;

        const frame = frames.at(-1);

        if (frame === undefined || frame.node !== node || node.body === null) {
          return;
        }

        frames.pop();

        if (isExemptHandler(node)) {
          return;
        }

        if (node.body.type === "BlockStatement") {
          settle(frame, node.body);
        } else {
          settleExpression(frame, node.body);
        }
      },
      NewExpression: act,
      ReturnStatement(node) {
        const frame = frames.at(-1);

        if (frame?.depth !== depth || node.argument === null) {
          return;
        }

        if (isDummy(node.argument)) {
          frame.falls = true;
        } else {
          frame.acts = true;
        }
      },
      ThrowStatement: act,
      UpdateExpression: act,
    };
  },
  meta: {
    docs: {
      description:
        "Disallow a `catch` that swallows the error: a body that does nothing, a body that only logs, or a body that returns a placeholder value.",
    },
    messages: {
      empty:
        "This catch swallows the error and the code carries on as if nothing failed. Handle it, rethrow it, or say in a comment why nothing needs doing.",
      fallback:
        "This catch turns every failure into a placeholder value, so the caller cannot tell a failure from a real result. Rethrow, return the error, or narrow the `try` to the one call that may fail.",
      logOnly:
        "This catch logs the error and carries on, so the caller sees success. Rethrow it, or handle the failure where the caller can see it.",
    },
    type: "problem",
  },
});

export { noSilentCatchRule };
