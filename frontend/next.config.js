/** @type {import('next').NextConfig} */
const API_ORIGIN = process.env.API_ORIGIN ?? 'http://127.0.0.1:5000'

const nextConfig = {
  reactStrictMode: true,
  // میزبان پیش‌نمایش ابری برای درخواست‌های حالت توسعه
  allowedDevOrigins: [
    'zjj9iwk3p0-3000.agent37.app',
    'pv-ead2114cfcd4-a37l-d546f113-02d4-40df-be02-11e3e05d7c45.freebuff.site',
  ],
  // واسطهٔ هم‌منشأ برای API تا پیش‌نمایش بدون CORS کار کند
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${API_ORIGIN}/api/:path*`,
      },
    ]
  },
}

module.exports = nextConfig
