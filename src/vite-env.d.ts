/// <reference types="vite/client" />

declare module "*.css?inline" {
  const content: string;
  export default content;
}

declare global {
  interface Window {
    // Todas as flags foram migradas para sessionFlags.ts
  }
}

export {};
