import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useBcdMeta} from '../../components/bcd/useMeta';

const TOOLS = [
  {
    to: '/tools/compare',
    title: '⚖️ Feature comparison',
    body: 'Select up to eight features and compare the support state of all 17 browsers in a single matrix, including the version that introduced each feature.',
  },
  {
    to: '/tools/support-lookup',
    title: '🎯 “Can I use this in…”',
    body: 'Pick a browser and a version: you get everything that version ships (and everything it does not), split by category.',
  },
  {
    to: '/tools/browser-diff',
    title: '🆚 Browser diff',
    body: 'Compare two browsers and list the features only one of them supports, with per category counts.',
  },
  {
    to: '/search',
    title: '🔍 Search',
    body: 'Fuzzy search over every identifier in the data set with a three-state support summary for each hit.',
  },
  {
    to: '/stats',
    title: '📊 Statistics',
    body: 'Dataset wide numbers: entries per category, coverage per browser, experimental and deprecated shares.',
  },
  {
    to: '/docs/json-api',
    title: '🔌 JSON API',
    body: 'Every page has a static JSON twin under /api — ideal for build scripts, CI gates and AI tooling.',
  },
];

export default function ToolsPage() {
  const meta = useBcdMeta();
  return (
    <Layout
      title="Tools"
      description="Comparison, lookup and diff tools for MDN browser-compat-data.">
      <main className="container bcd-page">
        <h1>Tools</h1>
        <p className="bcd-muted">
          Everything below is computed in your browser from the static JSON published with the site — no server needed.
        </p>
        <div className="bcd-grid bcd-grid--tools">
          {TOOLS.map((tool) => (
            <Link key={tool.to} to={tool.to} className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">{tool.title}</span>
              <span className="bcd-card__description">{tool.body}</span>
            </Link>
          ))}
        </div>
        <section className="bcd-section bcd-prose">
          <h2>Popular entry points</h2>
          <ul className="bcd-tags">
            {['css', 'api', 'html', 'javascript', 'http', 'webextensions'].map((category) => (
              <li key={category}>
                <Link to={`/compat/${category}`}>
                  {meta.categoryById[category]?.emoji} {meta.categoryById[category]?.label ?? category}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </Layout>
  );
}
