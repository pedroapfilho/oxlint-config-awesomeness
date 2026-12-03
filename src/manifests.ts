/* oxlint-disable node/no-sync -- oxlint calls a rule's visitors synchronously */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, parse, resolve } from "node:path";

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

const JSONC_COMMENT_PATTERN = /"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//gv;
const TRAILING_COMMA_PATTERN = /"(?:[^"\\]|\\.)*"|,(?=\s*[\}\]])/gv;
const CONFIG_PATTERN = /^[jt]sconfig(?:\..+)?\.json$/v;

type Manifest = {
  declared: ReadonlySet<string>;
  isPackage: boolean;
  mtimeMs: number;
  path: string;
};

type Aliases = {
  names: Set<string>;
  patterns: Array<string>;
};

type JsonValue = Array<JsonValue> | JsonObject | boolean | number | string | null;

type JsonObject = { [key: string]: JsonValue };

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const keysOf = (value: JsonValue | undefined): Array<string> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? Object.keys(value) : [];

const stringsOf = (value: JsonValue | undefined): Array<string> =>
  (Array.isArray(value) ? value : [value]).filter((item) => typeof item === "string");

const keepString = (match: string): string => (match.startsWith('"') ? match : "");

const parseJsonc = (text: string): JsonObject => {
  try {
    const parsed: unknown = JSON.parse(
      text
        .replaceAll(JSONC_COMMENT_PATTERN, keepString)
        .replaceAll(TRAILING_COMMA_PATTERN, keepString),
    );

    return isJsonObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const manifestByPath = new Map<string, Manifest>();
const manifestPathByDirectory = new Map<string, string | undefined>();

const readManifest = (path: string): Manifest | undefined => {
  const mtimeMs = statSync(path, { throwIfNoEntry: false })?.mtimeMs;
  const cached = manifestByPath.get(path);

  if (mtimeMs === undefined || cached?.mtimeMs === mtimeMs) {
    return mtimeMs === undefined ? undefined : cached;
  }

  const json = parseJsonc(readFileSync(path, "utf8"));
  const [name] = stringsOf(json.name);
  const declared = new Set(DEPENDENCY_FIELDS.flatMap((field) => keysOf(json[field])));

  const isPackage = declared.size > 0 || name !== undefined;

  if (name !== undefined) {
    declared.add(name);
  }

  const manifest = { declared, isPackage, mtimeMs, path };

  manifestByPath.set(path, manifest);

  return manifest;
};

// shortcut: which package.json owns a directory is cached for the life of the process, restart the editor's lint server after adding or removing one.
const nearestManifest = (directory: string): Manifest | undefined => {
  if (manifestPathByDirectory.has(directory)) {
    const path = manifestPathByDirectory.get(directory);

    return path === undefined ? undefined : readManifest(path);
  }

  const own = readManifest(join(directory, "package.json"));
  const parent = dirname(directory);
  const inherited = parent === directory ? undefined : nearestManifest(parent);
  const manifest = own?.isPackage === true ? own : inherited;

  manifestPathByDirectory.set(directory, manifest?.path);

  return manifest;
};

const manifestMissing = (directory: string, names: ReadonlyArray<string>): string | undefined => {
  const manifest = nearestManifest(directory);

  return manifest === undefined || names.some((name) => manifest.declared.has(name))
    ? undefined
    : manifest.path;
};

const NO_ALIASES: Aliases = { names: new Set(), patterns: [] };
const aliasesByDirectory = new Map<string, Aliases>();

const entriesOf = (directory: string): Array<string> =>
  statSync(directory, { throwIfNoEntry: false })?.isDirectory() === true
    ? readdirSync(directory)
    : [];

const collectAliases = (path: string, aliases: Aliases, seen: Set<string>): void => {
  if (seen.has(path) || statSync(path, { throwIfNoEntry: false })?.isFile() !== true) {
    return;
  }

  seen.add(path);

  const config = parseJsonc(readFileSync(path, "utf8"));
  const options = isJsonObject(config.compilerOptions) ? config.compilerOptions : {};

  aliases.patterns.push(...keysOf(options.paths));

  for (const baseUrl of stringsOf(options.baseUrl)) {
    for (const entry of entriesOf(resolve(dirname(path), baseUrl))) {
      aliases.names.add(parse(entry).name);
    }
  }

  for (const parent of stringsOf(config.extends)) {
    if (parent.startsWith(".")) {
      const target = resolve(dirname(path), parent);

      collectAliases(target.endsWith(".json") ? target : `${target}.json`, aliases, seen);
    }
  }
};

// shortcut: tsconfig aliases are read once per process and a base config named by package is not followed, revalidate by mtime and resolve the package once either hides a real alias.
const aliasesFor = (directory: string): Aliases => {
  const cached = aliasesByDirectory.get(directory);

  if (cached !== undefined) {
    return cached;
  }

  const entries = readdirSync(directory);
  const configs = entries.filter((entry) => CONFIG_PATTERN.test(entry));
  const parent = dirname(directory);
  let aliases = NO_ALIASES;

  if (configs.length > 0) {
    aliases = { names: new Set(), patterns: [] };

    const seen = new Set<string>();

    for (const config of configs) {
      collectAliases(join(directory, config), aliases, seen);
    }
  } else if (parent !== directory && !entries.includes(".git")) {
    aliases = aliasesFor(parent);
  }

  aliasesByDirectory.set(directory, aliases);

  return aliases;
};

const matchesPattern = (specifier: string, pattern: string): boolean => {
  const [prefix = "", suffix] = pattern.split("*");

  return suffix === undefined
    ? specifier === pattern
    : pattern !== "*" && specifier.startsWith(prefix) && specifier.endsWith(suffix);
};

const isAlias = (specifier: string, directory: string): boolean => {
  const { names, patterns } = aliasesFor(directory);

  return (
    names.has(specifier.split("/", 1)[0] ?? "") ||
    patterns.some((pattern) => matchesPattern(specifier, pattern))
  );
};

export { isAlias, manifestMissing };
