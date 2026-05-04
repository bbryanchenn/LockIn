window.addEventListener("message", async (event) => {
  if (event.source !== window) return;
  if (event.data?.source !== "lockin-web") return;

  if (event.data.type === "ENABLE_FOCUS") {
    await chrome.runtime.sendMessage({
      type: "ENABLE_FOCUS",
      taskId: event.data.taskId ?? null
    });
  }

  if (event.data.type === "DISABLE_FOCUS") {
    await chrome.runtime.sendMessage({
      type: "DISABLE_FOCUS"
    });
  }
});