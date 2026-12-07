import Link from 'next/link';

// Trang 404 trong phần công khai (vd sản phẩm đã ngừng bán)
export default function NotFound() {
  return (
    <div className="site-inner section narrow">
      <h1>404</h1>
      <p className="lead">Không tìm thấy trang. · Page not found.</p>
      <p>
        <Link href="/vi/products">Xem sản phẩm</Link> · <Link href="/en/products">Browse products</Link>
      </p>
    </div>
  );
}
