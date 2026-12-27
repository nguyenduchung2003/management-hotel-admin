import { PlusOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import type { MouseEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { newStayPath, type NewStay } from '@/utils/newStay'

/** Mở form tạo đơn đã điền sẵn. Là link thật nên Ctrl + bấm vẫn mở tab mới. */
export function CreateStayButton({ stay, children }: { stay: NewStay; children: ReactNode }) {
  const navigate = useNavigate()
  const path = newStayPath(stay)
  return (
    <Button
      type="primary"
      icon={<PlusOutlined aria-hidden="true" />}
      href={path}
      onClick={(event: MouseEvent<HTMLElement>) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return
        event.preventDefault()
        void navigate(path)
      }}
    >
      {children}
    </Button>
  )
}
