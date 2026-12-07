import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// El alias de tsconfig.json, para poder probar componentes que importan con '@/'.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
