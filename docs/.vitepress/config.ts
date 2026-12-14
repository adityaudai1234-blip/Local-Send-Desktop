import { defineConfig } from 'vitepress';

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] || 'Local-Send-Desktop';
const base = process.env.DOCS_BASE || `/${repoName}/`;

export default defineConfig({
  lang: 'en-US',
  title: 'BeamDrop',
  description:
    'Fast. Private. Local. Secure peer-to-peer file and folder sharing over a local network without cloud uploads.',
  base,
  cleanUrls: true,
  lastUpdated: true,
  ignoreDeadLinks: false,

  srcExclude: [
    'README.md',
    'INSTALLATION_GUIDE.md',
    'USER_GUIDE.md',
    'DEVELOPER_GUIDE.md',
    'REAL_WORLD_TEST_CHECKLIST.md',
    'RELEASE_CHECKLIST.md',
  ],

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}beamdrop-icon.svg` }],
    ['meta', { name: 'theme-color', content: '#4f46e5' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'BeamDrop Documentation — Fast. Private. Local.' }],
    [
      'meta',
      {
        property: 'og:description',
        content:
          'Complete documentation for BeamDrop, a Tauri 2 + Rust peer-to-peer encrypted local network file and folder sharing desktop application.',
      },
    ],
  ],

  themeConfig: {
    logo: { src: '/beamdrop-icon.svg', alt: 'BeamDrop Logo' },
    siteTitle: 'BeamDrop',

    nav: [
      { text: 'Overview', link: '/overview/introduction', activeMatch: '/overview/' },
      { text: 'Getting Started', link: '/getting-started/requirements', activeMatch: '/getting-started/' },
      { text: 'User Guide', link: '/user-guide/interface', activeMatch: '/user-guide/' },
      { text: 'Security', link: '/security/overview', activeMatch: '/security/' },
      { text: 'Troubleshooting', link: '/troubleshooting/', activeMatch: '/troubleshooting/' },
      { text: 'Developer', link: '/developer-guide/architecture', activeMatch: '/developer-guide/' },
      { text: 'FAQ', link: '/faq' },
      { text: 'Downloads', link: '/downloads' },
    ],

    sidebar: [
      {
        text: 'Overview',
        collapsed: false,
        items: [
          { text: 'Introduction', link: '/overview/introduction' },
          { text: 'Features', link: '/overview/features' },
          { text: 'Screenshots', link: '/overview/screenshots' },
        ],
      },
      {
        text: 'Getting Started',
        collapsed: false,
        items: [
          { text: 'System Requirements', link: '/getting-started/requirements' },
          { text: 'Installation & Uninstall', link: '/getting-started/installation' },
          { text: 'First Launch', link: '/getting-started/first-launch' },
          { text: 'Updating BeamDrop', link: '/getting-started/updating' },
        ],
      },
      {
        text: 'User Guide',
        collapsed: false,
        items: [
          { text: 'Interface Overview', link: '/user-guide/interface' },
          { text: 'Device Discovery', link: '/user-guide/discovery' },
          { text: 'Pairing Devices', link: '/user-guide/pairing' },
          { text: 'Sending Files & Folders', link: '/user-guide/sending-files' },
          { text: 'Receiving Files', link: '/user-guide/receiving-files' },
          { text: 'Managing Transfers', link: '/user-guide/transfers' },
          { text: 'Transfer History', link: '/user-guide/history' },
          { text: 'Trusted Devices', link: '/user-guide/trusted-devices' },
          { text: 'Network Monitoring', link: '/user-guide/network-monitoring' },
        ],
      },
      {
        text: 'Security',
        collapsed: false,
        items: [
          { text: 'Security Overview', link: '/security/overview' },
          { text: 'End-to-End Encryption', link: '/security/encryption' },
          { text: 'File Safety', link: '/security/file-safety' },
          { text: 'Privacy & Local Storage', link: '/security/privacy' },
        ],
      },
      {
        text: 'Troubleshooting',
        collapsed: false,
        items: [
          { text: 'Troubleshooting & Diagnostics', link: '/troubleshooting/' },
        ],
      },
      {
        text: 'Developer Guide',
        collapsed: true,
        items: [
          { text: 'Architecture Overview', link: '/developer-guide/architecture' },
          { text: 'Project Structure', link: '/developer-guide/project-structure' },
          { text: 'Development Setup & Build', link: '/developer-guide/setup' },
          { text: 'Networking & Protocol', link: '/developer-guide/networking' },
          { text: 'Database & SQLite', link: '/developer-guide/database' },
          { text: 'Testing & Contributing', link: '/developer-guide/testing' },
        ],
      },
      {
        text: 'Resources',
        collapsed: false,
        items: [
          { text: 'FAQ', link: '/faq' },
          { text: 'Downloads', link: '/downloads' },
        ],
      },
    ],

    outline: {
      level: [2, 3],
      label: 'On this page',
    },

    search: {
      provider: 'local',
      options: {
        detailedView: true,
        translations: {
          button: {
            buttonText: 'Search docs',
            buttonAriaLabel: 'Search BeamDrop documentation',
          },
          modal: {
            noResultsText: 'No matching documentation pages or FAQ entries found',
            resetButtonTitle: 'Clear search query',
            footer: {
              selectText: 'to open',
              navigateText: 'to navigate',
              closeText: 'to close',
            },
          },
        },
      },
    },

    socialLinks: [
      {
        icon: 'github',
        link: 'https://github.com/adityaudai1234-blip/Local-Send-Desktop',
        ariaLabel: 'BeamDrop GitHub Repository',
      },
    ],

    editLink: {
      pattern: 'https://github.com/adityaudai1234-blip/Local-Send-Desktop/edit/main/docs/:path',
      text: 'Suggest changes on GitHub',
    },

    docFooter: {
      prev: 'Previous',
      next: 'Next',
    },

    footer: {
      message:
        'Released under the <a href="https://github.com/adityaudai1234-blip/Local-Send-Desktop/blob/main/LICENSE">MIT License</a> · Fast. Private. Local.',
      copyright:
        'Copyright © 2026 BeamDrop Contributors · <a href="https://github.com/adityaudai1234-blip/Local-Send-Desktop">Repository</a> · <a href="https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest">Latest Releases</a> · <a href="https://github.com/adityaudai1234-blip/Local-Send-Desktop/issues">Issue Tracker</a>',
    },
  },
});
