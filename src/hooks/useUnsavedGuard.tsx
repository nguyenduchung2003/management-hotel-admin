import { Button, Modal } from 'antd'
import { useCallback, useEffect, useRef } from 'react'
import { useBlocker, type BlockerFunction } from 'react-router'

/**
 * Cảnh báo khi rời trang lúc form đang có dữ liệu chưa lưu (đi trang khác, tải lại, đóng tab). Gọi `release()` ngay trước khi
 * tự chuyển trang sau khi lưu xong. Bị đẩy ra trang đăng nhập (hết phiên) thì không chặn.
 */
export function useUnsavedGuard(dirty: boolean) {
  const released = useRef(false)
  // Phải giữ nguyên hàm giữa các lần vẽ: hàm mới làm router đăng ký lại và mất trạng thái "đang chặn"
  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      dirty && !released.current && currentLocation.pathname !== nextLocation.pathname && nextLocation.pathname !== '/login',
    [dirty],
  )
  const blocker = useBlocker(shouldBlock)
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      if (!released.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const release = () => {
    released.current = true
  }
  const modal = (
    <Modal
      open={blocker.state === 'blocked'}
      title="Rời trang khi chưa lưu?"
      // Tự dựng nút: nút huỷ mặc định của antd vẫn gọi onCancel (ở lại) nên không dùng để rời trang được
      onCancel={() => blocker.reset?.()}
      footer={[
        <Button key="leave" danger onClick={() => blocker.proceed?.()}>
          Bỏ, rời trang
        </Button>,
        <Button key="stay" type="primary" onClick={() => blocker.reset?.()}>
          Ở lại nhập tiếp
        </Button>,
      ]}
      width={440}
    >
      <p className="m-0">Thông tin đơn đang nhập chưa được tạo và sẽ mất nếu bạn rời trang này.</p>
    </Modal>
  )
  return { release, modal }
}
