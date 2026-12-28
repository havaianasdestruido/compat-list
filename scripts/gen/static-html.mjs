/**
 * Static HTML generator: the high-volume page families.
 *
 * Docusaurus compiles every markdown file into its own webpack module and needs roughly
 * 0.4 MB of heap per page, so 26k pages would not build in CI. The analysis and navigation
 * pages stay in Docusaurus; these three families are written straight into `static/` as
 * plain HTML that Docusaurus copies verbatim, sharing the site's colour tokens, navbar and
 * dark-mode key (see `scripts/lib/html.mjs`) so the whole site reads as one product.
 *
 *   - one page per BCD entry            /features/<ns>/<group…>/<leaf>/
 *   - one page per browser release      /timeline/<browser>/<version>/  (+ /year/<year>/)
 *   - one page per web-features tag     /collections/<tag>/
 *   - shared CSS/JS + sitemap chunks + robots.txt
 *
 * Every URL produced here is reserved through ctx.reserve() so it cannot collide with a
 * Docusaurus route, and the generator fails loudly if a static path would be written twice.
 */

import fs from 'node:fs';
import path from 'node:path';

import {
	ENTRY_CSS,
	ENTRY_JS,
	badge,
	breadcrumbHtml,
	compactBadge,
	coreFamiliesHtml,
	definitionHtml,
	escapeHtml,
	inlineHtml,
	paginationHtml,
	jsonBlockHtml,
	matrixFor,
	namespaceLabel,
	page,
	statusBits,
	supportTableHtml,
	tableHtml,
} from '../lib/html.mjs';
import {BROWSER_IDS, BROWSERS, CORE_FAMILIES, NAMESPACE_LABELS, bcdTimestamp, bcdVersion} from '../lib/model.mjs';
import {isSupportive, slugOf, statusLine} from '../lib/render.mjs';
import {buildCollectionMaps, buildTimeMaps, everSupported} from '../lib/maps.mjs';
import {allPairs, diff as pairDiff, pairAnalysis} from './compare.mjs';
import {pairSlug} from './browsers.mjs';
import {groupStats} from './features.mjs';
import {groupUrl} from '../lib/render.mjs';
import {GROUP_PAGE_SIZE, STATES} from '../lib/model.mjs';
import {groupedListHtml} from '../lib/html.mjs';

const SUBFEATURE_LIMIT = 150;
const LISTING_LIMIT = 250;
const PAIR_EXAMPLES = 150;
const RELEASE_LIMIT = 2000;
const SITEMAP_CHUNK = 5000;

/** URL of a browser release page; mirrors the slug rules used by the MDX pages. */
export function releaseUrl(browserId, version) {
	return `/timeline/${slugOf(browserId)}/${slugOf(version)}/`;
}

export function yearUrl(browserId, year) {
	return `/timeline/${slugOf(browserId)}/year/${slugOf(String(year))}/`;
}

export function collectionUrl(name) {
	return `/collections/${slugOf(name)}/`;
}

export async function generateStaticHtml(ctx) {
	const {root, model, log} = ctx;
	const publicDir = path.join(root, 'build-static');
	// Assets shared with the Docusaurus pages are copied into static/ so the dev server
	// and the production bundle both see them.
	const assetsDir = path.join(root, 'static');
	const urls = [];
	const written = new Set();

	function write(url, html) {
		const clean = url.endsWith('/') ? url : `${url}/`;
		// `ctx.reserve()` records the owning key; structural Docusaurus pages register as
		// 'page', so a URL claimed by one of them must not be reused by a static page.
		if (ctx.reserved.get(clean) === 'page') {
			throw new Error(`static HTML would overwrite a Docusaurus route: ${clean}`);
		}
		if (written.has(clean)) throw new Error(`static HTML path written twice: ${clean}`);
		if (!ctx.reserved.has(clean)) ctx.reserve(clean);
		written.add(clean);
		const target = path.join(publicDir, clean.replace(/^\//, ''), 'index.html');
		fs.mkdirSync(path.dirname(target), {recursive: true});
		fs.writeFileSync(target, html);
		urls.push(clean);
	}

	fs.mkdirSync(path.join(assetsDir, 'bcd'), {recursive: true});
	fs.writeFileSync(path.join(assetsDir, 'bcd', 'entry.css'), ENTRY_CSS);
	fs.writeFileSync(path.join(assetsDir, 'bcd', 'entry.js'), ENTRY_JS);

	// ---------------------------------------------------------------- entry pages
	const byGroup = new Map();
	for (const group of model.groups.values()) byGroup.set(group.key, group.entries);
	const collections = buildCollectionMaps(model);
	const {byVersion, byYear} = buildTimeMaps(model);
	const allEntries = [...model.entries.values()];

	let entryPages = 0;
	for (const group of model.groups.values()) {
		const siblings = [...(byGroup.get(group.key) ?? [])].sort((a, b) => a.key.localeCompare(b.key));
		for (const entry of siblings) {
			write(entry.__url, entryPage(ctx, entry, group, siblings, collections));
			entryPages++;
		}
	}
	log(`entries: ${entryPages} HTML pages`);

	// -------------------------------------------------------------- timeline pages
	let timelinePages = 0;
	for (const id of BROWSER_IDS) {
		const browser = BROWSERS[id];
		const vmap = byVersion.get(id);
		const releases = [...(browser.releases ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
		for (const release of releases) {
			const entries = vmap?.get(release.version) ?? [];
			if (!release.date && !entries.length) continue;
			write(releaseUrl(id, release.version), releasePage(ctx, id, browser, release, entries));
			timelinePages++;
		}
		for (const [year, entries] of [...(byYear.get(id) ?? new Map())].sort((a, b) => a[0].localeCompare(b[0]))) {
			write(yearUrl(id, year), yearPage(ctx, id, browser, year, entries, releases, vmap));
			timelinePages++;
		}
	}
	log(`timeline: ${timelinePages} release/year pages`);

	// ------------------------------------------------------------ collection pages
	let collectionPages = 0;
	for (const [tag, entries] of [...collections.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
		write(collectionUrl(tag.replace(/^web-features:/, '')), collectionPage(ctx, tag, entries));
		collectionPages++;
	}
	log(`collections: ${collectionPages} pages`);

	// ------------------------------------------------------------- group matrix pages
	const sortedGroups = [...model.groups.values()].sort((a, b) => a.key.localeCompare(b.key));
	let groupPages = 0;
	for (const group of sortedGroups) {
		const list = [...group.entries].sort((a, b) => a.key.localeCompare(b.key));
		const root = (group.rootEntry ? ctx.matrixUrl(group.key) : groupUrl(group)).replace(/\/$/, '');
		const pages = Math.max(1, Math.ceil(list.length / GROUP_PAGE_SIZE));
		for (let page = 1; page <= pages; page++) {
			const url = page === 1 ? `${root}/` : `${root}/page-${page}/`;
			write(url, groupPage(ctx, group, list, url, page, pages));
			groupPages++;
		}
	}
	log(`groups: ${groupPages} matrix pages for ${sortedGroups.length} groups`);

	// ------------------------------------------------------------------ pair pages
	let pairPages = 0;
	for (const [a, b] of allPairs()) {
		write(`/compare/${pairSlug(a, b)}/`, pairPage(ctx, a, b, allEntries));
		pairPages++;
	}
	log(`compare: ${pairPages} browser-pair pages`);

	// ------------------------------------------------------------------- sitemaps
	const origin = ctx.baseUrl.replace(/\/$/, '');
	urls.sort();
	for (let index = 0, part = 1; index < urls.length; index += SITEMAP_CHUNK, part++) {
		const chunk = urls.slice(index, index + SITEMAP_CHUNK);
		fs.writeFileSync(
			path.join(assetsDir, `sitemap-data-${part}.xml`),
			`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${chunk
	.map((url) => `  <url><loc>${origin}${url}</loc><lastmod>${String(bcdTimestamp).slice(0, 10)}</lastmod></url>`)
	.join('\n')}
</urlset>
`,
		);
	}
	fs.writeFileSync(
		path.join(assetsDir, 'robots.txt'),
		`User-agent: *
Allow: /

# sitemap.xml is generated by Docusaurus (guides, groups, browsers, compare, stats…)
# sitemap-data-N.xml cover the static HTML entry, timeline and collection pages.
${[1, Math.ceil(urls.length / SITEMAP_CHUNK)]
	.map(() => '')
	.join('')}
Sitemap: ${origin}/sitemap.xml
${Array.from({length: Math.ceil(urls.length / SITEMAP_CHUNK)}, (_, i) => `Sitemap: ${origin}/sitemap-data-${i + 1}.xml`).join('\n')}
`,
	);
	log(`sitemap: ${Math.ceil(urls.length / SITEMAP_CHUNK)} chunks covering ${urls.length} static pages`);

	return {entryPages, timelinePages, collectionPages, groupPages, pairPages, staticPages: urls.length};
}

// ========================================================================== entry
function entryPage(ctx, entry, group, siblings, collections) {
	const codes = BROWSER_IDS.map((id) => entry.support[id].code);
	const supported = codes.filter(isSupportive).length;
	const index = siblings.findIndex((sibling) => sibling.key === entry.key);
	const prev = index > 0 ? siblings[index - 1] : null;
	const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;
	const isRoot = group.rootEntry === entry;

	const coreBits = CORE_FAMILIES.map((family, i) => {
		const code = entry.coreSupport[i];
		const glyph = code === 'y' ? '✅' : everSupported(code) ? '🟠' : '❌';
		return `${escapeHtml(family.label)} ${glyph}`;
	}).join(' · ');

	const crumb = breadcrumbHtml([
		['Compatibility data', '/features/'],
		[namespaceLabel(entry.ns), `/features/${slugOf(entry.ns)}/`],
		[isRoot ? group.key : group.key.split('/').slice(1).join('.'), isRoot ? null : ctx.urlOf(group.key)],
		[entry.name, null],
	]);

	const facts = [
		['BCD path', `<code>${escapeHtml(entry.key)}</code>`],
		[
			'Baseline (derived)',
			entry.baseline.available
				? `newly available ${escapeHtml(entry.baseline.date)} (year ${entry.baseline.year}) · widely available ${escapeHtml(
						entry.widelyAvailable ?? '—',
					)}`
				: 'not available in all four core families yet',
		],
		[
			'Supported by',
			`${supported} of ${BROWSER_IDS.length} browsers <span class="muted">(${
				BROWSER_IDS.filter((id, i) => isSupportive(codes[i]))
					.map((id) => escapeHtml(BROWSERS[id].name))
					.join(', ') || 'none'
			})</span>`,
		],
		[
			'First supported by',
			entry.firstSupport
				? `${badge(entry.support[entry.firstSupport.browser])} <a href="/browsers/${slugOf(entry.firstSupport.browser)}/">${escapeHtml(
						BROWSERS[entry.firstSupport.browser].name,
					)}</a> ${escapeHtml(entry.firstSupport.version ?? '')} on ${escapeHtml(entry.firstSupport.date ?? '')}`
				: 'no tracked browser supports it',
		],
		['Core families', coreBits || '—'],
		['Sub-features', entry.subfeatures.length ? String(entry.subfeatures.length) : 'none recorded'],
		[
			'Spec',
			entry.specUrls.length
				? entry.specUrls.map((url) => `<a href="${escapeHtml(url)}">${escapeHtml(shortUrl(url))}</a>`).join(' · ')
				: 'not recorded in BCD',
		],
		[
			'MDN article',
			entry.mdnUrl ? `<a href="${escapeHtml(entry.mdnUrl)}">${escapeHtml(shortUrl(entry.mdnUrl))}</a>` : '—',
		],
		[
			'Source file',
			`<a href="https://github.com/mdn/browser-compat-data/blob/main/${escapeHtml(entry.sourceFile)}"><code>${escapeHtml(
				entry.sourceFile,
			)}</code></a>`,
		],
	];
	if (entry.featureGroups.length) {
		facts.push([
			'Collections',
			entry.featureGroups
				.map(
					(tag) =>
						`<a href="${collectionUrl(tag.replace(/^web-features:/, ''))}">${escapeHtml(tag.replace(/^web-features:/, ''))}</a>`,
				)
				.join(' · '),
		]);
	}

	const parts = [
		entry.description ? `<p class="lede">${inlineHtml(entry.description)}</p>` : '',
		statusBits(entry) ? `<p>${statusBits(entry)}</p>` : '',
		entry.tags.length
			? `<p>${entry.tags.map((tag) => `<span class="pill unknown">${escapeHtml(tag)}</span>`).join(' ')}</p>`
			: '',
		`<blockquote>${statusLine(entry)}</blockquote>`,
		'<h2 id="at-a-glance">At a glance</h2>',
		definitionHtml(facts),
		'<h2 id="browser-support">Browser support</h2>',
		supportTableHtml(entry),
		'<h2 id="core-families">Core browser families</h2>',
		'<p class="muted">Baseline-style availability is derived from version numbers and release dates — see the <a href="/guides/methodology/">methodology</a>. A family counts as available only when all of its desktop and mobile members fully support the entry.</p>',
		coreFamiliesHtml(entry),
	];

	if (entry.subfeatures.length) {
		const capped = entry.subfeatures.length > SUBFEATURE_LIMIT;
		parts.push(
			`<h2 id="sub-features">Direct sub-features (${entry.subfeatures.length})</h2>`,
			`<p class="muted">Each sub-feature is its own entry in the data with its own page${
				capped ? `; the first ${SUBFEATURE_LIMIT} are listed here` : ''
			}.</p>`,
			matrixFor(entry.subfeatures.slice(0, SUBFEATURE_LIMIT)),
		);
		if (isRoot) {
			parts.push(
				`<p><a href="${ctx.matrixUrl(group.key)}">Full matrix of all ${group.entries.length} entries in ${escapeHtml(group.key)}</a> · <a href="/explorer/?group=${encodeURIComponent(group.key)}">filter this group in the Explorer</a></p>`,
			);
		}
	} else if (isRoot) {
		parts.push(
			'<h2 id="group-matrix">Group matrix</h2>',
			`<p class="muted">This entry is the root of the <code>${escapeHtml(group.key)}</code> group, which holds ${group.entries.length} entries in total.</p>`,
			`<p><a href="${ctx.matrixUrl(group.key)}">Open the support matrix</a> · <a href="/explorer/?group=${encodeURIComponent(group.key)}">Explorer</a></p>`,
		);
	}

	parts.push(
		'<h2 id="statements">Support statement details</h2>',
		'<p class="muted">Everything the data stores per browser, in the published order — including superseded, prefixed, flagged and removed statements, and the notes.</p>',
		statementsBlock(entry),
		'<h2 id="related">Related entries</h2>',
		relatedBlock(ctx, entry, group, collections),
		'<h2 id="raw">Raw data</h2>',
		jsonBlockHtml(`__compat for ${entry.key} in @mdn/browser-compat-data ${bcdVersion}`, entry.compat),
	);

	return page({
		title: entry.key,
		description: `${entry.key} — browser compatibility from MDN browser-compat-data ${bcdVersion}: supported in ${supported} of ${BROWSER_IDS.length} browsers${
			entry.baseline.available ? `, Baseline available since ${entry.baseline.date}` : ''
		}.`,
		section: 'features',
		breadcrumb: crumb,
		base: ctx.baseUrl,
		content: parts.filter(Boolean).join('\n'),
		prev: prev ? {href: prev.__url, label: prev.key} : null,
		next: next ? {href: next.__url, label: next.key} : null,
	});
}

/** A statement adds information the summary table cannot show. */
function hasExtra(info) {
	return (
		info.statements.length > 1 ||
		info.notes.length > 0 ||
		info.flags.length > 0 ||
		Boolean(info.prefix) ||
		Boolean(info.alternativeName) ||
		Boolean(info.removed) ||
		Boolean(info.last) ||
		info.implUrls.length > 0 ||
		(info.partial && info.code !== 'p')
	);
}

function statementsBlock(entry) {
	const sections = [];
	let plain = 0;
	for (const id of BROWSER_IDS) {
		const info = entry.support[id];
		if (!info.statements.length) continue;
		if (!hasExtra(info)) {
			plain++;
			continue;
		}
		const items = info.statements.map((statement) => {
			const bits = [];
			bits.push(
				statement.version_added === false
					? '<strong>not supported</strong>'
					: statement.version_added === null || statement.version_added === undefined
						? '<strong>support unknown</strong>'
						: statement.version_added === 'preview'
							? '<strong>preview releases only</strong>'
							: `since version <code>${escapeHtml(statement.version_added)}</code>`,
			);
			if (statement.version_last) bits.push(`last supported <code>${escapeHtml(statement.version_last)}</code>`);
			if (statement.version_removed) bits.push(`removed in <code>${escapeHtml(statement.version_removed)}</code>`);
			if (statement.prefix) bits.push(`prefix <code>${escapeHtml(statement.prefix)}</code>`);
			if (statement.alternative_name) bits.push(`alternative name <code>${escapeHtml(statement.alternative_name)}</code>`);
			if (statement.partial_implementation) bits.push('<em>partial implementation</em>');
			for (const flag of statement.flags ?? []) {
				bits.push(
					`${flag.type === 'preference' ? 'preference' : 'runtime flag'} <code>${escapeHtml(flag.name)}</code>${
						flag.value_to_set ? ` = <code>${escapeHtml(flag.value_to_set)}</code>` : ''
					}${flag.set_default ? ` <span class="muted">(default ${escapeHtml(flag.set_default)})</span>` : ''}`,
				);
			}
			if (statement.impl_url) bits.push(`<a href="${escapeHtml(statement.impl_url)}">implementation tracking</a>`);
			const notes = (statement.notes ?? []).map((note) => `<p class="note">${inlineHtml(note)}</p>`).join('');
			return `<li>${bits.join('; ')}.${notes}</li>`;
		});
		sections.push(
			`<h3>${escapeHtml(BROWSERS[id].name)} ${compactBadge(entry.support[id], {version: true})}</h3><ul>${items.join('')}</ul>`,
		);
	}
	const entryNotes = entry.compat.notes;
	if (entryNotes) {
		sections.push(
			`<h3>Entry-level notes</h3>${(Array.isArray(entryNotes) ? entryNotes : [entryNotes])
				.map((note) => `<p class="note">${inlineHtml(note)}</p>`)
				.join('')}`,
		);
	}
	if (plain) {
		sections.push(
			`<p class="muted">${plain} ${plain === 1 ? 'browser has' : 'browsers have'} a single unqualified statement — the version and date are in the support table above and the exact text is in the raw JSON below.</p>`,
		);
	}
	if (!sections.length) {
		return '<p class="muted">This entry stores no support statements at all — it carries metadata only (status, tags, spec or source links). Browsers are listed in the support table above as <em>no statement</em>.</p>';
	}
	return sections.join('\n');
}

function relatedBlock(ctx, entry, group, collections) {
	const rows = [];
	if (entry.parentKey) {
		const parent = ctx.model.entries.get(entry.parentKey);
		rows.push([
			'Super-feature',
			parent
				? `<a href="${parent.__url}"><code>${escapeHtml(parent.key)}</code></a>`
				: `<code>${escapeHtml(entry.parentKey)}</code> <span class="muted">(a group, not an entry page)</span>`,
		]);
	}
	const sameParent = group.entries.filter((sibling) => sibling.parentKey === entry.parentKey && sibling.key !== entry.key);
	if (sameParent.length) {
		const shown = sameParent.slice(0, 16);
		rows.push([
			`Siblings (${sameParent.length})`,
			shown.map((sibling) => `<a href="${sibling.__url}">${escapeHtml(sibling.name)}</a>`).join(' · ') +
				(sameParent.length > shown.length ? ' <span class="muted">…</span>' : ''),
		]);
	}
	const sameFile = (ctx.entriesBySourceFile.get(entry.sourceFile) ?? []).filter((other) => other.key !== entry.key);
	if (sameFile.length) {
		const shown = sameFile.slice(0, 24);
		rows.push([
			`Other entries in ${escapeHtml(path.basename(entry.sourceFile))} (${sameFile.length})`,
			shown.map((other) => `<a href="${other.__url}">${escapeHtml(other.name)}</a>`).join(' · ') +
				(sameFile.length > shown.length ? ' <span class="muted">…</span>' : ''),
		]);
	}
	if (entry.featureGroups.length) {
		rows.push([
			'Collected in',
			entry.featureGroups
				.map((tag) => {
					const name = tag.replace(/^web-features:/, '');
					return `<a href="${collectionUrl(name)}">${escapeHtml(name)}</a> <span class="muted">(${(collections.get(tag) ?? []).length} entries)</span>`;
				})
				.join(' · '),
		]);
	}
	rows.push([
		'Group',
		`<a href="${ctx.urlOf(group.key)}">${escapeHtml(group.key)}</a> — <a href="${ctx.matrixUrl(group.key)}">matrix</a> · <a href="/explorer/?group=${encodeURIComponent(group.key)}">Explorer</a>`,
	]);
	rows.push(['Data dictionary', '<a href="/reference/data-dictionary/">what each field means</a>']);
	return tableHtml(['Relation', 'Where to look next'], rows, {cls: 'related'});
}

// ======================================================================== release
function releasePage(ctx, id, browser, release, entries) {
	const byNamespace = new Map();
	for (const entry of entries) byNamespace.set(entry.ns, (byNamespace.get(entry.ns) ?? 0) + 1);
	const date = release.date ? String(release.date).slice(0, 10) : null;
	const listing = entries.slice(0, LISTING_LIMIT);

	const facts = [
		['Browser', `<a href="/browsers/${slugOf(id)}/">${escapeHtml(browser.name)}</a> <span class="muted">(${escapeHtml(browser.type)})</span>`],
		['Version', `<code>${escapeHtml(release.version)}</code>`],
		['Release date', date ? escapeHtml(date) : 'not recorded (planned or unknown)'],
		['Status', escapeHtml(release.status ?? '—')],
		['Engine', `${escapeHtml(release.engine ?? '—')} ${release.engineVersion ? `<code>${escapeHtml(release.engineVersion)}</code>` : ''}`],
		['Release notes', release.releaseNotes ? `<a href="${escapeHtml(release.releaseNotes)}">${escapeHtml(shortUrl(release.releaseNotes))}</a>` : '—'],
		['Entries first supported here', String(entries.length)],
	];

	const parts = [
		entries.length
			? `<p class="lede">${entries.length} ${entries.length === 1 ? 'entry is' : 'entries are'} first supported by ${escapeHtml(browser.name)} ${escapeHtml(release.version)}. Browser-compat-data does not store feature descriptions, so “first supported” means this release is the earliest supporting release recorded for the entry — it can be documentation of something that shipped earlier.</p>`
			: `<p class="lede">${escapeHtml(browser.name)} ${escapeHtml(release.version)}${date ? ` (${escapeHtml(date)})` : ''} is not the first supporting release of any entry in the data${
					['planned', 'beta', 'nightly', 'current'].includes(String(release.status)) ? ` — its status in the data is <code>${escapeHtml(release.status)}</code>` : ''
				}. The full release list lives on the <a href="/timeline/${slugOf(id)}/">${escapeHtml(browser.name)} timeline</a>.</p>`,
		definitionHtml(facts),
	];

	if (entries.length) {
		const list = groupedListHtml(entries, {limit: RELEASE_LIMIT});
		parts.push(
			'<h2 id="by-namespace">Breakdown by namespace</h2>',
			'<div class="cards">' +
				[...byNamespace.entries()]
					.sort((a, b) => b[1] - a[1])
					.map(
						([ns, count]) =>
							`<div class="card"><b>${count}</b><small>${escapeHtml(NAMESPACE_LABELS[ns] ?? ns)} · <code>${escapeHtml(ns)}</code></small></div>`,
					)
					.join('') +
				'</div>',
			`<h2 id="entries">Entries first supported here${entries.length > RELEASE_LIMIT ? ` (first ${RELEASE_LIMIT})` : ''}</h2>`,
			`<p><label>Filter <input type="search" data-filter="listing" aria-label="Filter the entry list" placeholder="type to narrow the list"></label> <span class="muted" data-filter-count="${list.shown}">${list.shown} of ${entries.length} entries</span></p>`,
			`<div id="listing">${list.html}</div>`,
			entries.length > RELEASE_LIMIT
				? `<p class="muted">This page lists ${RELEASE_LIMIT} of ${entries.length} entries; the complete set is reachable through the <a href="/explorer/?browser=${id}">Explorer</a> and the <a href="/features/${slugOf(entries[0].ns)}/">namespace hubs</a>.</p>`
				: '',
		);
	}

	return page({
		title: `${browser.name} ${release.version}${date ? ` — ${date}` : ''}`,
		description: `${browser.name} ${release.version}: ${entries.length} browser-compat-data entries were first supported in this release${date ? ` (${date})` : ''}.`,
		section: 'timeline',
		breadcrumb: breadcrumbHtml([
			['Timelines', '/timeline/'],
			[browser.name, `/timeline/${slugOf(id)}/`],
			[`version ${release.version}`, null],
		]),
		base: ctx.baseUrl,
		content: parts.filter(Boolean).join('\n'),
	});
}

function yearPage(ctx, id, browser, year, entries, releases, vmap) {
	const byNamespace = new Map();
	for (const entry of entries) byNamespace.set(entry.ns, (byNamespace.get(entry.ns) ?? 0) + 1);
	const listing = entries.slice(0, LISTING_LIMIT);
	const yearReleases = releases.filter((release) => String(release.date ?? '').startsWith(String(year)));

	const parts = [
		`<p class="lede">${entries.length} entries have ${escapeHtml(browser.name)} as their earliest supporting release with a date in <strong>${escapeHtml(String(year))}</strong>. Dates come from the release list of the browser in browser-compat-data.</p>`,
		definitionHtml([
			['Entries first supported', String(entries.length)],
			['Releases that year', String(yearReleases.length)],
			['Namespaces touched', String(byNamespace.size)],
			['Explorer', `<a href="/explorer/?browser=${id}&amp;year=${year}">filter by browser and year</a>`],
		]),
		'<h2 id="by-namespace">Breakdown by namespace</h2>',
		'<div class="cards">' +
			[...byNamespace.entries()]
				.sort((a, b) => b[1] - a[1])
				.map(([ns, count]) => `<div class="card"><b>${count}</b><small>${escapeHtml(NAMESPACE_LABELS[ns] ?? ns)}</small></div>`)
				.join('') +
			'</div>',
		'<h2 id="releases">Releases</h2>',
		yearReleases.length
			? tableHtml(
					['Version', 'Date', 'Status', 'Engine', 'First supported here', 'Page'],
					yearReleases.map((release) => [
						`<code>${escapeHtml(release.version)}</code>`,
						escapeHtml(String(release.date ?? '').slice(0, 10)),
						escapeHtml(release.status ?? '—'),
						escapeHtml(release.engine ?? '—'),
						String((vmap?.get(release.version) ?? []).length),
						`<a href="${releaseUrl(id, release.version)}">details</a>`,
					]),
				)
			: '<p class="muted">No dated release for this browser in that year.</p>',
		`<h2 id="entries">Entries${entries.length > LISTING_LIMIT ? ` (first ${LISTING_LIMIT} of ${entries.length})` : ''}</h2>`,
		`<p><label>Filter <input type="search" data-filter="listing" aria-label="Filter the entry list"></label> <span class="muted" data-filter-count="${groupedList(entries, LISTING_LIMIT).shown}">${groupedList(entries, LISTING_LIMIT).shown} of ${entries.length} entries</span></p>`,
		`<div id="listing">${groupedList(entries, LISTING_LIMIT).html}</div>`,
		entries.length > LISTING_LIMIT
			? `<p class="muted">Year pages are summaries: the listing is capped at ${LISTING_LIMIT} rows and each release above links to its own complete page. The <a href="/explorer/?browser=${id}">Explorer</a> filters the same set interactively.</p>`
			: '',
	];

	return page({
		title: `${browser.name} in ${year}`,
		description: `${entries.length} browser-compat-data entries were first supported by ${browser.name} during ${year}, across ${yearReleases.length} releases.`,
		section: 'timeline',
		breadcrumb: breadcrumbHtml([
			['Timelines', '/timeline/'],
			[browser.name, `/timeline/${slugOf(id)}/`],
			[String(year), null],
		]),
		base: ctx.baseUrl,
		content: parts.filter(Boolean).join('\n'),
	});
}

// ==================================================================== collection
function collectionPage(ctx, tag, entries) {
	const name = tag.replace(/^web-features:/, '');
	const supported = entries.filter((entry) => entry.baseline.available);
	const byNamespace = new Map();
	for (const entry of entries) byNamespace.set(entry.ns, (byNamespace.get(entry.ns) ?? 0) + 1);
	const dates = supported.map((entry) => entry.baseline.date).sort();
	const listing = entries.slice(0, LISTING_LIMIT);
	const fullyCore = entries.filter((entry) => entry.coreSupport.every((code) => code === 'y'));

	return page({
		title: `Collection: ${name}`,
		description: `web-features:${name} — ${entries.length} browser-compat-data entries, ${supported.length} derived-Baseline available.`,
		section: 'collections',
		breadcrumb: breadcrumbHtml([['Collections', '/collections/'], [name, null]]),
		base: ctx.baseUrl,
		content: [
			`<p class="lede">“${escapeHtml(name)}” is a <code>web-features</code> collection: ${entries.length} ${
				entries.length === 1 ? 'entry carries' : 'entries carry'
			} the tag <code>${escapeHtml(tag)}</code>. MDN uses these tags to tie entries to the curated features shown in its compatibility dashboard.</p>`,
			definitionHtml([
				['Tag', `<code>${escapeHtml(tag)}</code>`],
				['Entries', String(entries.length)],
				['Baseline available (derived)', `${supported.length} of ${entries.length}`],
				['All four core families', String(fullyCore.length)],
				['Newly available between', dates.length ? `${dates[0]} … ${dates[dates.length - 1]}` : '—'],
				['Namespaces', [...byNamespace.keys()].map((ns) => escapeHtml(namespaceLabel(ns))).join(', ') || '—'],
				[
					'Browser with the fewest of these entries',
					(()=> {
						let worst = null;
						for (const id of BROWSER_IDS) {
							const count = entries.filter((entry) => isSupportive(entry.support[id].code)).length;
							if (worst === null || count < worst.count) worst = {id, count};
						}
						return `${escapeHtml(BROWSERS[worst.id].name)} — ${worst.count} of ${entries.length}`;
					})(),
				],
				['Search', `<a href="/explorer/?collection=${encodeURIComponent(tag)}">open in the Explorer</a>`],
			]),
			'<h2 id="by-namespace">Breakdown by namespace</h2>',
			'<div class="cards">' +
				[...byNamespace.entries()]
					.sort((a, b) => b[1] - a[1])
					.map(([ns, count]) => `<div class="card"><b>${count}</b><small>${escapeHtml(NAMESPACE_LABELS[ns] ?? ns)}</small></div>`)
					.join('') +
				'</div>',
			`<h2 id="entries">Entries${entries.length > LISTING_LIMIT ? ` (first ${LISTING_LIMIT} of ${entries.length})` : ''}</h2>`,
			`<div id="listing">${matrixFor(listing, [
				{label: 'Namespace', cell: (entry) => `<code>${escapeHtml(entry.ns)}</code>`},
				{label: 'Baseline', cell: (entry) => (entry.baseline.available ? escapeHtml(entry.baseline.date) : '—')},
			])}</div>`,
			listing.length
				? `<p class="muted">The full tag vocabulary lives on the <a href="/collections/">collections hub</a>; each entry links to its own page above.</p>`
				: '',
		]
			.filter(Boolean)
			.join('\n'),
	});
}

/** grouped list helper that never returns undefined counts */
function groupedList(entries, limit) {
	const result = groupedListHtml(entries, {limit});
	return result;
}

// ======================================================================== groups
function groupPage(ctx, group, list, url, pageIndex, pages) {
	const stats = groupStats(list);
	const slice = list.slice((pageIndex - 1) * GROUP_PAGE_SIZE, pageIndex * GROUP_PAGE_SIZE);
	const root = url.replace(/\/page-\d+\/$/, '').replace(/\/$/, '');
	const isRootGroup = Boolean(group.rootEntry);
	const years = list.map((entry) => entry.firstSupport?.date?.slice(0, 4)).filter(Boolean).sort();

	const facts = [
		['Namespace', `<a href="/features/${slugOf(group.ns)}/">${escapeHtml(namespaceLabel(group.ns))}</a> <span class="muted">(<code>${escapeHtml(group.ns)}</code>)</span>`],
		['Group path', `<code>${escapeHtml(group.key)}</code>`],
		['Entries', String(list.length)],
		['Entries with sub-features', String(list.filter((entry) => entry.subfeatures.length).length)],
		['Experimental', String(list.filter((entry) => entry.status.experimental).length)],
		['Deprecated', String(list.filter((entry) => entry.status.deprecated).length)],
		['Non-standard', String(list.filter((entry) => entry.status.standard_track === false).length)],
		['Entries needing a flag somewhere', String(stats.withFlags)],
		['All four core families support it', String(stats.supportedAll)],
		['No core family supports it', String(stats.supportedNone)],
		['Derived Baseline available', String(stats.baseline)],
		['First support seen', years.length ? `${years[0]} → ${years[years.length - 1]}` : '—'],
	];

	const matrix = matrixFor(slice, [
		{label: 'Sub', cell: (entry) => (entry.subfeatures.length ? String(entry.subfeatures.length) : '·')},
		{label: 'Depth', cell: (entry) => String(entry.depth)},
	]);
	const pager = paginationHtml({base: root, page: pageIndex, pages, label: `${group.key} matrix pages`});

	const parts = [
		`<p class="lede">${
			isRootGroup
				? `Support matrix for every entry of the <code>${escapeHtml(group.key)}</code> group, whose root entry is <a href="${group.rootEntry.__url}"><code>${escapeHtml(group.rootEntry.key)}</code></a>.`
				: `The <code>${escapeHtml(group.key)}</code> folder of the data holds <strong>${list.length}</strong> entries, each with its own page.`
		}</p>`,
		'<h2 id="at-a-glance">Group at a glance</h2>',
		definitionHtml(facts),
		'<h2 id="distribution">Support distribution</h2>',
		stateCountsHtml(stats.byState, list.length),
		`<h2 id="matrix">Matrix, page ${pageIndex} of ${pages}</h2>`,
		`<p><label>Filter <input type="search" data-filter="listing" aria-label="Filter the matrix" placeholder="type to narrow the rows"></label> <span class="muted" data-filter-count="${slice.length}">${slice.length} rows on this page</span></p>`,
		pager,
		`<div id="listing">${matrix}</div>`,
		pager,
		'<h2 id="explore">Explore</h2>',
		`<ul class="links">
			<li><a href="/explorer/?group=${encodeURIComponent(group.key)}">Explorer — all ${list.length} entries, filterable</a></li>
			<li><a href="/features/${slugOf(group.ns)}/">${escapeHtml(namespaceLabel(group.ns))} hub</a></li>
			${isRootGroup ? `<li><a href="${group.rootEntry.__url}">root entry page</a></li>` : ''}
			<li><a href="/reference/data-files/">JSON / CSV exports</a></li>
		</ul>`,
	];

	return page({
		title: isRootGroup ? `${group.key} — support matrix` : `${group.key} — ${list.length} entries`,
		description: `Compatibility matrix for the ${list.length} entries of ${group.key} in MDN browser-compat-data ${bcdVersion} across ${BROWSER_IDS.length} browsers, page ${pageIndex} of ${pages}.`,
		section: 'features',
		breadcrumb: breadcrumbHtml([
			['Compatibility data', '/features/'],
			[namespaceLabel(group.ns), `/features/${slugOf(group.ns)}/`],
			[isRootGroup ? group.key : group.key.split('/').slice(1).join('.'), isRootGroup ? group.rootEntry.__url : null],
			...(pages > 1 ? [[`page ${pageIndex}`, null]] : []),
		]),
		base: ctx.baseUrl,
		content: parts.filter(Boolean).join('\n'),
	});
}

function stateCountsHtml(perBrowser, total) {
	const rows = BROWSER_IDS.map((id) => {
		const counts = perBrowser[id] ?? {};
		const supportive = ['y', 'p', 'f', 'v'].reduce((sum, code) => sum + (counts[code] ?? 0), 0);
		const safe = total || 1;
		return [
			`<a href="/browsers/${slugOf(id)}/">${escapeHtml(BROWSERS[id].name)}</a>`,
			...['y', 'p', 'f', 'v', 'r', 'n', 'u', '-'].map((code) => String(counts[code] ?? 0)),
			`<b>${((supportive / safe) * 100).toFixed(1)}%</b>`,
		];
	});
	return tableHtml(
		['Browser', ...['y', 'p', 'f', 'v', 'r', 'n', 'u', '-'].map((code) => `${(STATES[code] ?? {}).badge ?? code} ${(STATES[code] ?? {}).label ?? code}`), 'Any support'],
		rows,
	);
}

// =========================================================================== pairs
function pairPage(ctx, a, b, entries) {
	const A = BROWSERS[a];
	const B = BROWSERS[b];
	const analysis = pairAnalysis(a, b, entries);
	const {buckets} = analysis;
	const shown = (list, limit) =>
		list.length
			? matrixFor(list.slice(0, limit), [
					{label: 'Since', cell: (entry) => `${escapeHtml(entry.support[a].version ?? '—')} / ${escapeHtml(entry.support[b].version ?? '—')}`},
				])
			: '<p class="muted">None.</p>';
	const total = entries.length || 1;
	const pct = (value) => `${((value / total) * 100).toFixed(1)}%`;

	const namespaces = [...new Set(entries.map((entry) => entry.ns))].sort();
	const nsRows = namespaces.map((ns) => {
		const subset = entries.filter((entry) => entry.ns === ns);
		const counts = {both: 0, 'only-a': 0, 'only-b': 0, neither: 0, unknown: 0};
		for (const entry of subset) {
			const bucket = pairBucket(entry, a, b);
			counts[bucket === 'gap-a' || bucket === 'gap-b' ? 'unknown' : bucket]++;
		}
		return [
			`<a href="/features/${slugOf(ns)}/">${escapeHtml(namespaceLabel(ns))}</a>`,
			String(subset.length),
			String(counts.both),
			String(counts['only-a']),
			String(counts['only-b']),
			String(counts.neither),
			String(counts.unknown),
			pct(counts['only-a']),
			pct(counts['only-b']),
		];
	});

	const parts = [
		`<p class="lede">Head-to-head for all ${total.toLocaleString('en-US')} entries of the data: ${escapeHtml(A.name)} versus ${escapeHtml(B.name)}. “Gap” means one browser has no statement at all while the other does, which is a documentation difference rather than a shipping one.</p>`,
		definitionHtml([
			['Both support', `${buckets.both.length} <span class="muted">(${pct(buckets.both.length)})</span>`],
			[`Only ${escapeHtml(A.name)}`, `${buckets['only-a'].length} <span class="muted">(${pct(buckets['only-a'].length)})</span>`],
			[`Only ${escapeHtml(B.name)}`, `${buckets['only-b'].length} <span class="muted">(${pct(buckets['only-b'].length)})</span>`],
			['Neither supports', `${buckets.neither.length} <span class="muted">(${pct(buckets.neither.length)})</span>`],
			[`No statement for ${escapeHtml(A.name)}`, String(buckets['gap-a'].length)],
			[`No statement for ${escapeHtml(B.name)}`, String(buckets['gap-b'].length)],
			['Neither documented', String(buckets.unknown.length)],
			[`${escapeHtml(A.name)} shipped first`, `${analysis.firstA} entries`],
			[`${escapeHtml(B.name)} shipped first`, `${analysis.firstB} entries`],
			['Median lag when both support', `${analysis.median.toFixed(1)} months`],
			['Mean lag', `${analysis.avg.toFixed(1)} months`],
			['Flagged in one but not the other', `${analysis.flagA} / ${analysis.flagB}`],
			['Removed in one, supported in the other', `${analysis.removedA} / ${analysis.removedB}`],
			['Partial in one, full in the other', String(analysis.partialOnly)],
		]),
		'<h2 id="by-namespace">Per namespace</h2>',
		tableHtml(
			['Namespace', 'Entries', 'Both', `Only ${A.name}`, `Only ${B.name}`, 'Neither', 'Undocumented', `${A.name} exclusive`, `${B.name} exclusive`],
			nsRows,
		),
		`<h2 id="only-a">Only ${escapeHtml(A.name)} supports (${buckets['only-a'].length})</h2>`,
		shown(buckets['only-a'], PAIR_EXAMPLES),
		`<h2 id="only-b">Only ${escapeHtml(B.name)} supports (${buckets['only-b'].length})</h2>`,
		shown(buckets['only-b'], PAIR_EXAMPLES),
		'<h2 id="lag">Longest shipping lags</h2>',
		analysis.lags.length
			? tableHtml(
					['Entry', 'Lag (months)', 'Shipped first', 'Later release'],
					analysis.lags.slice(0, PAIR_EXAMPLES).map((item) => [
						`<a href="${item.entry.__url}"><code>${escapeHtml(item.entry.key)}</code></a>`,
						item.months.toFixed(1),
						escapeHtml(BROWSERS[item.first].name),
						escapeHtml(item.delta),
					]),
				)
			: '<p class="muted">No dated pair of support statements to compare.</p>',
		'<h2 id="gaps">Documentation gaps</h2>',
		`<p class="muted">${buckets['gap-a'].length + buckets['gap-b'].length} entries are documented for one browser and not the other. ${
			buckets['gap-a'].length ? `Missing for ${escapeHtml(A.name)}: ` : ''
		}${
			buckets['gap-a'].length
				? buckets['gap-a'].slice(0, 60).map((entry) => `<a href="${entry.__url}">${escapeHtml(entry.name)}</a>`).join(' · ')
				: ''
		}${buckets['gap-a'].length > 60 ? ' …' : ''}</p>`,
		`<p class="muted">${
			buckets['gap-b'].length ? `Missing for ${escapeHtml(B.name)}: ` : ''
		}${buckets['gap-b'].length
			? buckets['gap-b'].slice(0, 60).map((entry) => `<a href="${entry.__url}">${escapeHtml(entry.name)}</a>`).join(' · ')
			: ''
		}${buckets['gap-b'].length > 60 ? ' …' : ''}</p>`,
		'<h2 id="other-pairs">Other pairs</h2>',
		`<p>${BROWSER_IDS.filter((id) => id !== a && id !== b)
			.slice(0, 16)
			.map((id) => `<a href="/compare/${pairSlug(a === id ? a : a, id)}/">${escapeHtml(BROWSERS[id].name)}</a>`)
			.join(' · ')}</p>`,
		`<p class="muted">Every pair of the ${BROWSER_IDS.length} tracked browsers has a page like this one: <a href="/compare/">comparison hub</a>.</p>`,
	];

	return page({
		title: `${A.name} vs ${B.name}`,
		description: `${A.name} supports ${buckets.both.length + buckets['only-a'].length} of ${total} browser-compat-data entries, ${B.name} ${buckets.both.length + buckets['only-b'].length}: ${buckets['only-a'].length} only in ${A.name}, ${buckets['only-b'].length} only in ${B.name}.`,
		section: 'compare',
		breadcrumb: breadcrumbHtml([
			['Compare', '/compare/'],
			[`${A.name} vs ${B.name}`, null],
		]),
		base: ctx.baseUrl,
		content: parts.filter(Boolean).join('\n'),
	});
}

/** Bucket name for one entry in a browser pair, using the shared comparison rule. */
function pairBucket(entry, a, b) {
	return pairDiff(entry, a, b);
}

function shortUrl(url) {
	return String(url).replace(/^https?:\/\//, '').replace(/\/$/, '');
}
