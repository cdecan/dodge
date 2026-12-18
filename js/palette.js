// Colormind returns five RGB colors. Keep a usable palette if the service is unavailable.
export const DEFAULT_PALETTE = Object.freeze({
  player: "#d83f48",
  movement: "#45bd75",
  background: "#add8e6",
  obstacle: "#263849",
  hazard: "#fff4c9",
});

const ROLES = ["player", "movement", "background", "obstacle", "hazard"];
const ENDPOINT = "https://colormind.io/api/";

function toHex(rgb) {
  if (
    !Array.isArray(rgb) ||
    rgb.length !== 3 ||
    !rgb.every((value) => Number.isInteger(value) && value >= 0 && value <= 255)
  ) {
    throw new Error("Invalid RGB color from Colormind");
  }
  return `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

export async function generatePalette() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      // text/plain avoids an unnecessary CORS preflight on some API deployments.
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ model: "default" }),
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(`Colormind returned HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.result) || data.result.length !== 5) {
      throw new Error("Colormind returned an unexpected palette");
    }
    return Object.fromEntries(
      ROLES.map((role, index) => [role, toHex(data.result[index])]),
    );
  } finally {
    clearTimeout(timeout);
  }
}
