import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://i-gymyouth.org',
  // Old URLs that moved. Firebase also sends a permanent redirect (firebase.json).
  redirects: {
    '/mentors': '/i-gym-committee',
  },
});
