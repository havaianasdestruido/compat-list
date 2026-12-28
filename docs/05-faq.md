---
slug: "/faq"
title: "FAQ"
description: "Common questions about reading the tables and trusting the numbers."
sidebar_position: 5
---

# FAQ

**Why does a browser show `∅` instead of `❌`?**
Because the entry simply has no statement for that browser. `❌` means MDN recorded
`version_added: false`. Server runtimes (`nodejs`, `deno`, `bun`) have no statement for most CSS, for
example.

**Why do some browsers have a version and others only a glyph?**
Wide matrices (groups, statistics, timelines, collections) show one glyph per browser to stay
readable; versions appear in the columns for Chrome, Edge, Firefox, Safari, IE, Node.js, Deno and Bun.
Entry pages always show versions.

**Is the Baseline data official?**
No. It is derived from `version_added` and release dates — see
[Methodology](/guides/methodology/#5-baseline-derived--not-official).

**What is a "collection"?**
Entries tagged `web-features:<name>` in the data. MDN uses those tags to group entries into the
features shown on its compatibility dashboard; each has a page here.

**Why does `chrome_android` sometimes support something earlier than `chrome`?**
Different release calendars and vendor decisions. The data records what MDN verified per browser, and
this site does not silently copy values between a browser and its upstream.

**Can I link directly to a feature?**
Yes: `/features/<namespace>/<path…>/` mirrors the data path, e.g.
[css.properties.grid](/features/css/properties/grid/).

**How current is this?**
The footer of every page states the exact dataset version and its timestamp. GitHub Actions rebuilds
the site on every push, so a merged data bump appears with the next release of the npm package.

**Does the site track my usage?**
No analytics are configured. The only outbound requests are to GitHub for the source links.
