/// <reference types="vite/client" />

declare module "*.css";
declare module "*.json";

declare global {
  interface Window {
    __revealGuard?: number | null;
    __appBooted?: boolean;
  }
}

export {};
