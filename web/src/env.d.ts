/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/* Большие JSON с контентом подключаются через Vite; TypeScript их не разбирает (типы — в types/content.ts). */
declare module "*.json" {
  const value: unknown
  export default value
}
