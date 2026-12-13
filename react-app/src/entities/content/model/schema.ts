/**
 * Реэкспорт схемы CMS для TypeScript-кода.
 *
 * Схема — обычный ESM-модуль с default-экспортом; обёртка нужна, чтобы у
 * сайта, админки, сервера и статической сборки была одна точка импорта.
 */
import schema from "@/entities/content/model/cms-schema.js";

export default schema;

export const CONTENT_VERSION = schema.CONTENT_VERSION;
export const PAGES = schema.PAGES;
export const RESERVED_SLUGS = schema.RESERVED_SLUGS;
export const ICONS = schema.ICONS;
export const TEMPLATES = schema.TEMPLATES;
export const TEMPLATE_IDS = schema.TEMPLATE_IDS;
export const COLLECTION_TEMPLATE_IDS = schema.COLLECTION_TEMPLATE_IDS;
export const CUSTOM_TYPES = schema.CUSTOM_TYPES;
export const BLOCK_TYPES = schema.BLOCK_TYPES;
export const BLOCK_TYPE_IDS = schema.BLOCK_TYPE_IDS;
export const THEMES = schema.THEMES;
export const FEATURES = schema.FEATURES;
export const MODULES = schema.MODULES;
export const MODULE_IDS = schema.MODULE_IDS;
export const SITE_GROUP_IDS = schema.SITE_GROUP_IDS;

export const normalizeContent = schema.normalizeContent;
export const createItem = schema.createItem;
export const createCustomItem = schema.createCustomItem;
export const createBlock = schema.createBlock;
export const createCollection = schema.createCollection;
export const createPage = schema.createPage;
export const createCustomSection = schema.createCustomSection;
export const itemTitle = schema.itemTitle;
export const blockTitle = schema.blockTitle;
export const templateLabel = schema.templateLabel;
export const validateItem = schema.validateItem;
export const validateContent = schema.validateContent;
export const isSafeUrl = schema.isSafeUrl;
export const isImageUrl = schema.isImageUrl;
export const isIsoDate = schema.isIsoDate;
export const isValidSlug = schema.isValidSlug;
export const isReservedSlug = schema.isReservedSlug;
export const slugify = schema.slugify;
export const uid = schema.uid;
export const clone = schema.clone;
