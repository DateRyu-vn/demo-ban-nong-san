import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Trang chủ mặc định tiếng Việt. Dùng 307 (tạm thời) để sau này có thể đổi theo ngôn ngữ trình duyệt.
  async redirects() {
    return [{ source: '/', destination: '/vi', permanent: false }];
  },
};

export default nextConfig;
