import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import { fixupPluginRules } from '@eslint/compat';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import jsdoc from 'eslint-plugin-jsdoc';
import regexp from 'eslint-plugin-regexp';
import n from 'eslint-plugin-n';
import promise from 'eslint-plugin-promise';
import importX from 'eslint-plugin-import-x';
import vitest from '@vitest/eslint-plugin';
import noSecrets from 'eslint-plugin-no-secrets';
import compat from 'eslint-plugin-compat';
import globals from 'globals';

type FlatConfig = import('eslint').Linter.Config;

export default [
    // ──────────────────────────────────────────────
    // Global ignores
    // ──────────────────────────────────────────────
    {
        ignores: [
            'node_modules/**',
            '.vscode/**',
            '.nyc_output/**',
            'coverage/**',
            'dist/**',
            'lib/**',
            '.parcel-cache/**',
            'tests/unit/data/**/*.json',
        ],
    },

    // ──────────────────────────────────────────────
    // Base: ESLint recommended rules
    // ──────────────────────────────────────────────
    eslint.configs.recommended,

    // ──────────────────────────────────────────────
    // TypeScript: recommended type-checked rules
    // ──────────────────────────────────────────────
    ...tseslint.configs.recommendedTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: process.cwd(),
            },
        },
    },

    // ──────────────────────────────────────────────
    // Plugin: sonarjs – code quality & bug detection
    // ──────────────────────────────────────────────
    (sonarjs.configs as NonNullable<typeof sonarjs.configs>)
        .recommended as unknown as FlatConfig,

    // ──────────────────────────────────────────────
    // Plugin: unicorn – misc best practices
    // ──────────────────────────────────────────────
    unicorn.configs.recommended,

    // ──────────────────────────────────────────────
    // Plugin: jsdoc – documentation rules (TypeScript)
    // ──────────────────────────────────────────────
    jsdoc.configs['flat/recommended-typescript'],

    // ──────────────────────────────────────────────
    // Plugin: regexp – regular expression linting
    // ──────────────────────────────────────────────
    regexp.configs['flat/recommended'],

    // ──────────────────────────────────────────────
    // Plugin: n – Node.js best practices
    // ──────────────────────────────────────────────
    n.configs['flat/recommended'],

    // ──────────────────────────────────────────────
    // Plugin: promise – promise best practices
    // ──────────────────────────────────────────────
    promise.configs['flat/recommended'],

    // ──────────────────────────────────────────────
    // Plugin: import-x – import/export linting
    // ──────────────────────────────────────────────
    importX.flatConfigs.recommended,
    importX.flatConfigs.typescript,
    {
        settings: {
            'import-x/resolver': {
                typescript: {
                    project: './tsconfig.json',
                },
            },
        },
    },

    // ──────────────────────────────────────────────
    // Plugin: compat – browser compatibility
    // ──────────────────────────────────────────────
    compat.configs['flat/recommended'],

    // ──────────────────────────────────────────────
    // Plugin: no-secrets – detect hardcoded secrets
    // ──────────────────────────────────────────────
    {
        plugins: {
            'no-secrets': fixupPluginRules(noSecrets),
        },
        rules: {
            'no-secrets/no-secrets': ['error', { tolerance: 4.5 }],
        },
    },

    // ──────────────────────────────────────────────
    // Global settings for all TypeScript files
    // ──────────────────────────────────────────────
    {
        files: ['**/*.ts'],
        languageOptions: {
            globals: {
                ...globals.node,
                BigInt: true,
            },
        },
        settings: {
            jsdoc: {
                ignorePrivate: true,
            },
        },
        rules: {
            // ── Core ESLint ──
            'linebreak-style': 'off',
            'no-await-in-loop': 'off',
            'no-console': 'warn',
            'no-restricted-syntax': [
                'error',
                'LabeledStatement',
                'WithStatement',
            ],
            'max-len': [
                'error',
                {
                    code: 120,
                    ignoreComments: true,
                    ignoreTrailingComments: true,
                    ignoreStrings: true,
                    ignoreRegExpLiterals: true,
                },
            ],
            'no-underscore-dangle': 'off',
            'no-continue': 'off',
            indent: [
                'error',
                4,
                {
                    SwitchCase: 1,
                    outerIIFEBody: 1,
                },
            ],
            'comma-dangle': 'off',

            // ── TypeScript ──
            '@typescript-eslint/ban-ts-comment': 'off',

            // ── Unicorn ──
            'unicorn/filename-case': [
                'error',
                {
                    cases: {
                        camelCase: true,
                        pascalCase: true,
                    },
                },
            ],
            'unicorn/no-null': 'off',
            'unicorn/name-replacements': [
                'error',
                {
                    replacements: {
                        q: { query: true },
                        props: { properties: false },
                    },
                },
            ],
            'unicorn/no-array-reduce': 'off',
            'unicorn/prefer-node-protocol': 'off',
            'unicorn/prefer-module': 'off',
            'unicorn/prefer-object-from-entries': 'off',
            'unicorn/expiring-todo-comments': 'off',
            'unicorn/numeric-separators-style': 'off',

            // Keep the project's existing documentation, class layout, and
            // expression styles when upgrading Unicorn's recommended preset.
            'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
            'unicorn/single-line-block-comment-style': 'off',
            'unicorn/consistent-boolean-name': 'off',
            'unicorn/consistent-class-member-order': 'off',
            'unicorn/no-top-level-assignment-in-function': 'off',
            'unicorn/prefer-await': 'off',
            'unicorn/no-computed-property-existence-check': 'off',
            'unicorn/prefer-ternary': 'off',
            'unicorn/prefer-split-limit': 'off',
            'unicorn/prefer-smaller-scope': 'off',
            'unicorn/prefer-unicode-code-point-escapes': 'off',
            'unicorn/max-nested-calls': 'off',
            'unicorn/prefer-private-class-fields': 'off',
            'unicorn/prefer-combined-guards': 'off',
            'unicorn/prefer-else-if': 'off',
            'unicorn/no-non-function-verb-prefix': 'off',
            'unicorn/no-declarations-before-early-exit': 'off',
            'unicorn/logical-assignment-operators': 'off',
            'unicorn/class-reference-in-static-methods': 'off',
            'unicorn/prefer-continue': 'off',
            'unicorn/consistent-conditional-object-spread': 'off',
            'unicorn/prefer-single-object-destructuring': 'off',
            'unicorn/prefer-global-number-constants': 'off',
            'unicorn/no-unnecessary-parameters': 'off',
            'unicorn/prefer-string-coercion': 'off',
            'unicorn/no-magic-escape-sequences': 'off',
            // The constructors of the public error classes take positional parameters.
            'unicorn/prefer-options-parameter': 'off',
            // Wikidata entity URIs use HTTP as their canonical identifiers.
            'unicorn/prefer-https': 'off',
            // Keep ES2019 compatibility and intentional radix-based parsing.
            'unicorn/prefer-string-replace-all': 'off',
            'unicorn/prefer-number-coercion': 'off',

            // ── JSDoc ──
            // In TypeScript, JSDoc type annotations are redundant; keep as warning
            // to allow gradual cleanup
            'jsdoc/no-types': 'warn',
            'jsdoc/check-tag-names': ['warn', { typed: false }],
            'jsdoc/require-example': [
                'warn',
                {
                    contexts: [
                        'FunctionDeclaration',
                        'FunctionExpression',
                    ],
                },
            ],
            'jsdoc/require-jsdoc': [
                'warn',
                {
                    require: {
                        ArrowFunctionExpression: false,
                        ClassDeclaration: true,
                        FunctionDeclaration: true,
                        FunctionExpression: true,
                        MethodDefinition: true,
                    },
                },
            ],
            'jsdoc/tag-lines': [
                'warn',
                'always',
                {
                    applyToEndTag: false,
                    count: 0,
                    startLines: 1,
                },
            ],

            // ── Node.js (n) ──
            // Allow importing devDependencies in config/test files
            'n/no-unsupported-features/es-syntax': 'off',
            // TypeScript handles module resolution
            'n/no-missing-import': 'off',

            // ── Import-x ──
            'import-x/order': [
                'warn',
                {
                    'groups': [
                        'builtin',
                        'external',
                        'internal',
                        'parent',
                        'sibling',
                        'index',
                    ],
                    'newlines-between': 'always',
                },
            ],
            'import-x/no-duplicates': 'error',
            // TypeScript handles these
            'import-x/no-unresolved': 'off',
            'import-x/named': 'off',
            'sonarjs/no-clear-text-protocols': 'off'
        },
    },

    // ──────────────────────────────────────────────
    // Override: browser-targeted auth modules
    // ──────────────────────────────────────────────
    {
        files: ['src/auth/OAuthAuth.ts', 'src/utils/pkce.ts'],
        languageOptions: {
            globals: {
                ...globals.browser,
            },
        },
        rules: {
            // These modules intentionally use browser APIs (sessionStorage, crypto, location)
            'n/no-unsupported-features/node-builtins': 'off',
            // Axios types the parameters of a request as `any`
            '@typescript-eslint/no-unsafe-assignment': 'off',
        },
    },

    // ──────────────────────────────────────────────
    // Override: the library may not bypass the type checker
    // ──────────────────────────────────────────────
    {
        files: ['src/**/*.ts'],
        rules: {
            '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true }],
            // `as const` stays allowed
            '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
        },
    },
    {
        // - The setters of a snak allow a value that is not complete, but the return type of toJSON() does not.
        //   Fixing that changes the public API.
        // - Qualifiers have no exact type upstream, so snakGenerator() leaves checking them to the constructors.
        files: ['src/snaks/*.ts', 'src/utils/snakGenerator.ts'],
        rules: {
            '@typescript-eslint/consistent-type-assertions': 'off',
        },
    },

    // ──────────────────────────────────────────────
    // Config files: exempt from rules that don't apply
    // ──────────────────────────────────────────────
    {
        files: ['eslint.config.ts', 'tsdown.config.mjs', 'vitest.config.mts'],
        languageOptions: {
            parserOptions: {
                projectService: {
                    allowDefaultProject: ['tsdown.config.mjs', 'vitest.config.mts'],
                },
                tsconfigRootDir: process.cwd(),
            },
        },
        rules: {
            // Config files import devDependencies (eslint plugins, etc.)
            'n/no-unpublished-import': 'off',
            'import-x/no-named-as-default': 'off',
            'import-x/no-named-as-default-member': 'off',
        },
    },

    // ──────────────────────────────────────────────
    // Override: test files
    // ──────────────────────────────────────────────
    {
        files: ['**/*.spec.ts', '**/*.spec.xts'],
        ...vitest.configs.recommended,
        rules: {
            ...vitest.configs.recommended.rules,
            '@typescript-eslint/naming-convention': 'off',
            '@typescript-eslint/no-unused-expressions': 'off',
            'func-names': 'off',
            'prefer-arrow-callback': 'off',
            'sonarjs/no-duplicate-string': 'off',
            // Test files can use any import pattern
            'import-x/order': 'off',
            // Vitest global APIs
            'n/no-unpublished-import': 'off',
        },
    },
] satisfies FlatConfig[];
