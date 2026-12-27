import {useMemo} from 'react';
import useGlobalData from '@docusaurus/useGlobalData';

const FALLBACK = {browsers: [], categories: [], counts: {}, meta: {}};

const GROUP_LABELS = {
  desktop: 'Desktop browsers',
  mobile: 'Mobile browsers',
  server: 'JavaScript runtimes',
};

/** Metadata published by the `bcd-data` plugin (tiny: no feature data). */
export function useBcdMeta() {
  const globalData = useGlobalData();
  // Plugins are keyed by `name` and then by `id` ('default' when none is set).
  const pluginData = globalData['bcd-data'];
  const data = pluginData?.default ?? pluginData ?? FALLBACK;
  return useMemo(() => {
    const browsers = data.browsers || [];
    const categories = data.categories || [];
    return {
      meta: data.meta || {},
      counts: data.counts || {},
      browsers,
      categories,
      browserById: Object.fromEntries(browsers.map((browser) => [browser.id, browser])),
      categoryById: Object.fromEntries(categories.map((category) => [category.id, category])),
      groups: ['desktop', 'mobile', 'server'].map((id) => ({
        id,
        label: GROUP_LABELS[id],
        browsers: browsers.filter((browser) => browser.group === id),
      })),
    };
  }, [data]);
}

export function categoryBrowserIds(meta, category) {
  const found = meta.categories.find((item) => item.id === category);
  return found?.browsers ?? meta.browsers.map((browser) => browser.id);
}
