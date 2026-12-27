// Khai báo từng khối chữ: nằm ở đâu, có những ô nào. Form và phần xem trước đều dựng từ đây.
// Cấu trúc và giới hạn ký tự khớp SiteTextBodies của be_admin.

export type TextField =
  | { kind: 'text'; name: string; label: string; max: number; rows?: number; required?: boolean; placeholder?: string; extra?: string }
  | { kind: 'link'; name: string; label: string; required?: boolean; extra?: string }
  | { kind: 'switch'; name: string; label: string; extra: string }
  | { kind: 'icon'; name: string }
  /** Giữ giá trị đi kèm dòng, không hiện ô nhập. */
  | { kind: 'hidden'; name: string }
  | { kind: 'lines'; name: string; label: string; noun: string; max: number; lineMax: number; rows?: number }
  | {
      kind: 'list'
      name: string
      label: string
      noun: string
      max: number
      fields: TextField[]
      /** Dòng không được xoá, trả lý do. */
      locked?: (item: Record<string, unknown>) => string | null
    }

export interface TextBlockConfig {
  key: string
  label: string
  /** Hiện ở đâu trên website. */
  where: string
  path: string
  /** Website thế nào khi khối này tắt. */
  off?: string
  fields: TextField[]
}

const feature = (noun: string, label: string, max: number): TextField => ({
  kind: 'list',
  name: 'items',
  label,
  noun,
  max,
  fields: [
    { kind: 'icon', name: 'icon' },
    { kind: 'text', name: 'title', label: 'Tiêu đề', max: 60, required: true },
    { kind: 'text', name: 'description', label: 'Mô tả', max: 200 },
  ],
})

const SECTION_LOCK: Record<string, string> = {
  'dat-phong': 'Form đặt phòng dẫn khách tới mục này',
  'huy-phong': 'Form đặt phòng dẫn khách tới mục này',
  'bao-mat': 'Form liên hệ và đăng ký dẫn khách tới mục này',
}

export const BLOCK_GROUPS: { title: string; blocks: TextBlockConfig[] }[] = [
  {
    title: 'Trang chủ',
    blocks: [
      {
        key: 'home-texts',
        label: 'Tiêu đề các phần',
        where: 'Tiêu đề và lời dẫn của từng phần trên trang chủ. Đoạn giới thiệu homestay sửa ở Cài đặt.',
        path: '/',
        fields: [
          { kind: 'text', name: 'welcomeTitle', label: 'Tiêu đề phần chào mừng', max: 80, required: true },
          { kind: 'text', name: 'exploreTitle', label: 'Tiêu đề phần khám phá dịch vụ', max: 80, required: true },
          { kind: 'text', name: 'exploreDescription', label: 'Lời dẫn phần khám phá', max: 300, rows: 2 },
          { kind: 'text', name: 'reviewsTitle', label: 'Tiêu đề phần đánh giá', max: 80, required: true, extra: 'Dùng cả ở trang Giới thiệu.' },
          { kind: 'text', name: 'reviewsDescription', label: 'Lời dẫn phần đánh giá', max: 300, rows: 2 },
          { kind: 'text', name: 'directionsTitle', label: 'Tiêu đề phần tìm đường', max: 80, required: true },
        ],
      },
      {
        key: 'home-highlights',
        label: 'Điểm nổi bật',
        where: 'Danh sách ngay dưới đoạn chào mừng trên trang chủ.',
        path: '/',
        off: 'Trang chủ chỉ còn đoạn giới thiệu.',
        fields: [feature('điểm nổi bật', 'Các điểm nổi bật', 6)],
      },
      {
        key: 'home-tour',
        label: 'Banner tour',
        where: 'Dải ảnh rộng mời xem tour trên trang chủ. Ảnh nền đổi ở tab Ảnh các trang.',
        path: '/',
        off: 'Trang chủ không có dải ảnh này. Chỉ bật khi homestay có nhận đặt tour.',
        fields: [
          { kind: 'text', name: 'eyebrow', label: 'Dòng nhỏ phía trên', max: 40 },
          { kind: 'text', name: 'title', label: 'Tiêu đề', max: 100, required: true },
          { kind: 'text', name: 'description', label: 'Mô tả', max: 200, rows: 2 },
          { kind: 'text', name: 'buttonLabel', label: 'Chữ trên nút', max: 30, required: true },
          { kind: 'link', name: 'href', label: 'Nút dẫn tới', required: true },
        ],
      },
    ],
  },
  {
    title: 'Đặt phòng',
    blocks: [
      {
        key: 'direct-booking',
        label: 'Lợi ích đặt trực tiếp',
        where: 'Trang Ưu đãi, bước chọn phòng, khung đặt phòng ở trang phòng và popup trang chủ dùng chung nội dung này.',
        path: '/uu-dai',
        off: 'Website không hứa lợi ích nào khi đặt trực tiếp, popup cũng không hiện.',
        fields: [
          { kind: 'text', name: 'title', label: 'Tiêu đề', max: 80, placeholder: 'Vì sao nên đặt trực tiếp', extra: 'Bắt buộc khi bật.' },
          { kind: 'text', name: 'description', label: 'Lời dẫn', max: 300, rows: 2 },
          feature('lợi ích', 'Các lợi ích', 8),
          { kind: 'text', name: 'note', label: 'Ghi chú nhỏ', max: 120, placeholder: 'Tuỳ tình trạng phòng trống' },
          { kind: 'text', name: 'badge', label: 'Dòng ngắn cạnh nút đặt phòng', max: 60, extra: 'Hiện ở khung đặt phòng trên trang từng phòng. Để trống thì không hiện.' },
          { kind: 'switch', name: 'popup', label: 'Hiện popup ở trang chủ', extra: 'Mỗi khách thấy một lần trong một phiên truy cập.' },
        ],
      },
      {
        key: 'room-policies',
        label: 'Quy định phòng',
        where: 'Bảng “Chính sách phòng” trên trang từng hạng phòng.',
        path: '/phong',
        off: 'Trang phòng không có bảng quy định.',
        fields: [
          {
            kind: 'list',
            name: 'items',
            label: 'Các quy định',
            noun: 'quy định',
            max: 12,
            fields: [
              { kind: 'text', name: 'term', label: 'Tên quy định', max: 40, required: true },
              { kind: 'text', name: 'detail', label: 'Nội dung', max: 300, rows: 2, required: true },
            ],
          },
        ],
      },
      {
        key: 'policies',
        label: 'Chính sách & điều khoản',
        where: 'Trang Chính sách. Khách bấm đồng ý với nội dung này khi đặt phòng, nên cho người phụ trách pháp lý đọc trước.',
        path: '/chinh-sach',
        fields: [
          {
            kind: 'list',
            name: 'sections',
            label: 'Các mục',
            noun: 'mục',
            max: 12,
            locked: (item) => SECTION_LOCK[String(item.id)] ?? null,
            fields: [
              { kind: 'hidden', name: 'id' },
              { kind: 'text', name: 'title', label: 'Tên mục', max: 80, required: true },
              { kind: 'lines', name: 'items', label: 'Nội dung', noun: 'dòng', max: 20, lineMax: 600, rows: 2 },
            ],
          },
        ],
      },
      {
        key: 'member-perks',
        label: 'Lợi ích thành viên',
        where: 'Cột bên trái trang Đăng nhập và Đăng ký trên máy tính.',
        path: '/dang-nhap',
        off: 'Trang đăng nhập chỉ còn form.',
        fields: [
          { kind: 'text', name: 'title', label: 'Tiêu đề', max: 80, required: true },
          { kind: 'lines', name: 'items', label: 'Các lợi ích', noun: 'dòng', max: 6, lineMax: 120 },
        ],
      },
    ],
  },
  {
    title: 'Giới thiệu',
    blocks: [
      {
        key: 'about-story',
        label: 'Câu chuyện & chủ nhà',
        where: 'Phần đầu trang Giới thiệu, cạnh ảnh ngôi nhà và ảnh chủ nhà.',
        path: '/gioi-thieu',
        off: 'Trang Giới thiệu không có phần câu chuyện, kể cả hai ảnh đi kèm.',
        fields: [
          { kind: 'text', name: 'title', label: 'Tiêu đề', max: 120, required: true },
          { kind: 'lines', name: 'paragraphs', label: 'Các đoạn', noun: 'đoạn', max: 6, lineMax: 800, rows: 4 },
          { kind: 'text', name: 'hostName', label: 'Tên chủ nhà', max: 60, extra: 'Để trống thì không hiện tên và vai trò.' },
          { kind: 'text', name: 'hostRole', label: 'Vai trò', max: 60, placeholder: 'Người sáng lập' },
        ],
      },
      {
        key: 'core-values',
        label: 'Giá trị cốt lõi',
        where: 'Các ô giữa trang Giới thiệu.',
        path: '/gioi-thieu',
        off: 'Trang Giới thiệu bỏ phần này.',
        fields: [{ kind: 'text', name: 'title', label: 'Tiêu đề', max: 80, required: true }, feature('giá trị', 'Các giá trị', 6)],
      },
      {
        key: 'awards',
        label: 'Giải thưởng',
        where: 'Trang Giới thiệu. Chỉ nhập giải và điểm homestay thật sự có, kèm liên kết để khách kiểm tra.',
        path: '/gioi-thieu',
        off: 'Trang Giới thiệu bỏ phần giải thưởng.',
        fields: [
          { kind: 'text', name: 'title', label: 'Tiêu đề', max: 80, extra: 'Bắt buộc khi bật.' },
          {
            kind: 'list',
            name: 'items',
            label: 'Các giải thưởng',
            noun: 'giải thưởng',
            max: 8,
            fields: [
              { kind: 'text', name: 'platform', label: 'Nơi trao', max: 40, required: true, placeholder: 'Booking.com' },
              { kind: 'text', name: 'score', label: 'Điểm hoặc hạng', max: 12, required: true },
              { kind: 'text', name: 'label', label: 'Tên giải và năm', max: 80, required: true },
              { kind: 'link', name: 'href', label: 'Liên kết kiểm chứng' },
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'Liên hệ & dịch vụ',
    blocks: [
      {
        key: 'faq',
        label: 'Câu hỏi thường gặp',
        where: 'Cuối trang Liên hệ.',
        path: '/lien-he#hoi-dap',
        off: 'Trang Liên hệ bỏ phần hỏi đáp.',
        fields: [
          {
            kind: 'list',
            name: 'items',
            label: 'Các câu hỏi',
            noun: 'câu hỏi',
            max: 30,
            fields: [
              { kind: 'text', name: 'question', label: 'Câu hỏi', max: 160, required: true },
              { kind: 'text', name: 'answer', label: 'Câu trả lời', max: 1000, rows: 3, required: true },
            ],
          },
        ],
      },
      {
        key: 'directions',
        label: 'Hướng dẫn đường đi',
        where: 'Dưới bản đồ ở trang Liên hệ.',
        path: '/lien-he',
        off: 'Trang Liên hệ chỉ còn bản đồ.',
        fields: [
          {
            kind: 'list',
            name: 'items',
            label: 'Các hướng đi',
            noun: 'hướng đi',
            max: 8,
            fields: [
              { kind: 'icon', name: 'icon' },
              { kind: 'text', name: 'from', label: 'Đi từ đâu', max: 80, required: true, placeholder: 'Từ sân bay Nội Bài' },
              { kind: 'text', name: 'detail', label: 'Cách đi', max: 300, rows: 2, required: true },
            ],
          },
        ],
      },
      {
        key: 'support',
        label: 'Giờ trực & phản hồi',
        where: 'Trang chủ, trang Liên hệ và lời cảm ơn sau khi khách gửi yêu cầu. Chỉ nhập điều homestay làm được mỗi ngày.',
        path: '/lien-he',
        off: 'Website chỉ ghi giờ nhận, trả phòng và không hẹn thời gian phản hồi.',
        fields: [
          { kind: 'text', name: 'hours', label: 'Giờ có người trực', max: 60, placeholder: '07:00 – 22:00 hằng ngày' },
          { kind: 'text', name: 'responseTime', label: 'Chúng tôi phản hồi…', max: 80, placeholder: 'trong vòng 2 giờ, từ 8:00 đến 21:00', extra: 'Viết tiếp câu “Chúng tôi phản hồi”, không cần dấu chấm cuối.' },
        ],
      },
      {
        key: 'extra-services',
        label: 'Dịch vụ phụ',
        where: 'Phần “Dịch vụ khác” ở trang Ẩm thực & Dịch vụ. Dịch vụ chính sửa ở tab Dịch vụ.',
        path: '/dich-vu',
        off: 'Trang dịch vụ bỏ phần “Dịch vụ khác”.',
        fields: [
          {
            kind: 'list',
            name: 'items',
            label: 'Các dịch vụ',
            noun: 'dịch vụ',
            max: 16,
            fields: [
              { kind: 'icon', name: 'icon' },
              { kind: 'text', name: 'label', label: 'Tên dịch vụ', max: 40, required: true },
            ],
          },
        ],
      },
    ],
  },
  {
    title: 'Dùng ở nhiều trang',
    blocks: [
      {
        key: 'page-intros',
        label: 'Lời dẫn đầu trang',
        where: 'Câu dưới tiêu đề lớn của từng trang, cũng là mô tả khi tìm trên Google. Ô nào trống thì trang đó không có lời dẫn.',
        path: '/phong',
        off: 'Các trang chỉ còn tiêu đề.',
        fields: [
          { kind: 'text', name: 'rooms', label: 'Phòng & Suite', max: 200, rows: 2 },
          { kind: 'text', name: 'offers', label: 'Ưu đãi', max: 200, rows: 2 },
          { kind: 'text', name: 'services', label: 'Ẩm thực & Dịch vụ', max: 200, rows: 2 },
          { kind: 'text', name: 'gallery', label: 'Thư viện ảnh', max: 200, rows: 2 },
          { kind: 'text', name: 'about', label: 'Giới thiệu', max: 200, rows: 2 },
          { kind: 'text', name: 'contact', label: 'Liên hệ', max: 200, rows: 2 },
          { kind: 'text', name: 'contactForm', label: 'Cạnh form liên hệ', max: 300, rows: 2 },
          { kind: 'text', name: 'serviceForm', label: 'Cạnh form yêu cầu dịch vụ', max: 300, rows: 2 },
        ],
      },
      {
        key: 'call-to-action',
        label: 'Dải mời đặt phòng',
        where: 'Dải xanh có nút gọi và nút đặt phòng ở cuối trang Giới thiệu và trang Phòng.',
        path: '/phong',
        off: 'Hai trang không có dải này.',
        fields: [
          { kind: 'text', name: 'aboutTitle', label: 'Tiêu đề ở trang Giới thiệu', max: 80, required: true },
          { kind: 'text', name: 'aboutDescription', label: 'Mô tả ở trang Giới thiệu', max: 200, rows: 2 },
          { kind: 'text', name: 'roomsTitle', label: 'Tiêu đề ở trang Phòng', max: 80, required: true },
          { kind: 'text', name: 'roomsDescription', label: 'Mô tả ở trang Phòng', max: 200, rows: 2 },
        ],
      },
      {
        key: 'footer',
        label: 'Chân trang',
        where: 'Cuối mọi trang. Tên dịch vụ và chính sách ở chân trang tự lấy theo tab Dịch vụ và khối Chính sách.',
        path: '/',
        off: 'Chân trang chỉ còn liên hệ, liên kết và ô đăng ký nhận tin.',
        fields: [
          { kind: 'text', name: 'about', label: 'Giới thiệu ngắn', max: 300, rows: 2 },
          { kind: 'text', name: 'newsletter', label: 'Lời mời đăng ký nhận tin', max: 200, rows: 2 },
          { kind: 'text', name: 'payment', label: 'Cách thanh toán', max: 120 },
        ],
      },
    ],
  },
]

export const BLOCKS = BLOCK_GROUPS.flatMap((group) => group.blocks)

export const TEXT_ICONS = [
  ['pin', 'Vị trí'],
  ['home', 'Ngôi nhà'],
  ['heart', 'Trái tim'],
  ['star', 'Ngôi sao'],
  ['sparkle', 'Lấp lánh'],
  ['leaf', 'Chiếc lá'],
  ['shield', 'Khiên bảo vệ'],
  ['check', 'Dấu tích'],
  ['award', 'Huy chương'],
  ['gift', 'Quà tặng'],
  ['info', 'Thông tin'],
  ['clock', 'Đồng hồ'],
  ['calendar', 'Lịch'],
  ['users', 'Nhóm người'],
  ['phone', 'Điện thoại'],
  ['chat', 'Tin nhắn'],
  ['card', 'Thẻ thanh toán'],
  ['ticket', 'Vé'],
  ['coffee', 'Cà phê'],
  ['utensils', 'Ăn uống'],
  ['bed', 'Giường'],
  ['bath', 'Bồn tắm'],
  ['wifi', 'Wi-Fi'],
  ['wind', 'Điều hoà'],
  ['tv', 'Tivi'],
  ['music', 'Âm nhạc'],
  ['moon', 'Mặt trăng'],
  ['shirt', 'Áo, giặt là'],
  ['bag', 'Hành lý'],
  ['car', 'Ô tô'],
  ['bike', 'Xe máy, xe đạp'],
  ['bus', 'Xe buýt'],
  ['train', 'Tàu hoả'],
  ['plane', 'Máy bay'],
].map(([value, label]) => ({ value, label }))

export const SITE_PAGES = [
  { value: '/phong', label: 'Phòng & Suite (/phong)' },
  { value: '/uu-dai', label: 'Ưu đãi (/uu-dai)' },
  { value: '/dich-vu', label: 'Ẩm thực & Dịch vụ (/dich-vu)' },
  { value: '/thu-vien-anh', label: 'Thư viện ảnh (/thu-vien-anh)' },
  { value: '/gioi-thieu', label: 'Giới thiệu (/gioi-thieu)' },
  { value: '/lien-he', label: 'Liên hệ (/lien-he)' },
  { value: '/dat-phong', label: 'Đặt phòng (/dat-phong)' },
]
