import type { ESTree } from "@oxlint/plugins";
import { defineRule } from "@oxlint/plugins";

const DEFAULT_ALLOWED_CLASSES = [
  "print:.*",
  "(?:.+:)?sr-only",
  "motion-(?:reduce|safe):.*",
  "ph-no-capture",
];

const CLASS_MATCHERS = new Set(["toBe", "toContain", "toEqual", "toMatch", "toStrictEqual"]);
const CLASS_READ_PATTERN = /\bclassName\b|\bclassList\b|getAttribute\(\s*["'`]class["'`]\s*\)/v;

const ROOT_ELEMENT_PATTERN =
  /\bdocumentElement\b|\bdocument\.body\b|\blocator\(\s*["'`](?:html|body)["'`]\s*\)/v;

const CLASS_LIST_CONTAINS_PATTERN =
  /\bclassList\s*\.contains\(\s*(?:(?<quote>["'`])(?<classes>[^"'`]*)\k<quote>\s*\))?/gv;

const CLASS_ATTRIBUTE = "JSXAttribute[name.name=/^class(?:Name)?$/]";
const PASSED_CLASS_SELECTOR = `${CLASS_ATTRIBUTE} Literal, ${CLASS_ATTRIBUTE} TemplateElement`;
const TEMPLATE_FRAGMENT_SELECTOR = `${CLASS_ATTRIBUTE} TemplateLiteral Literal, ${CLASS_ATTRIBUTE} TemplateLiteral > TemplateElement`;
const MIN_FRAGMENT_LENGTH = 3;

type ClassTokens = Array<string | undefined>;

const splitClasses = (classes: string): Array<string> => classes.split(/\s+/v).filter(Boolean);

const tokensOf = (node: ESTree.Node): ClassTokens => {
  if (node.type === "Literal") {
    if ("regex" in node) {
      return [node.regex.pattern.replaceAll(/\\b|^\^|\$$/gv, "")];
    }

    return typeof node.value === "string" ? splitClasses(node.value) : [];
  }

  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return splitClasses(node.quasis[0]?.value.cooked ?? "");
  }

  if (node.type === "ArrayExpression") {
    return node.elements.flatMap((element) => (element === null ? [] : tokensOf(element)));
  }

  if (node.type === "ConditionalExpression") {
    return [...tokensOf(node.consequent), ...tokensOf(node.alternate)];
  }

  return [undefined];
};

const stringsOf = (node: ESTree.Node): Array<string> => {
  if (node.type === "Literal") {
    return typeof node.value === "string" ? splitClasses(node.value) : [];
  }

  return node.type === "TemplateElement" ? splitClasses(node.value.cooked ?? "") : [];
};

const containedClasses = (subject: string): ClassTokens =>
  [...subject.matchAll(CLASS_LIST_CONTAINS_PATTERN)].flatMap(({ groups }) =>
    groups?.classes === undefined ? [undefined] : splitClasses(groups.classes),
  );

const expectCallOf = (node: ESTree.Node): ESTree.CallExpression | undefined => {
  let current = node;

  while (current.type === "MemberExpression") {
    current = current.object;
  }

  if (current.type !== "CallExpression") {
    return undefined;
  }

  const root = current.callee.type === "MemberExpression" ? current.callee.object : current.callee;

  return root.type === "Identifier" && root.name === "expect" ? current : undefined;
};

const isClassAttribute = (node: ESTree.Node | undefined): boolean =>
  node?.type === "Literal" && node.value === "class";

const allowedClassesOf = (options: unknown): ReadonlyArray<string> =>
  typeof options === "object" &&
  options !== null &&
  "allow" in options &&
  Array.isArray(options.allow)
    ? options.allow.filter((source) => typeof source === "string")
    : DEFAULT_ALLOWED_CLASSES;

const assertedBy = (
  matcher: string,
  node: ESTree.CallExpression,
  subject: string,
): ClassTokens | undefined => {
  if (matcher === "toHaveClass") {
    return node.arguments.flatMap(tokensOf);
  }

  if (matcher === "toHaveAttribute") {
    return isClassAttribute(node.arguments[0])
      ? node.arguments.slice(1).flatMap(tokensOf)
      : undefined;
  }

  return CLASS_MATCHERS.has(matcher) && CLASS_READ_PATTERN.test(subject)
    ? [...node.arguments.flatMap(tokensOf), ...containedClasses(subject)]
    : undefined;
};

const noClassAssertionsInTestsRule = defineRule({
  create(context) {
    const allowed = allowedClassesOf(context.options[0]).map(
      (source) => new RegExp(`^(?:${source})$`, "v"),
    );

    const passed = new Set<string>();
    const fragments: Array<string> = [];
    const assertions: Array<{ node: ESTree.CallExpression; tokens: ClassTokens }> = [];

    const isBehaviour = (token: string | undefined): boolean =>
      token !== undefined &&
      (passed.has(token) ||
        allowed.some((pattern) => pattern.test(token)) ||
        // oxlint-disable-next-line react-doctor/js-set-map-lookups -- `token` is a string, so this is a substring test
        fragments.some((fragment) => token.includes(fragment)));

    return {
      CallExpression(node) {
        const { callee } = node;

        if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") {
          return;
        }

        const [subjectNode] = expectCallOf(callee.object)?.arguments ?? [];

        if (subjectNode === undefined) {
          return;
        }

        const subject = context.sourceCode.getText(subjectNode);
        const tokens = assertedBy(callee.property.name, node, subject);

        if (tokens !== undefined && !ROOT_ELEMENT_PATTERN.test(subject)) {
          assertions.push({ node, tokens });
        }
      },
      [PASSED_CLASS_SELECTOR](node: ESTree.Node) {
        for (const token of stringsOf(node)) {
          passed.add(token);
        }
      },
      "Program:exit"() {
        for (const { node, tokens } of assertions) {
          if (tokens.length === 0 || !tokens.every(isBehaviour)) {
            context.report({ messageId: "classAssertion", node });
          }
        }
      },
      [TEMPLATE_FRAGMENT_SELECTOR](node: ESTree.Node) {
        fragments.push(...stringsOf(node).filter((token) => token.length >= MIN_FRAGMENT_LENGTH));
      },
    };
  },
  meta: {
    docs: {
      description:
        "Disallow assertions on CSS class names in tests; assert behaviour through roles, state and callbacks.",
    },
    messages: {
      classAssertion:
        "This asserts a class name, which breaks on a restyle and proves no behaviour. Assert a role, an accessible state or a callback.",
    },
    schema: [
      {
        additionalProperties: false,
        properties: { allow: { items: { type: "string" }, type: "array" } },
        type: "object",
      },
    ],
    type: "suggestion",
  },
});

export { noClassAssertionsInTestsRule };
