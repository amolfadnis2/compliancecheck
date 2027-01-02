import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // The newsletter draft route reads blog MDX at request time (getAllPosts);
    // make sure the files ship with the serverless function.
    outputFileTracingIncludes: {
      '/api/newsletter/draft': ['./content/blog/**/*'],
    },
  },
  webpack: (config) => {
    config.resolve.alias['@'] = path.resolve(__dirname, 'src');
    return config;
  },
  // PostHog reverse proxy: the browser sends analytics to our own domain
  // (/ingest) so ad-blockers that block *.posthog.com don't drop events.
  // In production the proxy is the [[redirects]] in netlify.toml (these
  // rewrites broke event batches on Netlify); these serve `npm run dev`.
  // PostHog's API uses trailing slashes (/e/, /decide/), so Next must not
  // redirect them away.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: '/ingest/static/:path*',
        destination: 'https://us-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/ingest/:path*',
        destination: 'https://us.i.posthog.com/:path*',
      },
    ]
  },
  async redirects() {
    return [
      // skipTrailingSlashRedirect (above) turns off Next's built-in
      // "/page/ -> /page" redirect site-wide; restore it for everything except
      // the PostHog proxy so pages don't get duplicate trailing-slash URLs.
      {
        source: '/:path((?!ingest/).+)/',
        destination: '/:path',
        permanent: true,
      },
      // Redirect orphan/duplicate landing page to canonical SEO landing page
      {
        source: '/assessment/Landing',
        destination: '/assessments/landing/statutory-health-check',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      // Security headers for admin routes
      {
        source: '/admin/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      // Admin API routes
      {
        source: '/api/admin/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]
  },
};

export default nextConfig;
