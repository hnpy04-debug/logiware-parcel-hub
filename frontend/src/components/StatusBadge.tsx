const STATUS_STYLES: Record<string, { label: string; cls: string }> = {
  PENDING_DROP_OFF: { label: 'CHỜ SHIPPER ĐƯA TỚI', cls: 'bg-amber-100 text-amber-800' },
  STORED: { label: 'ĐÃ ĐẾN KHO / ĐANG LƯU', cls: 'bg-emerald-100 text-emerald-800' },
  PICKUP_SCHEDULED: { label: 'HẸN LẤY TẠI KHO', cls: 'bg-sky-100 text-sky-800' },
  DELIVERY_REQUESTED: { label: 'YÊU CẦU GIAO TẬN CỬA', cls: 'bg-purple-100 text-purple-800' },
  OUT_FOR_DELIVERY: { label: 'ĐANG GIAO TẬN CỬA', cls: 'bg-indigo-100 text-indigo-800' },
  RESCHEDULE_REQUESTED: { label: 'HẸN GIAO LẠI', cls: 'bg-orange-100 text-orange-800' },
  REJECTED_HIGH_COD: { label: 'TỪ CHỐI COD ≥ 999K', cls: 'bg-rose-100 text-rose-800' },
  OVERDUE: { label: 'QUÁ HẠN LẤY', cls: 'bg-rose-100 text-rose-700' },
  COMPLETED: { label: 'HOÀN TẤT', cls: 'bg-slate-200 text-slate-700' },
  CANCELLED: { label: 'ĐÃ HỦY', cls: 'bg-slate-100 text-slate-500' },
  AVAILABLE: { label: 'KỆ TRỐNG', cls: 'bg-emerald-100 text-emerald-800' },
  OCCUPIED: { label: 'ĐANG CHỨA HÀNG', cls: 'bg-blue-100 text-blue-800' },
  MAINTENANCE: { label: 'BẢO TRÌ', cls: 'bg-amber-100 text-amber-800' },
  PENDING: { label: 'CHỜ DUYỆT', cls: 'bg-amber-100 text-amber-800' },
  APPROVED: { label: 'ĐÃ DUYỆT', cls: 'bg-emerald-100 text-emerald-800' },
  REJECTED: { label: 'TỪ CHỐI', cls: 'bg-rose-100 text-rose-700' },
  CONFIRMED: { label: 'ĐÃ ĐẶT SLOT', cls: 'bg-sky-100 text-sky-800' },
  NO_SHOW: { label: 'KHÔNG ĐẾN', cls: 'bg-rose-100 text-rose-700' },
  PAID: { label: 'ĐÃ THANH TOÁN', cls: 'bg-emerald-100 text-emerald-800' },
  UNPAID: { label: 'CHƯA THANH TOÁN', cls: 'bg-amber-100 text-amber-800' },
  INBOUND: { label: 'NHẬP KHO (VÀO)', cls: 'bg-emerald-100 text-emerald-800' },
  OUTBOUND_COUNTER: { label: 'XUẤT KHO (QUẦY)', cls: 'bg-sky-100 text-sky-800' },
  OUTBOUND_HOME_DELIVERY: { label: 'XUẤT KHO (GIAO TẬN CỬA)', cls: 'bg-purple-100 text-purple-800' },
  RATING: { label: 'ĐÁNH GIÁ SAO', cls: 'bg-amber-100 text-amber-800' },
  COMPLAINT: { label: 'PHẢN ÁNH / KHIẾU NẠI', cls: 'bg-rose-100 text-rose-800' },
};

export function StatusBadge({ status }: { status: string }) {
  const info = STATUS_STYLES[status] ?? { label: status, cls: 'bg-slate-100 text-slate-700' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide whitespace-nowrap ${info.cls}`}>
      {info.label}
    </span>
  );
}
