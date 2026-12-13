import test from "node:test";
import assert from "node:assert/strict";

import { features, isFeatureEnabled } from "../../features.config.js";
import { isCyberSandboxEnabled } from "../../src/modules/cyber-sandbox/flag.js";

/**
 * Флаг — единственная точка, через которую фича попадает на сайт.
 * Тест фиксирует булеву семантику: строка "true" не должна включать блок.
 */
test("флаг CyberSandbox читается из корневого конфига и работает как булев", () => {
  const original = features.cyberSandbox.enabled;

  assert.equal(isFeatureEnabled("cyberSandbox"), true);
  assert.equal(isCyberSandboxEnabled(), true);

  features.cyberSandbox.enabled = false;
  assert.equal(isCyberSandboxEnabled(), false);

  features.cyberSandbox.enabled = "true";
  assert.equal(isCyberSandboxEnabled(), false, "строка не должна считаться включённым флагом");

  features.cyberSandbox.enabled = original;
});
