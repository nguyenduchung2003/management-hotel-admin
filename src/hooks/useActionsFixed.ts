import { Grid } from 'antd'

/** Ghim cột nút bên phải khi bảng rộng hơn khung. Màn hẹp không ghim vì cột nút sẽ che gần hết nội dung. */
export function useActionsFixed(): 'right' | undefined {
  return Grid.useBreakpoint().lg ? 'right' : undefined
}
