/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    "localhost",
    "localhost:3000",
    "192.168.1.104",
    "192.168.1.104:3000",
    "192.168.1.*",
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
