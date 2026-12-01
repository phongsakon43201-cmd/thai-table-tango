export const RESTAURANT_ZONES = ["indoor", "outdoor", "vip"] as const;

export type RestaurantZone = (typeof RESTAURANT_ZONES)[number];

export function normalizeRestaurantZone(value: unknown): RestaurantZone | null {
  if (typeof value !== "string") return null;

  const normalized = value.trim().toLowerCase();
  return RESTAURANT_ZONES.find((zone) => zone === normalized) ?? null;
}

export function parsePositiveInteger(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }

  if (typeof value !== "string") return null;

  const normalized = value.trim();
  if (!/^\d+$/.test(normalized)) return null;

  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function normalizeNickname(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const nickname = value.trim();
  return nickname.length > 0 && nickname.length <= 40 ? nickname : null;
}