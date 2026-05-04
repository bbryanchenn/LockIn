import { APP_URL } from "../shared/constants";

const SHAME_WORDS = [
  "LOSER",
  "PROCRASTINATOR",
  "WEAK",
  "PATHETIC",
  "GO BACK",
  "FOCUS",
  "LOCK IN",
  "STOP",
  "DISCIPLINE",
  "NUH UH",
  "GRIND",
  "EMBARRASSING",
  "CRINGE",
  "DOOMSCROLLER",
  "SLACKER",
  "TAKE THE L",
  "BROKE",
  "NEVER MAKE IT",
  "SOFT",
  "NO",
  "DELETE THIS TAB",
  "WORK",
  "STAY DOWN",
  "MID",
  "TOUCH GRASS",
  "WHY ARE YOU HERE",
  "BRO",
  "STOP DOOMSCROLLING",
  "GET OFF",
  "ZERO DISCIPLINE"
];

function buildShameLayer() {
  const layer = document.getElementById("shame-layer");
  if (!layer) return;

  const count = 50;
  for (let i = 0; i < count; i++) {
    const word = SHAME_WORDS[Math.floor(Math.random() * SHAME_WORDS.length)];
    const span = document.createElement("span");
    span.textContent = word;
    span.style.left = Math.random() * 100 + "vw";
    span.style.top = Math.random() * 100 + "vh";
    span.style.fontSize = (1 + Math.random() * 4).toFixed(2) + "rem";
    span.style.setProperty(
      "--rot",
      (Math.random() * 60 - 30).toFixed(1) + "deg"
    );
    span.style.setProperty(
      "--dx",
      (Math.random() * 80 - 40).toFixed(0) + "px"
    );
    span.style.setProperty(
      "--dy",
      (Math.random() * 80 - 40).toFixed(0) + "px"
    );
    span.style.animationDuration =
      (10 + Math.random() * 18).toFixed(1) + "s";
    span.style.animationDelay = (-Math.random() * 20).toFixed(1) + "s";
    span.style.setProperty(
      "--peak",
      (0.08 + Math.random() * 0.18).toFixed(2)
    );
    layer.appendChild(span);
  }
}

buildShameLayer();

document.getElementById("back")?.addEventListener("click", () => {
  window.location.replace(APP_URL);
});
