export default {
  name: 'tesla-wrap-gallery',
  main: './src/worker.js',
  compatibility_date: '2026-12-06',
  assets: {
    directory: './dist',
    binding: 'ASSETS',
    not_found_handling: 'single-page-application',
    run_worker_first: ['/demo/tesla', '/demo/tesla/*'],
  },
  routes: [
    { pattern: 'www.doooit.me/demo/tesla', zone_name: 'doooit.me' },
    { pattern: 'www.doooit.me/demo/tesla/*', zone_name: 'doooit.me' },
    { pattern: 'doooit.me/demo/tesla', zone_name: 'doooit.me' },
    { pattern: 'doooit.me/demo/tesla/*', zone_name: 'doooit.me' },
  ],
  observability: {
    enabled: true,
    traces: {
      enabled: true,
    },
  },
};
