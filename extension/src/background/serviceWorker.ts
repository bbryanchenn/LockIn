import { APP_URL, DEFAULT_STATE, LockInState } from "../shared/constants";

const STATE_KEYS = Object.keys(DEFAULT_STATE) as (keyof LockInState)[];

chrome.runtime.onInstalled.addListener(async () => {
  const saved = await chrome.storage.local.get(STATE_KEYS);

  await chrome.storage.local.set({
    ...DEFAULT_STATE,
    ...saved
  });

  chrome.alarms.create("lockin-check", {
    periodInMinutes: 0.25
  });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "lockin-check") return;
  await enforceLock();
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo.url) return;
  await checkTab(tabId, changeInfo.url);
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab?.url) return;

  await checkTab(tabId, tab.url);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true;
});

async function handleMessage(message: any) {
  if (message.type === "ENABLE_FOCUS") {
    await chrome.storage.local.set({
      focusActive: true,
      activeTaskId: message.taskId ?? null
    });

    await notify("LockIn enabled", "Focus mode is active.");
    await enforceLock();

    return { ok: true };
  }

  if (message.type === "DISABLE_FOCUS") {
    await chrome.storage.local.set({
      focusActive: false,
      activeTaskId: null
    });

    await notify("LockIn disabled", "Focus mode is off.");
    return { ok: true };
  }

  if (message.type === "GET_STATE") {
    return chrome.storage.local.get(null);
  }

  if (message.type === "SAVE_SETTINGS") {
    await chrome.storage.local.set(message.settings);
    await enforceLock();

    return { ok: true };
  }

  return { ok: false };
}

async function enforceLock() {
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  for (const tab of tabs) {
    if (!tab.id || !tab.url) continue;
    await checkTab(tab.id, tab.url);
  }
}

async function checkTab(tabId: number, url: string) {
  const state = await chrome.storage.local.get(STATE_KEYS);

  if (!state.focusActive) return;
  if (!isNormalPage(url)) return;
  if (isLockInApp(url)) return;
  if (isNuhUhPage(url)) return;

  const blockedSites = Array.isArray(state.blockedSites) ? state.blockedSites : [];
  const blocked = state.strictMode || isBlockedSite(url, blockedSites);

  if (!blocked) return;

  await chrome.tabs.update(tabId, {
    url: chrome.runtime.getURL("src/blocked/nuhuh.html")
  });
}

function isLockInApp(url: string) {
  return url.startsWith(APP_URL);
}

function isNuhUhPage(url: string) {
  return url.startsWith(chrome.runtime.getURL("src/blocked/nuhuh.html"));
}

function isNormalPage(url: string) {
  return url.startsWith("http://") || url.startsWith("https://");
}

function isBlockedSite(url: string, blockedSites: string[]) {
  try {
    const hostname = new URL(url).hostname.replace("www.", "");

    return blockedSites.some((site) => {
      const cleanSite = site.replace("www.", "").trim();
      return cleanSite && hostname.includes(cleanSite);
    });
  } catch {
    return false;
  }
}

async function notify(title: string, message: string) {
  const { notificationsOn } = await chrome.storage.local.get("notificationsOn");

  if (!notificationsOn) return;

  chrome.notifications.create({
    type: "basic",
    title,
    message,
    iconUrl: "icon128.png"
  });
}