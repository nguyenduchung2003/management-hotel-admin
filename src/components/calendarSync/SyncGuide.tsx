import { Collapse } from 'antd'

const list = 'm-0 flex flex-col gap-2 pl-5 text-sm text-body'

/** Cách nối từng bước và giới hạn của iCal. Không ghi tên menu của từng trang vì các trang hay đổi. */
export function SyncGuide({ intervalMinutes }: { intervalMinutes: number }) {
  return (
    <Collapse
      className="bg-white!"
      defaultActiveKey={['limits']}
      items={[
        {
          key: 'limits',
          label: <h2 className="m-0 text-[15px] font-semibold text-ink">Đồng bộ này làm được gì</h2>,
          children: (
            <ul className={`${list} list-disc`}>
              <li>
                Không tức thời. {intervalMinutes > 0 ? `Homestay tải lịch của kênh mỗi ${intervalMinutes} phút` : 'Tự động tải đang tắt, chỉ tải khi bấm “Đồng bộ ngay”'}, còn kênh tự quyết định
                bao lâu mới tải lịch của homestay, có thể vài chục phút tới vài giờ. Trong lúc đó vẫn có thể bán trùng.
              </li>
              <li>Chỉ có ngày bận. Không đồng bộ giá, không có tên khách, số tiền hay số điện thoại.</li>
              <li>Hạng nhiều phòng: kênh chỉ thấy đêm đã hết sạch phòng, không biết còn bao nhiêu phòng. Phòng cuối nên giữ lại hoặc chỉ mở bán ở một nơi.</li>
              <li>Muốn cập nhật tức thời, kèm giá và số phòng, cần dịch vụ channel manager.</li>
            </ul>
          ),
        },
        {
          key: 'steps',
          label: <h2 className="m-0 text-[15px] font-semibold text-ink">Cách nối với Booking.com, Agoda, Airbnb</h2>,
          children: (
            <>
              <ol className={`${list} list-decimal`}>
                <li>Đăng nhập trang quản lý của kênh, mở phần lịch của đúng hạng phòng, tìm mục đồng bộ lịch (thường ghi là iCal, “Sync calendars” hoặc “Đồng bộ lịch”).</li>
                <li>
                  Lấy lịch của kênh: chọn xuất lịch, sao chép đường dẫn .ics. Về trang này, bấm “Thêm kênh”, chọn hạng phòng và trang đặt phòng rồi dán vào.
                </li>
                <li>Đưa lịch của homestay cho kênh: ở hạng phòng đó bấm “Tạo đường dẫn”, sao chép, rồi dán vào phần nhập lịch trên trang của kênh.</li>
                <li>Làm lại cho từng hạng phòng và từng kênh. Mỗi tin đăng trên kênh có một đường dẫn riêng.</li>
                <li>Thử lại: khoá một phòng cho hết chỗ một đêm xa, vài giờ sau xem đêm đó trên kênh đã đóng chưa.</li>
              </ol>
              <p className="mt-3 mb-0 text-sm text-muted">Tên mục trên từng trang có thể khác và hay thay đổi. Không thấy phần iCal thì hỏi hỗ trợ của kênh: có loại chỗ nghỉ không được bật tính năng này.</p>
            </>
          ),
        },
      ]}
    />
  )
}
