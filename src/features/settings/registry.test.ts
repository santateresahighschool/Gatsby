import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { REGISTRY, REGISTRY_VERSION, FEATURE_IDS, featureKey, isFeatureOn } from "./registry.ts";

type AnyEntry = { id: string; kind: string; feature?: string; dependsOn?: string; default?: unknown; control?: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ };
const entries = REGISTRY as readonly AnyEntry[];
const settings = entries.filter((e) => e.kind === "setting");

test("ids are unique", () => {
  const ids = entries.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every default is valid for its control", () => {
  for (const e of settings) {
    const c = e.control;
    const d = e.default;
    const why = `${e.id} default ${JSON.stringify(d)}`;
    if (c.type === "toggle") assert.equal(typeof d, "boolean", why);
    else if (c.type === "number") {
      assert.equal(typeof d, "number", why);
      assert.ok((d as number) >= c.min && (d as number) <= c.max, `${why} outside ${c.min}..${c.max}`);
      const steps = ((d as number) - c.min) / c.step;
      assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${why} not on step ${c.step} from ${c.min}`);
      if (c.int) assert.ok(Number.isInteger(d), `${why} should be an integer`);
    } else if (c.type === "select") {
      assert.ok(c.options.some((o: { value: string }) => o.value === d), `${why} not in options`);
    } else if (c.type === "time") {
      assert.ok(Number.isInteger(d), why);
      assert.ok((d as number) >= c.min && (d as number) <= c.max, `${why} outside ${c.min}..${c.max}`);
    } else if (c.type === "readonly") assert.equal(typeof d, "string", why);
    else assert.fail(`${e.id} has unknown control ${c.type}`);
  }
});

test("feature and dependsOn name real features", () => {
  for (const e of entries) {
    if (e.feature !== undefined) assert.ok((FEATURE_IDS as readonly string[]).includes(e.feature), `${e.id} feature ${e.feature}`);
    if (e.dependsOn !== undefined) assert.ok((FEATURE_IDS as readonly string[]).includes(e.dependsOn), `${e.id} dependsOn ${e.dependsOn}`);
  }
});

test("every feature has its own setting", () => {
  for (const f of FEATURE_IDS) {
    assert.ok(settings.some((e) => e.id === featureKey(f)), `no setting ${featureKey(f)}`);
  }
});

test("registry version is 8 hex characters", () => {
  assert.match(REGISTRY_VERSION, /^[0-9a-f]{8}$/);
});

test("isFeatureOn treats false and off as off", () => {
  assert.equal(isFeatureOn(false), false);
  assert.equal(isFeatureOn("off"), false);
  assert.equal(isFeatureOn("grade"), true);
  assert.equal(isFeatureOn(true), true);
});
