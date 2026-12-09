// Значок: цвет иконки (OffscreenCanvas), бейдж и title для каждой вкладки.

const COLORS = { gray: '#8a8a8a', red: '#d93025', yellow: '#f2b01e', green: '#1e9e4a' };
const iconCache = {};

function iconFor(color) {
  if (iconCache[color]) return iconCache[color];
  const out = {};
  for (const size of [16, 32]) {
    const c = new OffscreenCanvas(size, size);
    const g = c.getContext('2d');
    g.fillStyle = COLORS[color];
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    g.fill();
    out[size] = g.getImageData(0, 0, size, size);
  }
  iconCache[color] = out;
  return out;
}

/** compute(tab) → {color, badge, title}; apply — применяет к одной вкладке. */
export function createIndicator(compute) {
  async function applyToTab(tab) {
    if (!tab || tab.id === undefined || tab.id < 0) return null;
    const ind = await compute(tab);
    try {
      await chrome.action.setIcon({ tabId: tab.id, imageData: iconFor(ind.color) });
      await chrome.action.setBadgeText({ tabId: tab.id, text: ind.badge });
      if (ind.badge) await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: COLORS[ind.color] });
      await chrome.action.setTitle({ tabId: tab.id, title: ind.title });
    } catch {
      // вкладка закрыта во время обновления
    }
    return ind;
  }

  async function updateAll() {
    const tabs = await chrome.tabs.query({});
    await Promise.all(tabs.map(applyToTab));
  }

  async function updateTab(tabId) {
    try {
      await applyToTab(await chrome.tabs.get(tabId));
    } catch {
      // вкладки уже нет
    }
  }

  return { updateAll, updateTab };
}
