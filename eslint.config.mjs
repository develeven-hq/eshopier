import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import boundaries from 'eslint-plugin-boundaries';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'next-env.d.ts',
    'src/db/migrations/**',
  ]),
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      boundaries,
    },
    settings: {
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: './tsconfig.json',
        },
      },
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'design-system', pattern: 'src/design-system' },
        {
          type: 'module-domain',
          pattern: 'src/modules/*/domain',
          capture: ['module'],
        },
        {
          type: 'module-application',
          pattern: 'src/modules/*/application',
          capture: ['module'],
        },
        {
          type: 'module-infrastructure',
          pattern: 'src/modules/*/infrastructure',
          capture: ['module'],
        },
        {
          type: 'module-root',
          pattern: 'src/modules/*',
          capture: ['module'],
        },
        { type: 'db', pattern: 'src/db' },
        { type: 'i18n', pattern: 'src/i18n' },
        { type: 'shared', pattern: 'src/shared' },
        { type: 'workflows', pattern: 'src/workflows' },
      ],
      'boundaries/files': [
        { pattern: 'src/proxy.ts', category: 'proxy' },
        { pattern: 'src/modules/*/index.ts', category: 'module-public' },
        { pattern: 'src/modules/*/schemas.ts', category: 'module-schemas' },
      ],
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            // Allow external package imports unless blocked by no-restricted-imports.
            {
              from: { element: { types: '*' } },
              allow: { dependency: { kind: 'external' } },
            },
            {
              from: { file: { categories: '*' } },
              allow: { dependency: { kind: 'external' } },
            },
            // module-domain: pure business logic (no I/O, no other modules).
            {
              from: { element: { types: 'module-domain' } },
              allow: [
                { to: { element: { types: 'shared' } } },
                {
                  to: {
                    element: {
                      types: 'module-domain',
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
                {
                  to: {
                    file: { categories: 'module-schemas' },
                    element: {
                      types: 'module-root',
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
              ],
            },
            // module-schemas: shared contracts only.
            {
              from: { file: { categories: 'module-schemas' } },
              allow: [
                { to: { element: { types: 'shared' } } },
                {
                  to: {
                    file: { categories: 'module-schemas' },
                    element: {
                      types: 'module-root',
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
              ],
            },
            // module-infrastructure: DB + own domain/schemas + shared.
            {
              from: { element: { types: 'module-infrastructure' } },
              allow: [
                { to: { element: { types: ['shared', 'db'] } } },
                {
                  to: {
                    element: {
                      types: ['module-domain', 'module-infrastructure'],
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
                {
                  to: {
                    file: { categories: 'module-schemas' },
                    element: {
                      types: 'module-root',
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
              ],
            },
            // module-application: own internals + cross-module public barrels only.
            {
              from: { element: { types: 'module-application' } },
              allow: [
                { to: { element: { types: 'shared' } } },
                { to: { file: { categories: 'module-public' } } },
                {
                  to: {
                    element: {
                      types: [
                        'module-domain',
                        'module-infrastructure',
                        'module-application',
                      ],
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
                {
                  to: {
                    file: { categories: 'module-schemas' },
                    element: {
                      types: 'module-root',
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
              ],
            },
            // module-public: re-exports own module internals + shared.
            {
              from: { file: { categories: 'module-public' } },
              allow: [
                { to: { element: { types: 'shared' } } },
                {
                  to: {
                    element: {
                      types: [
                        'module-domain',
                        'module-application',
                        'module-infrastructure',
                      ],
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
                {
                  to: {
                    file: { categories: 'module-schemas' },
                    element: {
                      types: 'module-root',
                      captured: { module: '{{ from.element.captured.module }}' },
                    },
                  },
                },
              ],
            },
            // app: thin transport/UI layer — never touches db or module internals.
            {
              from: { element: { types: 'app' } },
              allow: [
                {
                  to: {
                    element: {
                      types: [
                        'app',
                        'design-system',
                        'i18n',
                        'shared',
                        'workflows',
                      ],
                    },
                  },
                },
                { to: { file: { categories: 'module-public' } } },
              ],
            },
            // design-system: pure tokenized UI — never touches db, modules, or app.
            {
              from: { element: { types: 'design-system' } },
              allow: [
                { to: { element: { types: ['design-system', 'shared', 'i18n'] } } },
              ],
            },
            // shared & db & i18n & proxy & workflows internal rules.
            {
              from: { element: { types: 'shared' } },
              allow: [{ to: { element: { types: 'shared' } } }],
            },
            {
              from: { element: { types: 'db' } },
              allow: [{ to: { element: { types: ['db', 'shared'] } } }],
            },
            {
              from: { element: { types: 'i18n' } },
              allow: [{ to: { element: { types: ['i18n', 'shared'] } } }],
            },
            {
              from: { file: { categories: 'proxy' } },
              allow: [{ to: { element: { types: ['i18n', 'shared'] } } }],
            },
            {
              from: { element: { types: 'workflows' } },
              allow: [
                { to: { element: { types: ['workflows', 'shared'] } } },
                { to: { file: { categories: 'module-public' } } },
              ],
            },
          ],
        },
      ],
    },
  },
  // Framework-agnostic domain core: forbid React and Next.js imports inside src/modules/**.
  {
    files: ['src/modules/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react/*', 'react-dom', 'react-dom/*', 'next', 'next/*'],
              message:
                'Domain modules under src/modules/ must remain framework-agnostic (no React or Next.js imports).',
            },
          ],
        },
      ],
    },
  },
  // Anti-messiness UI rule: forbid inline style={{}} props in app & design-system.
  {
    files: ['src/app/**/*.tsx', 'src/design-system/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name="style"]',
          message:
            'Inline style={{}} props are forbidden. Use design tokens in src/design-system/tokens.css and Tailwind utility classes instead.',
        },
      ],
    },
  },
]);
