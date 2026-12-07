// Chạy trước mỗi file kiểm thử tích hợp: trỏ Prisma sang CSDL kiểm thử, KHÔNG BAO GIỜ đụng CSDL demo.
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Thiếu TEST_DATABASE_URL trong .env');
if (url === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL phải khác DATABASE_URL');
process.env.DATABASE_URL = url;
