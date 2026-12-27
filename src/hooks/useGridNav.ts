import { useEffect, useRef, type FocusEvent, type KeyboardEvent } from 'react'

const items = (root: Element) => [...root.querySelectorAll<HTMLElement>('[data-nav]')]
const centre = (el: Element) => {
  const box = el.getBoundingClientRect()
  return box.left + box.width / 2
}

/**
 * Đi lại trong lưới bằng phím mũi tên, Home, End; cả lưới chỉ là một điểm dừng Tab. Mỗi ô bấm được gắn `data-nav` và
 * `tabIndex={-1}`, mỗi hàng là `role="row"`.
 */
export function useGridNav(onEscape: () => void) {
  const ref = useRef<HTMLDivElement>(null)

  // Dữ liệu đổi thì ô đang giữ điểm dừng Tab có thể mất: chọn lại ô đầu
  useEffect(() => {
    const all = ref.current ? items(ref.current) : []
    if (all.length > 0 && !all.some((el) => el.tabIndex === 0)) all[0].tabIndex = 0
  })

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement
    if (!target.hasAttribute('data-nav')) return
    for (const el of items(event.currentTarget)) el.tabIndex = el === target ? 0 : -1
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') return onEscape()
    const target = event.target as HTMLElement
    const row = target.closest('[role="row"]')
    if (!row || !target.hasAttribute('data-nav')) return
    const inRow = items(row)
    const at = inRow.indexOf(target)
    let next: HTMLElement | undefined
    if (event.key === 'ArrowRight') next = inRow[at + 1]
    else if (event.key === 'ArrowLeft') next = inRow[at - 1]
    else if (event.key === 'Home') next = inRow[0]
    else if (event.key === 'End') next = inRow.at(-1)
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const rows = [...event.currentTarget.querySelectorAll('[role="row"]')].filter((r) => r.querySelector('[data-nav]'))
      const other = rows[rows.indexOf(row) + (event.key === 'ArrowDown' ? 1 : -1)]
      const x = centre(target)
      if (other) next = items(other).reduce((a, b) => (Math.abs(centre(b) - x) < Math.abs(centre(a) - x) ? b : a))
    } else return
    event.preventDefault()
    next?.focus()
  }

  return { ref, onFocus, onKeyDown }
}
