export const APP_URL = "http://localhost:5173";

export const DEFAULT_BLOCKED_SITES = [
  "youtube.com",
  "reddit.com",
  "twitter.com",
  "x.com",
  "instagram.com",
  "tiktok.com",
  "netflix.com",
  "twitch.tv",
  "discord.com"
];

export type LockInState = {
  focusActive: boolean;
  strictMode: boolean;
  notificationsOn: boolean;
  activeTaskId: string | null;
  blockedSites: string[];
};

export const DEFAULT_STATE: LockInState = {
  focusActive: false,
  strictMode: false,
  notificationsOn: true,
  activeTaskId: null,
  blockedSites: DEFAULT_BLOCKED_SITES
};