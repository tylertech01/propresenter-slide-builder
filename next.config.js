/** @type {import('next').NextConfig} */
const nextConfig = {
  // Prevent webpack from bundling protobufjs — it's CommonJS and reads .proto
  // files from disk at runtime; bundling breaks both behaviors.
  experimental: {
    serverComponentsExternalPackages: ['protobufjs'],
  },
};

module.exports = nextConfig;
