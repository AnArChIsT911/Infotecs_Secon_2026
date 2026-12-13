/**
 * Проверка флага фичи. Единственное место, где CyberSandbox смотрит в
 * корневой features.config.js — остальной код модуля о флагах не знает.
 */
import { features } from "../../../features.config.js";

export function isCyberSandboxEnabled() {
  return features?.cyberSandbox?.enabled === true;
}
