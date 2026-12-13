import { describe, expect, it } from "vitest";
import { countyFilterPattern } from "@/lib/county-search";

describe("countyFilterPattern", () => {
  it("matches a county name anywhere in the saved location", () => {
    expect(countyFilterPattern(" Nairobi ")).toBe("%Nairobi%");
  });

  it("treats wildcard characters as literal county-name characters", () => {
    expect(countyFilterPattern("100%_\\")).toBe("%100\\%\\_\\\\%");
  });
});
