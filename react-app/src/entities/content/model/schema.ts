/**
 * ESM-реэкспорт схемы CMS. Схема — обычный ESM-модуль с default-экспортом;
 * обёртка нужна, чтобы у админки и сайта была одна точка импорта.
 */
import schema from "@/entities/content/model/cms-schema.js";

export default schema;
export const TEMPLATES = schema.TEMPLATES;
export const CUSTOM_TYPES = schema.CUSTOM_TYPES;
export const PAGES = schema.PAGES;
export const ICONS = schema.ICONS;
export const THEMES = schema.THEMES;
export const createItem = schema.createItem;
export const createCustomSection = schema.createCustomSection;
export const createCustomItem = schema.createCustomItem;
export const itemTitle = schema.itemTitle;
export const validateItem = schema.validateItem;
export const validateContent = schema.validateContent;
export const uid = schema.uid;
