/** @type {import('next').NextConfig} */
const security = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];
module.exports = {
  poweredByHeader: false,
  experimental: {
    outputFileTracingIncludes: { '/setup': ['./db/migrations/**/*'] },
    serverComponentsExternalPackages: ['pg', 'bcryptjs'],
  },
  async rewrites() {
    return { beforeFiles: [{ source: '/', destination: '/site.html' }] };
  },
  async headers() {
    return [
      { source: '/:path*', headers: security },
      { source: '/(app|admin)/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }, { key: 'X-Robots-Tag', value: 'noindex' }] },
    ];
  },
};
