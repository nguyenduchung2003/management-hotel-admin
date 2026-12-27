/** 890000 → "890.000đ" (giống fe). */
export function formatVND(amount: number): string {
	return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

/** 1.5 → "1,5%" */
export function formatPercent(value: number): string {
	return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
}

/** 12500000 → "12,5 tr" — dùng cho số liệu tổng quan. */
export function formatCompactVND(amount: number): string {
	if (Math.abs(amount) >= 1_000_000_000) {
		return `${(amount / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
	}
	if (Math.abs(amount) >= 1_000_000) {
		return `${(amount / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
	}
	return formatVND(amount);
}

/**
 * Định dạng ô nhập tiền: 1500000 ↔ "1.500.000". Ô xoá trắng phải là rỗng, KHÔNG phải 0 — nếu thành "0", con trỏ đứng
 * trước số 0 và gõ "800000" sẽ ra 8.000.000.
 */
export const moneyInputProps = {
	formatter: (value: number | string | undefined) => `${value ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
	parser: (value: string | undefined): number => {
		const digits = (value ?? '').replace(/\D/g, '');
		return (digits === '' ? '' : Number(digits)) as number;
	},
} as const;

/**
 * Luật cho ô giá: bắt buộc (tuỳ chọn), sàn / trần báo lỗi cạnh ô thay vì để InputNumber tự kẹp số ngầm khi rời ô.
 * `unit` = 'đ' (mặc định) hoặc '%' để viết thông báo.
 */
export function priceRules(opts: { label: string; min?: number; max?: number; required?: boolean; requiredMessage?: string; unit?: string }) {
	const unit = opts.unit ?? 'đ';
	const show = (n: number) => (unit === '%' ? formatPercent(n) : unit === 'đ' ? formatVND(n) : `${n}${unit}`);
	return [
		...(opts.required === false ? [] : [{ required: true, message: opts.requiredMessage ?? `Nhập ${opts.label.toLowerCase()}` }]),
		{
			validator: (_: unknown, value?: number | null) => {
				if (value === undefined || value === null || (value as unknown) === '') return Promise.resolve();
				if (opts.min !== undefined && value < opts.min) return Promise.reject(new Error(`${opts.label} tối thiểu ${show(opts.min)}`));
				if (opts.max !== undefined && value > opts.max) return Promise.reject(new Error(`${opts.label} tối đa ${show(opts.max)}`));
				return Promise.resolve();
			},
		},
	];
}
