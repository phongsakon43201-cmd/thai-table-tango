import { describe, expect, it } from "vitest";

import {
  normalizeNickname,
  normalizeRestaurantZone,
  parsePositiveInteger,
} from "@/lib/restaurant-table-api";

describe("public restaurant table API input", () => {
  it("accepts zones without regard to letter case", () => {
    expect(normalizeRestaurantZone("INDOOR")).toBe("indoor");
    expect(normalizeRestaurantZone("ViP")).toBe("vip");
    expect(normalizeRestaurantZone("restaurant")).toBeNull();
  });

  it("accepts table numbers and guest counts as numbers or numeric strings", () => {
    expect(parsePositiveInteger(1)).toBe(1);
    expect(parsePositiveInteger("1")).toBe(1);
    expect(parsePositiveInteger(4)).toBe(4);
    expect(parsePositiveInteger("4")).toBe(4);
  });

  it("rejects invalid table numbers and guest counts", () => {
    expect(parsePositiveInteger(0)).toBeNull();
    expect(parsePositiveInteger("1.5")).toBeNull();
  });

  it("trims a nickname and limits it to 40 characters", () => {
    expect(normalizeNickname("  มะลิ  ")).toBe("มะลิ");
    expect(normalizeNickname(" ")).toBeNull();
    expect(normalizeNickname("a".repeat(41))).toBeNull();
  });
});