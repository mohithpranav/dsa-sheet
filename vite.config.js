import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// `api/` holds Vercel serverless functions. Run `vercel dev` to serve both the
// site and the API locally; plain `npm run dev` serves the UI only.
export default defineConfig({plugins:[react()],build:{chunkSizeWarningLimit:1500}});
