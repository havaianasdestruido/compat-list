import React, {useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import SearchBox, {SearchResults} from '../components/bcd/SearchBox';
import {useBcdMeta} from '../components/bcd/useMeta';
import {useQueryParams} from '../components/bcd/useQuery';

export default function SearchPage() {
  const meta = useBcdMeta();
  const params = useQueryParams();
  const [category, setCategory] = useState('');
  const query = params.get('q') || '';

  return (
    <Layout
      title="Search the compatibility data"
      description="Search every identifier of MDN browser-compat-data and see at a glance which browsers support it.">
      <main className="container bcd-page">
        <h1>Search</h1>
        <p className="bcd-muted">
          Every one of the {meta.counts.entries?.toLocaleString?.('en-US') ?? meta.counts.entries} identifiers is
          searchable. Results are ranked by how well the last path segment matches, so <code>at</code> finds{' '}
          <code>Array.at</code> before unrelated deep paths.
        </p>

        <SearchBox autoFocus limit={20} />

        <div className="bcd-facets">
          <button
            type="button"
            className={`bcd-facet ${category === '' ? 'bcd-facet--active' : ''}`}
            onClick={() => setCategory('')}>
            All categories
          </button>
          {meta.categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`bcd-facet ${category === item.id ? 'bcd-facet--active' : ''}`}
              onClick={() => setCategory(item.id)}>
              {item.emoji} {item.label}
            </button>
          ))}
        </div>

        {query ? (
          <SearchResults query={query} category={category || undefined} limit={200} />
        ) : (
          <div className="bcd-prose bcd-search__suggestions">
            <h2>Try one of these</h2>
            <ul className="bcd-tags">
              {[
                'api.fetch',
                'css.properties.display',
                'javascript.builtins.Array.at',
                'css.properties.color-mix',
                'api.CookieStore',
                'html.elements.dialog',
                'webassembly.instructions',
                'webextensions.api.scripting',
                'http.headers.Set-Cookie',
                'api.ViewTransition',
              ].map((path) => (
                <li key={path}>
                  <Link to={`/search?q=${encodeURIComponent(path)}`} className="bcd-mono">
                    {path}
                  </Link>
                </li>
              ))}
            </ul>
            <h2>Shortcuts</h2>
            <ul>
              <li>
                <Link to="/tools/compare">Compare several features side by side</Link>
              </li>
              <li>
                <Link to="/tools/support-lookup">List everything a browser version supports</Link>
              </li>
              <li>
                <Link to="/browsers">Browser profiles and release history</Link>
              </li>
            </ul>
          </div>
        )}
      </main>
    </Layout>
  );
}
