import { defineConfig, loadEnv } from 'vite';
import { apiPlugin } from './server/api.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ''); // .env 를 서버에서만 읽음
  return { plugins: [apiPlugin(env)] };
});
