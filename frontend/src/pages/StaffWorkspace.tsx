import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, formatVnd, todayIsoDate } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import type { StorageOrderDto, UserDto } from '../types';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Eye,
  KeyRound,
  PackagePlus,
  Phone,
  Search,
  Truck,
  X,
} from 'lucide-react';

type ToastState = { type: 'success' | 'error'; msg: string } | null;

export function StaffWorkspace({ currentUser }: { currentUser: UserDto }) {
  const qc = useQueryClient();
  const [view, setView] = useState<'mine' | 'all' | 'delivery' | 'movements'>('mine');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [detailOrder, setDetailOrder] = useState<StorageOrderDto | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<StorageOrderDto | null>(null);
  const [checkinOrder, setCheckinOrder] = useState<StorageOrderDto | null>(null);
  const [urgentOrder, setUrgentOrder] = useState<StorageOrderDto | null>(null);
  const [urgentReason, setUrgentReason] = useState('');
  const [rejectCodOrder, setRejectCodOrder] = useState<StorageOrderDto | null>(null);
  const [rejectCodReason, setRejectCodReason] = useState('');
  const [rescheduleOrder, setRescheduleOrder] = useState<StorageOrderDto | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(todayIsoDate());
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [toast, setToast] = useState<ToastState>(null);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 4500);
  };

  const ordersQ = useQuery({
    queryKey: ['staff-orders', view, search, statusFilter],
    queryFn: () => api.searchStaffOrders(search || undefined, statusFilter || undefined, view === 'mine'),
    enabled: view !== 'movements',
  });

  const movementsQ = useQuery({
    queryKey: ['staff-movements'],
    queryFn: () => api.getStaffMovements(false),
    enabled: view === 'movements',
  });

  const rulesQ = useQuery({ queryKey: ['public-pricing'], queryFn: api.getPublicPricingRules });
  const availLocsQ = useQuery({ queryKey: ['staff-avail-locs'], queryFn: api.getAvailableLocations });

  const [walkIn, setWalkIn] = useState({
    recipientPhone: '',
    recipientName: '',
    apartmentCode: '',
    trackingCode: '',
    carrierName: 'SPX Express',
    itemName: 'Kiện hàng Shopee',
    pricingRuleId: 0,
    locationId: 0,
    isCod: false,
    codAmount: 0,
    codPaidByHub: false,
  });

  const walkInMut = useMutation({
    mutationFn: () =>
      api.walkInCheckIn({
        recipientPhone: walkIn.recipientPhone,
        recipientName: walkIn.recipientName || undefined,
        apartmentCode: walkIn.apartmentCode,
        trackingCode: walkIn.trackingCode || undefined,
        carrierName: walkIn.carrierName,
        isCod: walkIn.isCod,
        codAmount: walkIn.isCod ? Number(walkIn.codAmount) : 0,
        codPaidByHub: walkIn.isCod && walkIn.codPaidByHub,
        expectedPickupDate: todayIsoDate(),
        items: [
          {
            pricingRuleId: walkIn.pricingRuleId || rulesQ.data?.[0]?.id,
            itemName: walkIn.itemName,
            quantity: 1,
            locationId: walkIn.locationId || availLocsQ.data?.[0]?.id,
            conditionOnReceive: 'Nguyên vẹn',
          },
        ],
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      qc.invalidateQueries({ queryKey: ['staff-avail-locs'] });
      qc.invalidateQueries({ queryKey: ['staff-movements'] });
      setShowWalkIn(false);
      notify(`Đã nhận đơn ${created.orderCode} (bạn chịu trách nhiệm) & ghi sổ VÀO. PIN: ${created.pickupPin}`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const [preCheckInLocId, setPreCheckInLocId] = useState<number>(0);
  const [preCodPaid, setPreCodPaid] = useState(false);

  const checkInPreMut = useMutation({
    mutationFn: () => {
      if (!checkinOrder) throw new Error('Chưa chọn đơn');
      const locId = preCheckInLocId || availLocsQ.data?.[0]?.id;
      return api.staffCheckInOnlineOrder(checkinOrder.id, {
        codPaidByHub: preCodPaid,
        staffNote: `${currentUser.fullName} đã xác nhận nhận hàng từ shipper`,
        assignments: checkinOrder.items.map((item) => ({
          itemId: item.id,
          locationId: locId,
          conditionOnReceive: 'Nguyên vẹn',
        })),
      });
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      qc.invalidateQueries({ queryKey: ['staff-avail-locs'] });
      qc.invalidateQueries({ queryKey: ['staff-movements'] });
      setCheckinOrder(null);
      notify(`Đã nhập kho đơn online ${updated.orderCode} & ghi sổ VÀO. Mã PIN: ${updated.pickupPin}`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const claimMut = useMutation({
    mutationFn: (orderId: number) => api.claimOrder(orderId),
    onSuccess: (o) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      notify(`Bạn đã nhận trách nhiệm phụ trách đơn ${o.orderCode}.`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const startDeliveryMut = useMutation({
    mutationFn: (orderId: number) => api.startHomeDelivery(orderId),
    onSuccess: (o) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      notify(`Đã chuyển đơn ${o.orderCode} sang trạng thái ĐANG GIAO TẬN CỬA (${o.deliveryAddress || o.apartmentCode}).`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const rejectCodMut = useMutation({
    mutationFn: () => {
      if (!rejectCodOrder) throw new Error('Chưa chọn đơn');
      return api.rejectHighCod(rejectCodOrder.id, { reason: rejectCodReason.trim() });
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      setRejectCodOrder(null);
      setRejectCodReason('');
      notify(`Đã từ chối đơn ${updated.orderCode} do tiền COD quá lớn (${formatVnd(updated.codAmount)}).`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const rescheduleMut = useMutation({
    mutationFn: () => {
      if (!rescheduleOrder) throw new Error('Chưa chọn đơn');
      return api.requestReschedule(rescheduleOrder.id, {
        newExpectedDate: rescheduleDate,
        reason: rescheduleReason.trim(),
      });
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      setRescheduleOrder(null);
      setRescheduleReason('');
      notify(`Đã gửi yêu cầu hẹn giao lại đơn ${updated.orderCode} vào ngày ${updated.expectedPickupDate}.`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const [pinInput, setPinInput] = useState('');
  const [extraFee, setExtraFee] = useState(0);
  const [payMethod, setPayMethod] = useState<'QR_CODE' | 'CASH' | 'BANK_TRANSFER'>('QR_CODE');

  const checkOutMut = useMutation({
    mutationFn: () => {
      if (!checkoutOrder) throw new Error('Chưa chọn đơn');
      return api.staffCheckOut(checkoutOrder.id, {
        pickupPin: pinInput,
        extraFee: Number(extraFee) || 0,
        paymentMethod: payMethod,
      });
    },
    onSuccess: (done) => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      qc.invalidateQueries({ queryKey: ['staff-avail-locs'] });
      qc.invalidateQueries({ queryKey: ['staff-movements'] });
      setCheckoutOrder(null);
      setPinInput('');
      setExtraFee(0);
      notify(`Hoàn tất xuất kho đơn ${done.orderCode}, thu ${formatVnd(done.estimatedFee.totalAmount)} & ghi sổ RA!`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const urgentMut = useMutation({
    mutationFn: () => {
      if (!urgentOrder) throw new Error('Chưa chọn đơn');
      return api.createUrgentRequest({
        orderId: urgentOrder.id,
        requestType: 'STAFF_ESCALATION',
        reason: urgentReason,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] });
      setUrgentOrder(null);
      setUrgentReason('');
      notify('Đã gửi yêu cầu xử lý khẩn lên Admin duyệt.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const displayedOrders =
    view === 'delivery'
      ? (ordersQ.data ?? []).filter((o) => o.deliveryMode === 'HOME_DELIVERY' && o.status !== 'COMPLETED' && o.status !== 'CANCELLED' && o.status !== 'REJECTED_HIGH_COD')
      : ordersQ.data ?? [];

  const isFinished = (status: string) =>
    status === 'COMPLETED' || status === 'CANCELLED' || status === 'REJECTED_HIGH_COD';

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium shadow flex justify-between items-center ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white'
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)} className="underline text-xs ml-4">Đóng</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quầy Nhân Viên Kho — {currentUser.fullName}</h1>
          <p className="text-sm text-slate-500">
            Xem chi tiết khách hàng &amp; SĐT • Từ chối đơn COD ≥ 999.000đ • Gửi yêu cầu hẹn giao lại khi không kịp giao
          </p>
        </div>
        <button
          onClick={() => setShowWalkIn(true)}
          className="bg-navy-900 hover:bg-navy-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow inline-flex items-center gap-2"
        >
          <PackagePlus className="w-4 h-4" /> Nhận Đơn Shipper (Walk-in)
        </button>
      </div>

      {/* Tabs phân tách rõ nhiệm vụ nhân viên */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setView('mine')} className={`px-4 py-2 rounded-xl text-sm font-semibold ${view === 'mine' ? 'bg-navy-900 text-white' : 'bg-white border text-slate-700'}`}>
          Đơn Tôi Phụ Trách
        </button>
        <button onClick={() => setView('delivery')} className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${view === 'delivery' ? 'bg-purple-700 text-white' : 'bg-white border text-slate-700'}`}>
          <Truck className="w-4 h-4" /> Giao Tận Cửa (Khách Bấm Lấy Tại Nhà)
        </button>
        <button onClick={() => setView('all')} className={`px-4 py-2 rounded-xl text-sm font-semibold ${view === 'all' ? 'bg-navy-900 text-white' : 'bg-white border text-slate-700'}`}>
          Tất Cả Đơn Tại Kho
        </button>
        <button onClick={() => setView('movements')} className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${view === 'movements' ? 'bg-emerald-700 text-white' : 'bg-white border text-slate-700'}`}>
          <ClipboardList className="w-4 h-4" /> Sổ Nhập / Xuất Kho
        </button>
      </div>

      {view !== 'movements' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm"
                placeholder="Tìm theo SĐT, căn hộ, mã đơn, mã vận đơn hoặc PIN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING_DROP_OFF">Chờ shipper đưa tới</option>
              <option value="STORED">Đang lưu kho</option>
              <option value="PICKUP_SCHEDULED">Hẹn lấy tại kho</option>
              <option value="DELIVERY_REQUESTED">Yêu cầu giao tận cửa</option>
              <option value="OUT_FOR_DELIVERY">Đang giao tận cửa</option>
              <option value="RESCHEDULE_REQUESTED">Hẹn giao lại</option>
              <option value="REJECTED_HIGH_COD">Từ chối COD ≥ 999k</option>
              <option value="OVERDUE">Quá hạn</option>
              <option value="COMPLETED">Hoàn tất</option>
            </select>
          </div>

          <div className="max-h-[calc(100vh-300px)] min-h-[360px] overflow-auto border border-slate-100 rounded-xl">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr>
                  <th className="p-3">Đơn hàng / Vận đơn</th>
                  <th className="p-3">Thông tin Khách hàng &amp; SĐT</th>
                  <th className="p-3">Kiện hàng &amp; Vị trí kho</th>
                  <th className="p-3">Phí / COD</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 text-sm">
                      Không có đơn hàng nào trong danh mục này.
                    </td>
                  </tr>
                )}
                {displayedOrders.map((o) => {
                  const isHighCod = o.isCod && o.codAmount >= 999000;
                  const firstItem = o.items[0];
                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-bold text-navy-900">{o.orderCode}</div>
                        <div className="text-xs text-slate-500 font-mono">{o.trackingCode || 'Walk-in'} ({o.carrierName})</div>
                        {o.urgentRequests.some((u) => u.status === 'PENDING' || u.status === 'APPROVED') && (
                          <div className="mt-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded inline-block">
                            {o.urgentRequests[0].status === 'APPROVED' ? '★ ADMIN ĐÃ DUYỆT KHẨN' : '⏳ CÓ YÊU CẦU KHẨN'}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{o.recipientName || 'Cư dân'}</div>
                        <div className="text-xs font-semibold text-sky-800 inline-flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" /> {o.recipientPhone}
                        </div>
                        <div className="text-xs text-slate-500">Căn hộ: <strong>{o.apartmentCode}</strong></div>
                        {o.deliveryMode === 'HOME_DELIVERY' && (
                          <div className="text-xs text-purple-700 font-semibold mt-0.5">
                            🏠 Giao cửa: {o.deliveryAddress} ({o.deliveryTimeWindow})
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{o.items.map((i) => i.itemName).join(', ')}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Kệ: <strong className="font-mono text-navy-900">{firstItem?.locationCode || 'Chưa xếp'}</strong>
                          {firstItem?.floor && <> • <strong>{firstItem.floor}</strong></>}
                          {firstItem?.zoneName && <> ({firstItem.zoneName})</>}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Phụ trách: <strong className="text-sky-800">{o.assignedStaffName || 'Chưa gán'}</strong> • PIN: <span className="font-mono">{o.pickupPin}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold">{formatVnd(o.estimatedFee.totalAmount)}</div>
                        {o.doorDeliveryFee > 0 && <div className="text-[11px] text-purple-700">Ship cửa: {formatVnd(o.doorDeliveryFee)}</div>}
                        {o.isCod && (
                          <div className={`text-[11px] font-bold mt-0.5 ${isHighCod ? 'text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 inline-block' : 'text-amber-700'}`}>
                            COD: {formatVnd(o.codAmount)} {isHighCod && '⚠ ≥ 999k'}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <StatusBadge status={o.status} />
                        {o.status === 'RESCHEDULE_REQUESTED' && (
                          <div className="text-[11px] text-orange-700 mt-1">Hẹn mới: {o.expectedPickupDate}</div>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            onClick={() => setDetailOrder(o)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                            title="Mở xem đầy đủ thông tin khách hàng & đơn hàng"
                          >
                            <Eye className="w-3.5 h-3.5" /> Chi tiết
                          </button>

                          {o.assignedStaffId !== currentUser.id && !isFinished(o.status) && (
                            <button onClick={() => claimMut.mutate(o.id)} className="border border-navy-800 text-navy-900 px-2.5 py-1 rounded-lg text-xs font-semibold hover:bg-slate-100">
                              Nhận trách nhiệm
                            </button>
                          )}

                          {o.status === 'PENDING_DROP_OFF' && (
                            <button
                              onClick={() => {
                                setCheckinOrder(o);
                                setPreCodPaid(o.isCod);
                                setPreCheckInLocId(availLocsQ.data?.[0]?.id || 0);
                              }}
                              className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
                            >
                              Nhập Kho (Vào)
                            </button>
                          )}

                          {(o.status === 'DELIVERY_REQUESTED' || o.status === 'RESCHEDULE_REQUESTED') && o.deliveryMode === 'HOME_DELIVERY' && (
                            <button
                              onClick={() => startDeliveryMut.mutate(o.id)}
                              className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Truck className="w-3.5 h-3.5" /> Bắt Đầu Đi Giao
                            </button>
                          )}

                          {(o.status === 'STORED' || o.status === 'PICKUP_SCHEDULED' || o.status === 'OVERDUE' || o.status === 'DELIVERY_REQUESTED' || o.status === 'OUT_FOR_DELIVERY' || o.status === 'RESCHEDULE_REQUESTED') && (
                            <button
                              onClick={() => {
                                setCheckoutOrder(o);
                                setPinInput('');
                                setExtraFee(0);
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> {o.deliveryMode === 'HOME_DELIVERY' ? 'Xác Nhận Đã Giao' : 'Xuất Kho (Ra)'}
                            </button>
                          )}

                          {!isFinished(o.status) && (
                            <button
                              onClick={() => {
                                setRescheduleOrder(o);
                                setRescheduleDate(todayIsoDate());
                                setRescheduleReason('');
                              }}
                              className="bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                              title="Gửi yêu cầu giao lại hoặc hẹn lại ngày khác"
                            >
                              <CalendarClock className="w-3.5 h-3.5" /> Hẹn giao lại
                            </button>
                          )}

                          {isHighCod && !isFinished(o.status) && (
                            <button
                              onClick={() => {
                                setRejectCodOrder(o);
                                setRejectCodReason('');
                              }}
                              className="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                              title="Quyền từ chối đơn hàng COD từ 999.000đ trở lên"
                            >
                              <Ban className="w-3.5 h-3.5" /> Từ chối COD
                            </button>
                          )}

                          {!isFinished(o.status) && (
                            <button
                              onClick={() => { setUrgentOrder(o); setUrgentReason(''); }}
                              title="Gửi yêu cầu xử lý khẩn lên Admin"
                              className="bg-slate-100 hover:bg-amber-100 text-amber-800 px-2 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" /> Khẩn
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 max-h-[calc(100vh-240px)] min-h-[360px] overflow-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
              <tr>
                <th className="p-3">Thời gian</th>
                <th className="p-3">Vào / Ra</th>
                <th className="p-3">Mã đơn / Căn hộ</th>
                <th className="p-3">Kệ</th>
                <th className="p-3">NV phụ trách</th>
                <th className="p-3">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {movementsQ.data?.map((m) => (
                <tr key={m.id}>
                  <td className="p-3 text-xs text-slate-500 whitespace-nowrap">{new Date(m.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1">
                      {m.movementType === 'INBOUND' ? <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" /> : <ArrowUpRight className="w-3.5 h-3.5 text-purple-600" />}
                      <StatusBadge status={m.movementType} />
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold text-navy-900">{m.orderCode}</div>
                    <div className="text-xs text-slate-500">{m.recipientName} • {m.apartmentCode}</div>
                  </td>
                  <td className="p-3 font-mono text-xs">{m.locationCode || '—'}</td>
                  <td className="p-3 font-medium">{m.handledByStaffName}</td>
                  <td className="p-3 text-xs text-slate-600">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL CHI TIẾT ĐƠN HÀNG & KHÁCH HÀNG */}
      {detailOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <div className="text-xs font-mono text-slate-500">{detailOrder.orderCode} • {detailOrder.trackingCode || 'Walk-in'}</div>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">Chi Tiết Khách Hàng &amp; Đơn Hàng</h2>
              </div>
              <button onClick={() => setDetailOrder(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase text-sky-900">Thông Tin Khách Hàng</div>
                <div>Họ tên: <strong>{detailOrder.recipientName || 'Cư dân'}</strong></div>
                <div>Số điện thoại: <strong className="font-mono text-sky-900">{detailOrder.recipientPhone}</strong></div>
                <div>Tòa / Căn hộ: <strong>{detailOrder.apartmentCode}</strong></div>
                <div>Phương thức: <strong>{detailOrder.deliveryMode === 'HOME_DELIVERY' ? 'Giao tận cửa' : 'Lấy tại quầy'}</strong></div>
                {detailOrder.deliveryAddress && <div>Địa chỉ giao: <strong>{detailOrder.deliveryAddress}</strong> ({detailOrder.deliveryTimeWindow})</div>}
                {detailOrder.customerNote && <div className="text-xs text-slate-600 pt-1">Ghi chú khách: “{detailOrder.customerNote}”</div>}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase text-slate-700">Thông Tin Lưu Kho &amp; Phí</div>
                <div className="flex items-center gap-2">Trạng thái: <StatusBadge status={detailOrder.status} /></div>
                <div>NV phụ trách: <strong>{detailOrder.assignedStaffName || 'Chưa gán'}</strong></div>
                <div>Mã PIN nhận: <strong className="font-mono text-amber-700">{detailOrder.pickupPin}</strong></div>
                <div>Hạn lấy/giao: <strong>{detailOrder.expectedPickupDate}</strong></div>
                <div>Tổng phí dự kiến: <strong className="text-navy-900">{formatVnd(detailOrder.estimatedFee.totalAmount)}</strong></div>
                {detailOrder.isCod && (
                  <div className={detailOrder.codAmount >= 999000 ? 'text-rose-700 font-bold' : 'text-amber-700 font-semibold'}>
                    COD: {formatVnd(detailOrder.codAmount)} {detailOrder.codPaidByHub ? '(Trạm đã ứng)' : '(Chưa ứng)'}
                  </div>
                )}
              </div>
            </div>

            <div className="border rounded-xl p-4 space-y-2 text-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Danh Sách Kiện Hàng &amp; Vị Trí Kệ</div>
              {detailOrder.items.map((it) => (
                <div key={it.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-lg p-2.5 border">
                  <div>
                    <div className="font-semibold text-slate-900">{it.itemName} (SL: {it.quantity})</div>
                    <div className="text-xs text-slate-500">Gói: {it.ruleName} • Tình trạng: {it.conditionOnReceive || 'Chưa kiểm'}</div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-mono font-bold text-navy-900">{it.locationCode || 'Chưa xếp kệ'}</div>
                    <div className="text-slate-600">{it.floor || '—'} • {it.zoneName || '—'}</div>
                  </div>
                </div>
              ))}
            </div>

            {detailOrder.staffNote && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                <strong>Ghi chú nhân viên:</strong> {detailOrder.staffNote}
              </div>
            )}

            {detailOrder.statusLogs && detailOrder.statusLogs.length > 0 && (
              <div className="border rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold uppercase text-slate-500">Lịch Sử Cập Nhật Đơn Hàng</div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {detailOrder.statusLogs.map((log) => (
                    <div key={log.id} className="text-xs flex items-start justify-between gap-2 border-b pb-1.5 last:border-b-0">
                      <div>
                        <span className="font-bold text-navy-900">{log.toStatus}</span> — <span className="text-slate-700">{log.reason}</span>
                        <div className="text-[11px] text-slate-400">Bởi: {log.changedByName}</div>
                      </div>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString('vi-VN')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button onClick={() => setDetailOrder(null)} className="bg-navy-900 text-white px-5 py-2 rounded-lg text-sm font-semibold">Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TỪ CHỐI ĐƠN COD >= 999.000đ */}
      {rejectCodOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-rose-700 flex items-center gap-2">
              <Ban className="w-5 h-5" /> Từ Chối Đơn COD Quá Lớn — {rejectCodOrder.orderCode}
            </h2>
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-sm text-rose-900">
              Số tiền COD của đơn này là <strong>{formatVnd(rejectCodOrder.codAmount)}</strong> (vượt ngưỡng cho phép 999.000 đ). Nhân viên có quyền từ chối tiếp nhận/giao đơn này.
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Lý do từ chối *</label>
              <textarea
                rows={3}
                className="w-full border rounded-xl p-3 text-sm"
                placeholder="VD: Số tiền ứng COD quá lớn, vượt hạn mức tiền mặt tại quầy..."
                value={rejectCodReason}
                onChange={(e) => setRejectCodReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectCodOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button
                onClick={() => rejectCodMut.mutate()}
                disabled={!rejectCodReason.trim() || rejectCodMut.isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {rejectCodMut.isPending ? 'Đang xử lý...' : 'Xác Nhận Từ Chối Đơn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HẸN GIAO LẠI / ĐỔI NGÀY GIAO */}
      {rescheduleOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-orange-800 flex items-center gap-2">
              <CalendarClock className="w-5 h-5" /> Yêu Cầu Hẹn Giao Lại — {rescheduleOrder.orderCode}
            </h2>
            <p className="text-xs text-slate-500">
              Khách hàng: <strong>{rescheduleOrder.recipientName}</strong> ({rescheduleOrder.recipientPhone}) • {rescheduleOrder.apartmentCode}
            </p>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ngày hẹn giao / nhận mới *</label>
                <input
                  type="date"
                  className="w-full border rounded-xl px-3 py-2"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Lý do không kịp giao / hẹn lại *</label>
                <textarea
                  rows={3}
                  className="w-full border rounded-xl p-3 text-sm"
                  placeholder="VD: Gọi khách 3 lần không nghe máy / Quá tải đơn khung 18h nên xin hẹn lại ngày mai..."
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setRescheduleOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button
                onClick={() => rescheduleMut.mutate()}
                disabled={!rescheduleDate || !rescheduleReason.trim() || rescheduleMut.isPending}
                className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {rescheduleMut.isPending ? 'Đang gửi...' : 'Gửi Yêu Cầu Hẹn Lại'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL WALK-IN CHECK-IN */}
      {showWalkIn && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Nhận Đơn Trực Tiếp Từ Shipper (Walk-in)</h2>
            <p className="text-xs text-slate-500">
              Hệ thống sẽ gắn <strong>{currentUser.fullName}</strong> là nhân viên chịu trách nhiệm đơn này và tự động ghi nhận vào sổ Nhập kho.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">SĐT Cư dân *</label>
                <input className="w-full border rounded-lg px-3 py-2" placeholder="0900000003" value={walkIn.recipientPhone} onChange={(e) => setWalkIn({ ...walkIn, recipientPhone: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mã tòa - Căn hộ *</label>
                <input className="w-full border rounded-lg px-3 py-2" placeholder="S1.02-1205" value={walkIn.apartmentCode} onChange={(e) => setWalkIn({ ...walkIn, apartmentCode: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên cư dân</label>
                <input className="w-full border rounded-lg px-3 py-2" value={walkIn.recipientName} onChange={(e) => setWalkIn({ ...walkIn, recipientName: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Hãng vận chuyển</label>
                <select className="w-full border rounded-lg px-3 py-2 bg-white" value={walkIn.carrierName} onChange={(e) => setWalkIn({ ...walkIn, carrierName: e.target.value })}>
                  <option>SPX Express</option><option>GHN</option><option>GHTK</option><option>J&amp;T Express</option><option>GrabExpress</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mã vận đơn</label>
                <input className="w-full border rounded-lg px-3 py-2" value={walkIn.trackingCode} onChange={(e) => setWalkIn({ ...walkIn, trackingCode: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên kiện hàng *</label>
                <input className="w-full border rounded-lg px-3 py-2" value={walkIn.itemName} onChange={(e) => setWalkIn({ ...walkIn, itemName: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Bảng giá</label>
                <select className="w-full border rounded-lg px-3 py-2 bg-white" value={walkIn.pricingRuleId || rulesQ.data?.[0]?.id || 0} onChange={(e) => setWalkIn({ ...walkIn, pricingRuleId: Number(e.target.value) })}>
                  {rulesQ.data?.map((r) => <option key={r.id} value={r.id}>{r.ruleName} ({formatVnd(r.baseHandlingFee)})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Chọn kệ trống</label>
                <select className="w-full border rounded-lg px-3 py-2 bg-white" value={walkIn.locationId || availLocsQ.data?.[0]?.id || 0} onChange={(e) => setWalkIn({ ...walkIn, locationId: Number(e.target.value) })}>
                  {availLocsQ.data?.map((l) => <option key={l.id} value={l.id}>{l.locationCode} — {l.floor} ({l.zoneName})</option>)}
                </select>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2 text-sm">
              <label className="flex items-center gap-2 font-semibold text-amber-900">
                <input type="checkbox" checked={walkIn.isCod} onChange={(e) => setWalkIn({ ...walkIn, isCod: e.target.checked })} />
                Đơn có thu hộ COD
              </label>
              {walkIn.isCod && (
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" className="border rounded-lg px-3 py-1.5 bg-white" placeholder="Số tiền COD" value={walkIn.codAmount} onChange={(e) => setWalkIn({ ...walkIn, codAmount: Number(e.target.value) })} />
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-900">
                    <input type="checkbox" checked={walkIn.codPaidByHub} onChange={(e) => setWalkIn({ ...walkIn, codPaidByHub: e.target.checked })} />
                    Trạm đã ứng COD cho shipper
                  </label>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button onClick={() => setShowWalkIn(false)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button onClick={() => walkInMut.mutate()} disabled={!walkIn.recipientPhone || !walkIn.apartmentCode || walkInMut.isPending} className="bg-navy-900 text-white px-5 py-2 rounded-lg text-sm font-semibold">
                {walkInMut.isPending ? 'Đang lưu...' : 'Xác Nhận Nhập Kho & Ghi Sổ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHECK-IN ĐƠN ONLINE */}
      {checkinOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold">Xác Nhận Nhập Kho Đơn Online {checkinOrder.orderCode}</h2>
            <div className="text-sm text-slate-600">
              Cư dân: <strong>{checkinOrder.recipientName}</strong> ({checkinOrder.apartmentCode} • {checkinOrder.recipientPhone})
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Xếp lên kệ trống</label>
              <select className="w-full border rounded-lg px-3 py-2 text-sm bg-white" value={preCheckInLocId} onChange={(e) => setPreCheckInLocId(Number(e.target.value))}>
                {availLocsQ.data?.map((l) => <option key={l.id} value={l.id}>{l.locationCode} — {l.floor} ({l.zoneName})</option>)}
              </select>
            </div>
            {checkinOrder.isCod && (
              <label className="flex items-center gap-2 text-sm bg-amber-50 p-3 rounded-lg text-amber-900 font-medium">
                <input type="checkbox" checked={preCodPaid} onChange={(e) => setPreCodPaid(e.target.checked)} />
                Đã ứng hộ COD {formatVnd(checkinOrder.codAmount)} cho shipper
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setCheckinOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Đóng</button>
              <button onClick={() => checkInPreMut.mutate()} className="bg-navy-900 text-white px-4 py-2 rounded-lg text-sm font-semibold">
                Xác Nhận Nhập Kho &amp; Ghi Sổ VÀO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHECK-OUT */}
      {checkoutOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              {checkoutOrder.deliveryMode === 'HOME_DELIVERY' ? 'Hoàn Tất Giao Tận Cửa' : 'Xuất Kho Trả Tại Quầy'} — {checkoutOrder.orderCode}
            </h2>
            <div className="bg-slate-50 rounded-xl p-3.5 text-sm space-y-1.5 border">
              <div className="flex justify-between"><span>Phí giữ hộ cơ bản:</span><strong>{formatVnd(checkoutOrder.estimatedFee.baseFee)}</strong></div>
              <div className="flex justify-between"><span>Phí lưu qua đêm ({checkoutOrder.estimatedFee.billedDays} ngày):</span><strong>{formatVnd(checkoutOrder.estimatedFee.storageFee)}</strong></div>
              {checkoutOrder.estimatedFee.doorDeliveryFee > 0 && (
                <div className="flex justify-between text-purple-700"><span>Phí giao tận cửa:</span><strong>{formatVnd(checkoutOrder.estimatedFee.doorDeliveryFee)}</strong></div>
              )}
              <div className="flex justify-between text-rose-600"><span>Phí quá hạn ({checkoutOrder.estimatedFee.overdueDays} ngày):</span><strong>{formatVnd(checkoutOrder.estimatedFee.lateFee)}</strong></div>
              <div className="flex justify-between text-amber-700"><span>Hoàn ứng COD:</span><strong>{formatVnd(checkoutOrder.estimatedFee.codReimbursement)}</strong></div>
              <div className="border-t pt-2 flex justify-between text-base font-bold text-navy-900">
                <span>Tổng cần thu:</span>
                <span>{formatVnd(checkoutOrder.estimatedFee.totalAmount + (Number(extraFee) || 0))}</span>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nhập mã PIN 6 số từ cư dân * <span className="text-slate-400">(PIN demo: {checkoutOrder.pickupPin})</span>
                </label>
                <input
                  className="w-full border-2 border-navy-800 rounded-lg px-3 py-2 font-mono text-lg tracking-widest text-center font-bold"
                  maxLength={6}
                  placeholder="000000"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Phụ phí (nếu có)</label>
                  <input type="number" className="w-full border rounded-lg px-3 py-2" value={extraFee} onChange={(e) => setExtraFee(Number(e.target.value))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Phương thức thu</label>
                  <select className="w-full border rounded-lg px-3 py-2 bg-white" value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'QR_CODE' | 'CASH' | 'BANK_TRANSFER')}>
                    <option value="QR_CODE">VietQR</option>
                    <option value="CASH">Tiền mặt</option>
                    <option value="BANK_TRANSFER">Chuyển khoản</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button onClick={() => setCheckoutOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button onClick={() => checkOutMut.mutate()} disabled={pinInput.length < 4 || checkOutMut.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-semibold">
                {checkOutMut.isPending ? 'Đang chốt...' : 'Xác Nhận Thu Tiền & Ghi Sổ RA'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GỬI YÊU CẦU KHẨN LÊN ADMIN */}
      {urgentOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Gửi Yêu Cầu Xử Lý Khẩn — {urgentOrder.orderCode}</h2>
            <textarea
              rows={3}
              className="w-full border rounded-xl p-3 text-sm"
              placeholder="Mô tả lý do cần Admin duyệt gấp (VD: hàng vỡ, xin giảm phí phạt, ưu tiên giao khẩn)..."
              value={urgentReason}
              onChange={(e) => setUrgentReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setUrgentOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button onClick={() => urgentMut.mutate()} disabled={!urgentReason.trim() || urgentMut.isPending} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-semibold">
                Gửi Admin Duyệt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
