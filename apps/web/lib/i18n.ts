// Chữ hiển thị trên trang công khai, tiếng Việt và tiếng Anh (bản cơ bản cho khách xuất khẩu).
// Cách làm đơn giản: một đối tượng cho mỗi ngôn ngữ, không dùng thư viện i18n.

export const LANGS = ['vi', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

const vi = {
  siteName: 'Nông sản Phù Sa',
  tagline: 'Cám gạo, tấm, gạo bán sỉ từ Đồng bằng sông Cửu Long',
  metaDescription:
    'Cung cấp sỉ cám gạo, cám ép viên, tấm, gạo cho nhà máy thức ăn chăn nuôi, đại lý và trang trại. Chỉ tiêu chất lượng rõ ràng theo từng lô, cân xe tại kho.',
  demoNotice: 'Công ty giả, dữ liệu giả, chỉ dùng để demo phần mềm.',
  nav: { home: 'Trang chủ', products: 'Sản phẩm', quote: 'Yêu cầu báo giá', track: 'Tra cứu đơn' },
  hero: {
    title: 'Nguồn cám gạo ổn định cho nhà máy và trang trại',
    text: 'Hàng xuất theo lô, có chỉ tiêu độ béo, độ ẩm từng lô. Giao bằng xe tải, cân tại kho, tính tiền theo khối lượng cân thực tế.',
    cta: 'Gửi yêu cầu báo giá',
    secondary: 'Xem sản phẩm',
  },
  strengths: [
    { title: 'Theo lô, truy xuất được', text: 'Mỗi bao hàng biết thuộc lô nào, sản xuất ngày nào, đã giao cho ai.' },
    { title: 'Cân xe minh bạch', text: 'Cân cả xe và xe rỗng tại kho; tiền tính theo số cân thực tế.' },
    { title: 'Giá theo nhóm khách', text: 'Nhà máy, đại lý, trang trại có bảng giá riêng; báo giá trong ngày.' },
  ],
  products: {
    title: 'Sản phẩm',
    intro: 'Giá thay đổi theo vụ lúa và khối lượng đặt. Gửi yêu cầu để nhận báo giá theo nhóm khách của bạn.',
    specs: 'Chỉ tiêu cam kết',
    fat: 'Độ béo',
    starch: 'Tinh bột',
    moisture: 'Độ ẩm tối đa',
    unit: 'Đơn vị bán',
    detail: 'Xem chi tiết',
    askPrice: 'Hỏi giá sản phẩm này',
    back: '← Tất cả sản phẩm',
    lotNote: 'Chỉ tiêu thực tế của từng lô được ghi khi nhập kho và có thể khác nhẹ so với mức cam kết.',
  },
  category: {
    RICE_BRAN: 'Cám gạo',
    PELLET_BRAN: 'Cám ép viên',
    BROKEN_RICE: 'Tấm',
    RICE: 'Gạo',
    BY_PRODUCT: 'Phụ phẩm',
  } as Record<string, string>,
  saleUnit: { KG: 'kg', TON: 'tấn', BAG_50KG: 'bao 50 kg' } as Record<string, string>,
  quote: {
    title: 'Yêu cầu báo giá',
    intro: 'Điền thông tin, nhân viên kinh doanh sẽ gọi lại và gửi báo giá trong giờ làm việc.',
    contactName: 'Họ tên',
    companyName: 'Tên công ty / trại (nếu có)',
    phone: 'Số điện thoại',
    email: 'Email',
    product: 'Sản phẩm',
    anyProduct: 'Chưa chọn, cần tư vấn',
    quantity: 'Khối lượng (tấn)',
    address: 'Nơi giao hàng',
    message: 'Lời nhắn',
    submit: 'Gửi yêu cầu',
    sending: 'Đang gửi…',
    thanks: 'Đã nhận yêu cầu của bạn. Nhân viên sẽ liên hệ qua số điện thoại đã để lại.',
    privacy: 'Số điện thoại chỉ dùng để liên hệ báo giá và tra cứu đơn.',
    invalid: '', // bản tiếng Việt hiện đúng thông báo chi tiết từ API
    tooMany: 'Bạn đã gửi nhiều yêu cầu liên tiếp. Vui lòng đợi ít phút rồi gửi lại, hoặc gọi điện cho chúng tôi.',
  },
  track: {
    title: 'Tra cứu đơn hàng',
    intro: 'Nhập mã đơn (in trên phiếu giao, dạng DH-2612-0311) và số điện thoại đặt hàng.',
    code: 'Mã đơn',
    phone: 'Số điện thoại',
    submit: 'Tra cứu',
    orderedAt: 'Ngày đặt',
    status: 'Trạng thái',
    product: 'Sản phẩm',
    ordered: 'Đặt',
    delivered: 'Đã giao',
    deliveries: 'Các chuyến giao',
    total: 'Tổng tiền',
    paid: 'Đã thanh toán',
    outstanding: 'Còn lại',
    dueDate: 'Hạn thanh toán',
    none: 'Chưa có chuyến giao.',
    notFound: 'Không tìm thấy đơn với mã và số điện thoại này.',
    invalid: 'Mã đơn có dạng DH-2612-0311; số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.',
    tooMany: 'Bạn tra cứu quá nhiều lần. Vui lòng đợi một phút rồi thử lại.',
  },
  orderStatus: {
    PENDING: 'Đã nhận đơn, chờ xác nhận',
    CONFIRMED: 'Đã xác nhận, đang chuẩn bị hàng',
    DELIVERING: 'Đang giao hàng',
    COMPLETED: 'Đã giao xong',
    CANCELLED: 'Đã huỷ',
  } as Record<string, string>,
  footer: {
    address: 'Kho: KCN giả lập, Cần Thơ (địa chỉ minh hoạ)',
    hours: 'Giờ làm việc: 7:00–17:00, thứ Hai đến thứ Bảy',
    staff: 'Nhân viên đăng nhập',
  },
};

type Dict = typeof vi;

const en: Dict = {
  siteName: 'Phu Sa Agri',
  tagline: 'Wholesale rice bran, broken rice and rice from the Mekong Delta',
  metaDescription:
    'Wholesale supplier of rice bran, bran pellets, broken rice and rice for feed mills, distributors and farms. Lot-based quality specs, truck weighing at our warehouse.',
  demoNotice: 'Fictional company with fake data, for software demo only.',
  nav: { home: 'Home', products: 'Products', quote: 'Request a quote', track: 'Track order' },
  hero: {
    title: 'Reliable rice bran supply for feed mills and farms',
    text: 'Shipped by lot with measured fat and moisture for every lot. Trucks are weighed at our warehouse and invoiced by actual weight.',
    cta: 'Request a quote',
    secondary: 'Browse products',
  },
  strengths: [
    { title: 'Lot traceability', text: 'Every shipment is linked to its lot, production date and customer.' },
    { title: 'Transparent weighing', text: 'Gross and tare truck weights at the warehouse; you pay for net weight.' },
    { title: 'Customer-group pricing', text: 'Separate price lists for mills, distributors and farms; same-day quotes.' },
  ],
  products: {
    title: 'Products',
    intro: 'Prices follow the rice harvest and order volume. Send a request to get a quote for your customer group.',
    specs: 'Guaranteed specs',
    fat: 'Fat',
    starch: 'Starch',
    moisture: 'Max moisture',
    unit: 'Sold by',
    detail: 'Details',
    askPrice: 'Ask for a price',
    back: '← All products',
    lotNote: 'Actual specs are measured for each lot at receiving and may differ slightly from the guaranteed values.',
  },
  category: {
    RICE_BRAN: 'Rice bran',
    PELLET_BRAN: 'Bran pellets',
    BROKEN_RICE: 'Broken rice',
    RICE: 'Rice',
    BY_PRODUCT: 'By-product',
  },
  saleUnit: { KG: 'kg', TON: 'tonne', BAG_50KG: '50 kg bag' },
  quote: {
    title: 'Request a quote',
    intro: 'Leave your details and our sales team will call you back with a quote during business hours.',
    contactName: 'Full name',
    companyName: 'Company / farm (optional)',
    phone: 'Phone number',
    email: 'Email',
    product: 'Product',
    anyProduct: 'Not sure yet, need advice',
    quantity: 'Quantity (tonnes)',
    address: 'Delivery location',
    message: 'Message',
    submit: 'Send request',
    sending: 'Sending…',
    thanks: 'We have received your request and will contact you by phone.',
    privacy: 'Your phone number is only used for quotes and order tracking.',
    invalid: 'Please check your name, phone number (10–11 digits starting with 0) and quantity (at least 0.05 tonnes).',
    tooMany: 'You have sent several requests in a row. Please wait a few minutes and try again, or call us.',
  },
  track: {
    title: 'Track your order',
    intro: 'Enter the order code (printed on the delivery note, e.g. DH-2612-0311) and the phone number used to order.',
    code: 'Order code',
    phone: 'Phone number',
    submit: 'Track',
    orderedAt: 'Ordered',
    status: 'Status',
    product: 'Product',
    ordered: 'Ordered',
    delivered: 'Delivered',
    deliveries: 'Deliveries',
    total: 'Total',
    paid: 'Paid',
    outstanding: 'Balance',
    dueDate: 'Payment due',
    none: 'No deliveries yet.',
    notFound: 'No order matches this code and phone number.',
    invalid: 'Order codes look like DH-2612-0311; phone numbers have 10–11 digits starting with 0.',
    tooMany: 'Too many lookups. Please wait a minute and try again.',
  },
  orderStatus: {
    PENDING: 'Received, awaiting confirmation',
    CONFIRMED: 'Confirmed, preparing goods',
    DELIVERING: 'Out for delivery',
    COMPLETED: 'Delivered',
    CANCELLED: 'Cancelled',
  },
  footer: {
    address: 'Warehouse: sample industrial park, Can Tho (illustrative address)',
    hours: 'Business hours: 7:00–17:00, Monday to Saturday',
    staff: 'Staff login',
  },
};

const DICTS: Record<Lang, Dict> = { vi, en };

export const t = (lang: Lang): Dict => DICTS[lang];

/** Tên sản phẩm theo ngôn ngữ (bản tiếng Anh lấy nameEn nếu có) */
export const productName = (p: { name: string; nameEn: string | null }, lang: Lang) =>
  lang === 'en' && p.nameEn ? p.nameEn : p.name;

/** Số theo kiểu từng ngôn ngữ: 1.234,5 (vi) / 1,234.5 (en) */
export const numberFmt = (lang: Lang, v: number | string, digits = 2) =>
  new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: digits }).format(Number(v));
