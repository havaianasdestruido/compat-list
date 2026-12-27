import React, {useMemo, useState} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useApiJson} from './data';

const BCD_REPO = 'https://github.com/mdn/browser-compat-data/blob/main';
const BCD_TAGS = 'https://github.com/mdn/browser-compat-data/blob/main/schemas/compat-data.schema.json';

export function Sources({vm}) {
  const baseUrl = useBaseUrl('/');
  const specUrls = Array.isArray(vm.specUrl) ? vm.specUrl : vm.specUrl ? [vm.specUrl] : [];
  const apiUrl = `${baseUrl}api/entry/${encodeURI(vm.path)}.json`.replace(/\/{2,}/g, '/');
  return (
    <div className="bcd-links">
      {vm.mdnUrl ? (
        <a className="bcd-link" href={vm.mdnUrl} target="_blank" rel="noreferrer">
          MDN documentation
        </a>
      ) : null}
      {specUrls.map((url, index) => (
        <a className="bcd-link" key={url} href={url} target="_blank" rel="noreferrer">
          {specUrls.length > 1 ? `Specification ${index + 1}` : 'Specification'}
        </a>
      ))}
      {vm.sourceFile ? (
        <a className="bcd-link" href={`${BCD_REPO}/${vm.sourceFile}`} target="_blank" rel="noreferrer">
          BCD source
        </a>
      ) : null}
      <a className="bcd-link" href={apiUrl} target="_blank" rel="noreferrer">
        JSON
      </a>
      <a className="bcd-link" href={BCD_TAGS} target="_blank" rel="noreferrer">
        Schema
      </a>
    </div>
  );
}

export default function RawData({vm}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const needsFetch = open && !vm.raw;
  const {data, loading, error} = useApiJson(`api/entry/${encodeURI(vm.path)}.json`, {enabled: needsFetch});
  const raw = vm.raw ?? data?.raw ?? null;

  const text = useMemo(() => (raw ? JSON.stringify(raw, null, 2) : ''), [raw]);

  const copy = () => {
    if (!text) return;
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done, () => setCopied(false));
    }
  };

  return (
    <details className="bcd-raw" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Raw browser-compat-data source (JSON)</summary>
      {needsFetch && loading ? <p className="bcd-muted">Loading…</p> : null}
      {error ? <p className="bcd-muted">Could not load the JSON payload: {error}</p> : null}
      {text ? (
        <>
          <div className="bcd-raw__actions">
            <button type="button" className="bcd-button" onClick={copy}>
              {copied ? 'Copied!' : 'Copy JSON'}
            </button>
          </div>
          <pre className="bcd-raw__pre">
            <code>{text}</code>
          </pre>
        </>
      ) : null}
    </details>
  );
}
