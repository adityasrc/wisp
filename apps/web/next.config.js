/* global process */
/** @type {import('next').NextConfig} */
const nextConfig = {
    async rewrites() {
        const apiTarget = process.env.API_PROXY_TARGET;
        if (!apiTarget) return [];
        return [{ source: "/api/:path*", destination: `${apiTarget}/api/:path*` }];
    },
};

export default nextConfig;
