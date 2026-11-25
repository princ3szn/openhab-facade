const security = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];
export default {
  poweredByHeader: false,
  compress: false, // compression buffers server-sent events
  // The welcome page is a standalone file in /public, served at the front door.
  async rewrites() { return [{ source: '/', destination: '/welcome.html' }]; },
  async headers() { return [{ source: '/(.*)', headers: security }]; },
};
