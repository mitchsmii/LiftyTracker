import { expect, it } from "vitest";
import { sha256Hex } from "./token";

it("matches the database hash for Shortcut tokens", async () => {
  expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
