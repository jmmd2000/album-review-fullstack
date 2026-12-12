import path from "node:path";
import comments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import drizzle from "eslint-plugin-drizzle";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, includeIgnoreFile } from "eslint/config";
import tseslint from "typescript-eslint";

// The names this repo gives the database and a transaction. The Drizzle rules check calls on these only.
const databaseNames = ["db", "tx", "executor"];

export default defineConfig(
  includeIgnoreFile(path.resolve(import.meta.dirname, ".gitignore")),
  // The generated route tree is committed, so .gitignore doesn't cover it
  { ignores: ["apps/web/src/routeTree.gen.ts"] },

  // Base TS rules
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: "module",
      },
    },
    rules: {
      "no-extra-boolean-cast": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": ["warn", { disallowTypeAnnotations: false }],
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-unused-expressions": "off",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": "warn",
      "@typescript-eslint/no-extra-non-null-assertion": "off",
    },
  },

  // Type-aware rules, with each file checked against its own package's tsconfig
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: {
          // These vitest configs sit outside every tsconfig
          allowDefaultProject: ["vitest.config.ts", "apps/web/vitest.config.ts"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // A forgotten await fails silently: the error is lost and the request carries on.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      // A switch over a union must handle every member, so adding a new one flags every switch to update.
      // A switch with a default case already handles a new member.
      "@typescript-eslint/switch-exhaustiveness-check": ["error", { considerDefaultExhaustiveForUnions: true }],
      "@typescript-eslint/no-non-null-assertion": "error",
      eqeqeq: "error",
    },
  },

  // Frontend
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parser: tseslint.parser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // createLink wraps a component, the same way memo does
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true, extraHOCs: ["createLink"] }],
    },
  },

  // A route file exports its Route and keeps its components to itself. TanStack Router's Vite plugin handles hot reload for these files.
  {
    files: ["apps/web/src/routes/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },

  // Backend
  {
    files: ["apps/api/**/*.ts"],
    languageOptions: {
      globals: globals.node,
      parser: tseslint.parser,
    },
    rules: {
      "no-console": "off",
    },
  },

  // Backend request layer: force AppError over bare throws so the error
  // handler can return the right HTTP status.
  {
    files: ["apps/api/src/api/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ThrowStatement > NewExpression[callee.name=/^(Error|TypeError|RangeError|EvalError|ReferenceError|SyntaxError|URIError|AggregateError)$/]",
          message: "Throw an AppError with a status code instead of a bare Error, so the error handler returns the right HTTP status.",
        },
      ],
    },
  },

  // API routes get their data from a model or a service. A type import is fine.
  // The health route in app.ts is the exception: it pings the database itself.
  {
    files: ["apps/api/src/api/routes/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // The database client, the schema and Drizzle itself. Other files in db/ are scripts and fixtures.
              regex: "^((@|\\.\\.?(/\\.\\.)*)/db/(client|schema)|drizzle-orm(/.*)?)$",
              allowTypeImports: true,
              message: "Routes do not query the database. Move the query into a function in a model or a service and call that.",
            },
          ],
        },
      ],
    },
  },

  // Shared
  {
    files: ["packages/shared/**/*.ts"],
    languageOptions: {
      globals: globals.node,
      parser: tseslint.parser,
    },
  },

  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { "eslint-comments": comments, drizzle },
    rules: {
      // An eslint-disable comment ends with its reason: `-- why this line is an exception`.
      "eslint-comments/require-description": "error",
      // A delete or update with no where changes every row in the table.
      "drizzle/enforce-delete-with-where": ["error", { drizzleObjectName: databaseNames }],
      "drizzle/enforce-update-with-where": ["error", { drizzleObjectName: databaseNames }],
      // Limits on size and branching. eslint-suppressions.json lists the code that was over a limit when the limit came in.
      complexity: ["error", 15],
      "max-depth": ["error", 3],
      "max-params": ["error", 4],
      "max-lines": ["error", 600],
    },
  },

  // Turns off the style rules Prettier already handles
  prettier
);
