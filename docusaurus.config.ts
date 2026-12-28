import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import manifest from './generated/manifest.json';
import summary from './generated/summary.json';

// ---------------------------------------------------------------------------
// One Docusaurus docs instance per content area. Everything under `generated/`
// is produced by `npm run generate` from the installed browser-compat-data.
// ---------------------------------------------------------------------------
// Doc `slug` front matter is resolved relative to `routeBasePath`, so the generators write
// section-relative slugs (`/chrome` inside the `browsers` instance). scripts/generate.mjs
// rewrites the absolute URLs it computed into that form as a final pass.
const docsInstance = (
  id: string,
  path: string,
  routeBasePath = id,
  options: {showLastUpdateTime?: boolean} = {},
) => [
  '@docusaurus/plugin-content-docs',
  {
    id,
    path,
    routeBasePath,
    sidebarPath: `./sidebars/${id}.ts`,
    showLastUpdateTime: options.showLastUpdateTime ?? false,
    showLastUpdateAuthor: false,
    include: ['**/*.md', '**/*.mdx'],
  },
];

const config: Config = {
  title: 'BCD Atlas · browser-compat-data reference',
  tagline: `Every one of the ${manifest.entries.toLocaleString('en-US')} entries of MDN browser-compat-data ${manifest.bcdVersion}, on its own page.`,
  favicon: 'img/favicon.svg',

  // The Pages site for this repository is served from the /compat-list/ path.
  url: 'https://pato.is-a.dev',
  baseUrl: '/compat-list/',

  organizationName: 'havaianasdestruido',
  projectName: 'compat-list',
  trailingSlash: true,
  // Entry, release and collection pages are plain static HTML copied out of static/ (see
  // scripts/gen/static-html.mjs), so they are not part of Docusaurus' route list and its
  // link checker cannot resolve them. `npm run check-links` validates both page families.
  onBrokenLinks: 'ignore',
  onBrokenAnchors: 'warn',
  onDuplicateRoutes: 'throw',

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  // SWC + Lightning CSS + MDX caching + threaded static generation. The docs instances
  // hold ~1,700 table-heavy pages; with the default terser pipeline the build needs more
  // than 4 GB of heap and roughly ten times as long.
  // Docusaurus Faster: SWC for JS/HTML, Lightning CSS, cached MDX, threaded static
  // generation. Without it the same build needs a multi-gigabyte terser pass.
  future: {
    v4: {removeLegacyPostBuildHeadAttribute: true},
    faster: {
      swcJsLoader: true,
      swcJsMinimizer: true,
      swcHtmlMinimizer: true,
      lightningCssMinimizer: true,
      mdxCrossCompilerCache: true,
      ssgWorkerThreads: true,
    },
  },

  presets: [
    [
      'classic',
      {
        docs: false,
        blog: false,
        theme: {customCss: require.resolve('./src/css/custom.css')},
      } satisfies Preset.Options,
    ],
  ],

  markdown: {
    mermaid: true,
    format: 'detect',
    hooks: {onBrokenMarkdownLinks: 'ignore'},
  },

  plugins: [
    // Serves build-static/ (entry, release and collection pages) during `npm start`.
    './plugin/serve-static-pages.mjs',
    docsInstance('guides', 'docs', 'guides'),
    docsInstance('features', 'generated/features', 'features'),
    docsInstance('browsers', 'generated/browsers', 'browsers'),
    docsInstance('compare', 'generated/compare', 'compare'),
    docsInstance('timeline', 'generated/timeline', 'timeline'),
    docsInstance('collections', 'generated/collections', 'collections'),
    docsInstance('reference', 'generated/reference', 'reference'),
  ],

  themeConfig: {
    colorMode: {
      defaultMode: 'light',
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['json'],
    },
    navbar: {
      title: 'BCD Atlas',
      logo: {
        alt: 'BCD Atlas logo',
        src: 'img/logo.svg',
      },
      hideOnScroll: false,
      items: [
        {to: '/guides/', label: 'Guides', position: 'left'},
        {to: '/features/', label: 'Entries', position: 'left'},
        {to: '/browsers/', label: 'Browsers', position: 'left'},
        {to: '/compare/', label: 'Compare', position: 'left'},
        {to: '/timeline/', label: 'Timeline', position: 'left'},
        {to: '/stats/', label: 'Stats', position: 'left'},
        {to: '/explorer/', label: 'Explorer', position: 'left', activeBase: 'explorer'},
        {
          type: 'dropdown',
          label: 'More',
          position: 'right',
          items: [
            {to: '/baseline/', label: 'Baseline (derived)'},
            {to: '/collections/', label: 'web-features collections'},
            {to: '/reference/', label: 'Reference & schema'},
            {to: '/reference/data-files/', label: 'JSON / CSV downloads'},
            {to: '/guides/legend/', label: 'Legend'},
          ],
        },
        {
          href: 'https://github.com/havaianasdestruido/compat-list',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      copyright: `Compatibility data © MDN Web Docs, CC0-1.0 · @mdn/browser-compat-data ${manifest.bcdVersion} (${manifest.bcdTimestamp}). Site code Apache-2.0.`,
      links: [
        {
          title: 'Data',
          items: [
            {label: 'All entries', to: '/features/'},
            {label: 'Explorer', to: '/explorer/'},
            {label: 'Downloads', to: '/reference/data-files/'},
          ],
        },
        {
          title: 'Compare',
          items: [
            {label: 'Browsers', to: '/browsers/'},
            {label: 'Browser pairs', to: '/compare/'},
            {label: 'Timelines', to: '/timeline/'},
            {label: 'Baseline', to: '/baseline/'},
          ],
        },
        {
          title: 'About',
          items: [
            {label: 'Guides', to: '/guides/'},
            {label: 'Methodology', to: '/guides/methodology/'},
            {label: 'Data dictionary', to: '/reference/data-dictionary/'},
            {
              label: 'Upstream data',
              href: 'https://github.com/mdn/browser-compat-data',
            },
          ],
        },
      ],
    },
    metadata: [
      {name: 'description', content: `Browser compatibility reference generated from MDN browser-compat-data ${manifest.bcdVersion}: ${manifest.entries.toLocaleString('en-US')} entry pages, ${summary.browsers.length} browsers, per-release timelines and cross-browser comparisons.`},
      {property: 'og:title', content: 'BCD Atlas — every browser-compat-data entry on its own page'},
      {property: 'og:description', content: 'A Docusaurus reference generated from MDN browser-compat-data: one page per entry, per browser, per browser pair.'},
      {name: 'twitter:card', content: 'summary_large_image'},
      {name: 'generator', content: `compat-list generator, BCD ${manifest.bcdVersion}`},
    ],
    tableOfContents: {
      minHeadingLevel: 2,
      maxHeadingLevel: 2,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
