import { expect, it } from "vitest";

import { adminTemplate, toSimplified } from "./adminChrome";
import parity from "./adminChromeParity.fixture.json";

it("matches Python tw2sp for every extracted admin literal", () => {
  const mismatches = Object.entries(parity).flatMap(([input, expected]) => {
    const actual = toSimplified(input);
    return actual === expected ? [] : [{ input, expected, actual }];
  });
  expect(mismatches).toEqual([]);
});

it("preserves owner, model and repository values inside translated chrome", () => {
  const owner = "擁有者體驗";
  const model = "模型資料庫";
  const repository = "團隊/開源專案";
  expect(
    adminTemplate("zh-CN")`專案 ${repository}，模型 ${model}，擁有者 ${owner}`,
  ).toBe(`项目 ${repository}，模型 ${model}，拥有者 ${owner}`);
});
