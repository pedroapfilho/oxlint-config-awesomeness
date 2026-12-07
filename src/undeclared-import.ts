import { isBuiltin } from "node:module";
import { dirname, relative } from "node:path";

import type { ESTree } from "@oxlint/plugins";
import { defineRule } from "@oxlint/plugins";

import { isAlias, manifestMissing } from "./manifests.js";

const RUNTIME_PATTERN = /^(?:bun$|[a-z][a-z\d+.\-]*:)/iv;
const PACKAGE_PATTERN = /^(?<name>(?:@[\w.\-]+\/)?[a-zA-Z\d][\w.\-]*)(?:\/.*)?$/v;
const DECLARATION_FILE_PATTERN = /\.d\.[cm]?ts$/v;

const packageOf = (specifier: string): string | undefined =>
  RUNTIME_PATTERN.test(specifier) || isBuiltin(specifier)
    ? undefined
    : PACKAGE_PATTERN.exec(specifier)?.groups?.name;

const typesPackageOf = (name: string): string =>
  `@types/${name.replace(/^@(?<scope>[^\/]+)\//v, "$<scope>__")}`;

const specifierOf = (source: ESTree.Node | undefined): string =>
  source?.type === "Literal" && typeof source.value === "string" ? source.value : "";

const noUndeclaredImportRule = defineRule({
  create(context) {
    const directory = dirname(context.filename);
    const isDeclarationFile = DECLARATION_FILE_PATTERN.test(context.filename);

    const check = (source: ESTree.Node | undefined, isTypeOnly: boolean): void => {
      const specifier = specifierOf(source);
      const name = packageOf(specifier);

      if (source === undefined || name === undefined) {
        return;
      }

      const types = isTypeOnly || isDeclarationFile ? typesPackageOf(name) : name;
      const manifest = manifestMissing(directory, [name, types]);

      if (manifest !== undefined && !isAlias(specifier, directory)) {
        context.report({
          data: { manifest: relative(context.cwd, manifest), name },
          messageId: "undeclared",
          node: source,
        });
      }
    };

    return {
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "require" &&
          node.arguments.length === 1
        ) {
          check(node.arguments[0], false);
        }
      },
      ExportAllDeclaration(node) {
        check(node.source, node.exportKind === "type");
      },
      ExportNamedDeclaration(node) {
        check(node.source ?? undefined, node.exportKind === "type");
      },
      ImportDeclaration(node) {
        check(node.source, node.importKind === "type");
      },
      ImportExpression(node) {
        check(node.source, false);
      },
      TSImportEqualsDeclaration(node) {
        if (node.moduleReference.type === "TSExternalModuleReference") {
          check(node.moduleReference.expression, node.importKind === "type");
        }
      },
      TSImportType(node) {
        check(node.source, true);
      },
    };
  },
  meta: {
    docs: {
      description: "Disallow importing a package that the nearest `package.json` does not declare.",
    },
    messages: {
      undeclared:
        "`{{name}}` is not declared in `{{manifest}}`. Add it there: it resolves today only because another package installs it, and an isolated install will not.",
    },
    type: "problem",
  },
});

export { noUndeclaredImportRule };
