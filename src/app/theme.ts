import type { ThemeConfig } from 'antd'

// Màu thương hiệu đồng bộ với site khách (fe): vàng đồng + xanh rêu, Playfair Display + Raleway.
// Style "accent ladder": vàng đậm chỉ trên dấu nhỏ (nút chính, dữ liệu, icon mục đang chọn);
// các tint vàng nhạt làm nền vùng (mục menu đang chọn, nhãn, thanh tiến độ).
export const BRAND = {
  gold: '#BF882E',
  /** Vàng đậm cho nền nút / chữ liên kết — chữ trắng trên nền này đạt contrast 5.2:1. */
  goldInk: '#8F6420',
  goldTint: '#F6EEDD',
  goldTintStrong: '#EEDDB8',
  forest: '#0F332C',
  ground: '#FBF8F2',
  line: '#ECE5D8',
  ink: '#1D2925',
  muted: '#646A66',
}

export const FONT_BODY = "'Raleway', 'Segoe UI', system-ui, -apple-system, sans-serif"

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND.goldInk,
    colorLink: BRAND.goldInk,
    colorInfo: '#2F6F8F',
    colorSuccess: '#2E7D5B',
    colorWarning: '#955608',
    colorError: '#B3362A',
    colorText: BRAND.ink,
    colorTextSecondary: BRAND.muted,
    colorTextDescription: BRAND.muted,
    colorTextPlaceholder: '#6F756F',
    colorTextTertiary: BRAND.muted,
    colorBorder: '#DDD5C6',
    colorBorderSecondary: BRAND.line,
    colorBgLayout: BRAND.ground,
    colorFillAlter: '#FAF6EE',
    borderRadius: 3,
    borderRadiusLG: 4,
    borderRadiusSM: 2,
    controlHeight: 36,
    fontFamily: FONT_BODY,
    fontSize: 14,
    boxShadow: '0 6px 24px rgba(29, 41, 37, 0.12)',
    boxShadowSecondary: '0 6px 24px rgba(29, 41, 37, 0.12)',
  },
  components: {
    Layout: {
      bodyBg: BRAND.ground,
      headerBg: BRAND.ground,
      siderBg: BRAND.ground,
      headerHeight: 56,
      headerPadding: '0 24px',
    },
    Card: { headerFontSize: 15, headerHeight: 52, boxShadowTertiary: 'none' },
    Table: {
      // Màu đặc (bằng nền thẻ): cột nút bị ghim dùng chung nền này, trong suốt thì chữ cột bên dưới đè lên.
      headerBg: '#FFFFFF',
      headerColor: BRAND.muted,
      headerSplitColor: 'transparent',
      rowHoverBg: '#FBF6EC',
      borderColor: BRAND.line,
      cellPaddingBlock: 12,
    },
    Menu: {
      itemBg: 'transparent',
      itemColor: '#3E4743',
      itemHoverBg: '#F3EDE2',
      itemHoverColor: BRAND.ink,
      itemSelectedBg: BRAND.goldTint,
      itemSelectedColor: '#6E4C17',
      itemBorderRadius: 3,
      itemHeight: 36,
      itemMarginBlock: 2,
      groupTitleColor: BRAND.muted,
      groupTitleFontSize: 12,
      iconSize: 16,
      activeBarBorderWidth: 0,
    },
    Button: {
      fontWeight: 600,
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
    },
    Tabs: {
      inkBarColor: BRAND.goldInk,
      itemSelectedColor: BRAND.ink,
      itemColor: BRAND.muted,
      itemHoverColor: BRAND.ink,
    },
    Tag: { defaultBg: '#F3EFE7' },
    Segmented: { itemSelectedBg: '#FFFFFF', trackBg: '#F1EBDF' },
    Statistic: { contentFontSize: 26 },
  },
}
