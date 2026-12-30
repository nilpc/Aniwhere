export default {
  poweredByHeader:false,
  async headers() {
    return [{source:"/:path*",headers:[
      {key:"X-Content-Type-Options",value:"nosniff"},
      {key:"X-Frame-Options",value:"DENY"},
      {key:"Referrer-Policy",value:"same-origin"},
      {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
      {key:"Content-Security-Policy",value:"object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"},
    ]}];
  },
  async rewrites() {
    // Even the standalone demo's catalog URL must honor publication in Compose.
    return {beforeFiles:[{source:"/catalog.json",destination:"/api/catalog"}]};
  },
};
