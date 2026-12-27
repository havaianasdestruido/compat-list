// The feature pages are generated at build time. Keep the sidebar compact and
// use the client-side explorer for the complete, searchable feature index.
const manifest = require('./src/generated/manifest.json');

const sectionItems = manifest.sections.map((section) => ({
  type: 'category',
  label: section.label,
  items: [`${section.id}/index`],
}));

module.exports = {
  docs: [
    { type: 'doc', id: 'about' },
    { type: 'doc', id: 'metadata' },
    { type: 'doc', id: 'browsers/index' },
    ...sectionItems,
  ],
};
