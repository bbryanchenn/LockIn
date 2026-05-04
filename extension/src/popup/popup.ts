const APP_URL = "http://localhost:5173";

const statusText = document.getElementById("status") as HTMLParagraphElement;
const enableBtn = document.getElementById("enable") as HTMLButtonElement;
const disableBtn = document.getElementById("disable") as HTMLButtonElement;
const openAppBtn = document.getElementById("openApp") as HTMLButtonElement;
const strictMode = document.getElementById("strictMode") as HTMLInputElement;
const notificationsOn = document.getElementById(
  "notificationsOn"
) as HTMLInputElement;
const blockedSites = document.getElementById(
  "blockedSites"
) as HTMLTextAreaElement;
const saveSites = document.getElementById("saveSites") as HTMLButtonElement;

loadState();

enableBtn.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({
    type: "ENABLE_FOCUS"
  });

  await loadState();
});

disableBtn.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({
    type: "DISABLE_FOCUS"
  });

  await loadState();
});

openAppBtn.addEventListener("click", async () => {
  await chrome.tabs.create({
    url: APP_URL
  });
});

strictMode.addEventListener("change", async () => {
  await chrome.runtime.sendMessage({
    type: "SAVE_SETTINGS",
    settings: {
      strictMode: strictMode.checked
    }
  });

  await loadState();
});

notificationsOn.addEventListener("change", async () => {
  await chrome.runtime.sendMessage({
    type: "SAVE_SETTINGS",
    settings: {
      notificationsOn: notificationsOn.checked
    }
  });

  await loadState();
});

saveSites.addEventListener("click", async () => {
  const sites = blockedSites.value
    .split("\n")
    .map((site) => site.trim())
    .filter(Boolean);

  await chrome.runtime.sendMessage({
    type: "SAVE_SETTINGS",
    settings: {
      blockedSites: sites
    }
  });

  await loadState();
});

async function loadState() {
  const state = await chrome.runtime.sendMessage({
    type: "GET_STATE"
  });

  statusText.textContent = state.focusActive
    ? "Focus mode is active."
    : "Focus mode is off.";

  strictMode.checked = Boolean(state.strictMode);
  notificationsOn.checked = Boolean(state.notificationsOn);
  blockedSites.value = (state.blockedSites ?? []).join("\n");
}