import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/insurance-mis-portal/',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
  },
});
