import { Phudu, Roboto_Condensed } from 'next/font/google';

// Font tự lưu trữ qua next/font (tải về lúc build, không gọi Google khi người dùng mở trang).
// Phudu (tiêu đề) chỉ có chữ in hoa; nội dung dùng Roboto Condensed.
const roboto = Roboto_Condensed({ subsets: ['latin', 'vietnamese'], variable: '--font-roboto-condensed' });
const phudu = Phudu({ subsets: ['latin', 'vietnamese'], weight: ['500', '600'], variable: '--font-phudu' });

export const fontClasses = `${roboto.variable} ${phudu.variable}`;
