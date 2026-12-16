import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function normalizeBasePath(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === './' || trimmed === '.') return './';
  if (trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export default defineConfig(() => {
  const basePath = process.env.VITE_BASE_PATH ? normalizeBasePath(process.env.VITE_BASE_PATH) : './';
  const pathSegmentsToKeep = basePath === './' ? 0 : basePath.split('/').filter(Boolean).length;
  const robotsBase = basePath === './' ? '/' : basePath;

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'github-pages-spa-files',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          // Prevent GitHub Pages Jekyll from ignoring _ files or asset folders
          fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

          // Standard SPA 404 redirect supporting project subpaths, user sites, and custom domains
          const html404 = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>YugalHire — Redirecting...</title>
    <script>
      (function () {
        var buildSegments = ${pathSegmentsToKeep};
        var l = window.location;
        var knownRoutes = {
          'latest-jobs': 1, 'categories': 1, 'internships': 1, 'freshers-jobs': 1,
          'apprenticeships': 1, 'work-from-home': 1, 'government-jobs': 1, 'jobs': 1,
          'saved-jobs': 1, 'companies': 1, 'career-resources': 1, 'about': 1,
          'contact': 1, 'privacy-policy': 1, 'terms': 1, 'disclaimer': 1,
          'editorial-policy': 1, 'admin': 1
        };
        var segments = l.pathname.slice(1).split('/').filter(Boolean);
        var keep = buildSegments;
        if (!l.hostname.endsWith('.github.io')) {
          keep = 0;
        } else if (keep === 0 && segments.length > 0 && !knownRoutes[segments[0]]) {
          keep = 1;
        }
        var prefix = l.pathname.split('/').slice(0, 1 + keep).join('/');
        var rest = l.pathname.slice(1).split('/').slice(keep).join('/').replace(/&/g, '~and~');
        l.replace(
          l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +
          prefix + '/?/' + rest +
          (l.search ? '&' + l.search.slice(1).replace(/&/g, '~and~') : '') +
          l.hash
        );
      })();
    </script>
  </head>
  <body></body>
</html>
`;
          fs.writeFileSync(path.join(distDir, '404.html'), html404);

          const robotsTxt = [
            'User-agent: *',
            `Allow: ${robotsBase}`,
            `Disallow: ${robotsBase}admin`,
            `Disallow: ${robotsBase}admin/`,
            `Disallow: ${robotsBase}api/`,
          ].join('\n');
          fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt);
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
