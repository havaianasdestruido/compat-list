// @ts-check
import {themes as prismThemes} from 'prism-react-renderer';
import path from 'node:path';

const siteDir = process.cwd();
// GitHub project pages live under /<repo>/ — override with BASE_URL when the
// site is served from a custom domain or from the root of a user page.
const baseUrl = process.env.BASE_URL || '/compat-list/';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'Compat List',
  tagline: 'Every MDN browser-compat-data entry, one page each',
  favicon: 'img/logo.svg',

  url: 'https://havaianasdestruido.github.io',
  baseUrl,
  trailingSlash: true,

  organizationName: 'havaianasdestruido',
  projectName: 'compat-list',
  deploymentBranch: 'gh-pages',

  future: {
    v4: true,
  },

  // Partial builds (BCD_LIMIT=…) intentionally miss routes, so only full builds
  // are strict about broken links.
  onBrokenLinks: process.env.BCD_LIMIT ? 'warn' : 'throw',
  onBrokenAnchors: 'warn',
  onDuplicateRoutes: 'throw',

  markdown: {
    // `.md` files are plain CommonMark (so autolinks keep working), `.mdx` is MDX.
    format: 'detect',
    hooks: {
      onBrokenMarkdownLinks: process.env.BCD_LIMIT ? 'warn' : 'throw',
    },
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  plugins: [path.join(siteDir, 'plugins/bcd-data/index.js')],

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: './sidebars.js',
          routeBasePath: 'docs',
          editUrl: 'https://github.com/havaianasdestruido/compat-list/tree/main/',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
        sitemap: {
          changefreq: 'weekly',
          priority: 0.5,
          filename: 'sitemap.xml',
          ignorePatterns: ['/api/**'],
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      image: 'img/logo.svg',
      colorMode: {
        defaultMode: 'light',
        respectPrefersColorScheme: true,
      },
      metadata: [
        {
          name: 'description',
          content:
            'Browse every entry of MDN browser-compat-data: one page per feature with browser support, release dates, flags, prefixes, comparisons and a static JSON API.',
        },
        {name: 'keywords', content: 'browser compatibility, caniuse, mdn, browser-compat-data, web platform'},
      ],
      navbar: {
        title: 'Compat List',
        logo: {
          alt: 'Compat List',
          src: 'img/logo.svg',
        },
        hideOnScroll: false,
        items: [
          {
            type: 'dropdown',
            label: 'Browse',
            position: 'left',
            items: [
              {label: 'Web APIs', to: '/compat/api'},
              {label: 'CSS', to: '/compat/css'},
              {label: 'HTML', to: '/compat/html'},
              {label: 'JavaScript', to: '/compat/javascript'},
              {label: 'HTTP', to: '/compat/http'},
              {label: 'WebExtensions', to: '/compat/webextensions'},
              {label: 'Other categories', to: '/compat/svg'},
            ],
          },
          {
            type: 'dropdown',
            label: 'Browsers',
            position: 'left',
            items: [
              {label: 'All browsers', to: '/browsers'},
              {type: 'html', value: '<hr class="dropdown-separator">'},
              {label: 'Chrome', to: '/browsers/chrome'},
              {label: 'Firefox', to: '/browsers/firefox'},
              {label: 'Safari', to: '/browsers/safari'},
              {label: 'Edge', to: '/browsers/edge'},
              {label: 'Safari on iOS', to: '/browsers/safari_ios'},
              {label: 'Node.js', to: '/browsers/nodejs'},
            ],
          },
          {
            type: 'dropdown',
            label: 'Tools',
            position: 'left',
            items: [
              {label: 'All tools', to: '/tools'},
              {label: '⚖️ Compare features', to: '/tools/compare'},
              {label: '🎯 Can I use this in…', to: '/tools/support-lookup'},
              {label: '🆚 Browser diff', to: '/tools/browser-diff'},
              {label: '🔍 Search', to: '/search'},
              {label: '📊 Statistics', to: '/stats'},
            ],
          },
          {
            type: 'docSidebar',
            sidebarId: 'docs',
            position: 'left',
            label: 'Docs',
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
        links: [
          {
            title: 'Browse',
            items: [
              {label: 'Web APIs', to: '/compat/api'},
              {label: 'CSS', to: '/compat/css'},
              {label: 'JavaScript', to: '/compat/javascript'},
              {label: 'All browsers', to: '/browsers'},
            ],
          },
          {
            title: 'Tools',
            items: [
              {label: 'Search', to: '/search'},
              {label: 'Compare features', to: '/tools/compare'},
              {label: 'Can I use this in…', to: '/tools/support-lookup'},
              {label: 'Browser diff', to: '/tools/browser-diff'},
            ],
          },
          {
            title: 'Docs',
            items: [
              {label: 'Introduction', to: '/docs/intro'},
              {label: 'Reading the data', to: '/docs/reading-the-data'},
              {label: 'JSON API', to: '/docs/json-api'},
              {label: 'Attribution', to: '/docs/attribution'},
            ],
          },
        ],
        copyright: `Built with Docusaurus from <a href="https://github.com/mdn/browser-compat-data">mdn/browser-compat-data</a> (CC0). Not affiliated with MDN or Mozilla. © ${new Date().getFullYear()}.`,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
      },
      tableOfContents: {
        minHeadingLevel: 2,
        maxHeadingLevel: 3,
      },
    }),
};

export default config;
