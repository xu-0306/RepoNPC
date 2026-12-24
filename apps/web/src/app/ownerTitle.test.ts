import { afterEach, expect, it, vi } from "vitest";
import { useOwnerTitle } from "./ownerTitle";

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => void) => effect(),
}));

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["xu-0306", "xu-0306"],
  [undefined, "RepoNPC"],
  ["", "RepoNPC"],
])("tab title for owner %j is %j", (owner, expected) => {
  vi.stubGlobal("document", { title: "RepoNPC" });
  useOwnerTitle(owner);
  expect(document.title).toBe(expected);
});
