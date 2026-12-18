import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("keeps mysql2 optional in the published package and the lockfile", () => {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  const { packages } = JSON.parse(readFileSync("package-lock.json", "utf8"));

  expect(manifest.optionalDependencies.mysql2).toBeTypeOf("string");
  expect(packages[""].optionalDependencies.mysql2).toBe(manifest.optionalDependencies.mysql2);
  expect(manifest.dependencies).not.toHaveProperty("mysql2");
  expect(packages[""].dependencies).not.toHaveProperty("mysql2");
  expect(packages["node_modules/mysql2"].optional).toBe(true);
});
