import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, formatVnd } from '../lib/api';
import { RevenueChart } from '../components/RevenueChart';
import { StatusBadge } from '../components/StatusBadge';
import type { FeedbackType, UserDto, UserRole } from '../types';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  Check,
  Eye,
  MessageSquareWarning,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';

export type AdminTab =
  | 'dashboard'
  | 'urgent'
  | 'staff'
  | 'ranking'
  | 'reviews'
  | 'movements'
  | 'appointments'
  | 'locations'
  | 'invoices'
  | 'users'
  | 'pricing'
  | 'logs';

type ToastState = { type: 'success' | 'error'; msg: string } | null;

export function AdminWorkspace({ activeTab }: { activeTab: AdminTab }) {
  const qc = useQueryClient();
  const [toast, setToast] = useState<ToastState>(null);
  const [adminNotes, setAdminNotes] = useState<Record<number, string>>({});
  const [expandedStaffId, setExpandedStaffId] = useState<number | null>(null);

  // User CRUD & Detail modal states
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'' | UserRole>('');
  const [viewUser, setViewUser] = useState<UserDto | null>(null);
  const [editUserModal, setEditUserModal] = useState<{ mode: 'create' | 'edit'; id?: number } | null>(null);
  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    buildingBlock: '',
    apartmentCode: '',
    role: 'STAFF' as UserRole,
    isActive: true,
  });

  // Reviews filter & reply notes
  const [reviewFilter, setReviewFilter] = useState<'' | FeedbackType>('');
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 4500);
  };

  const summaryQ = useQuery({
    queryKey: ['admin-summary'],
    queryFn: api.getDashboardSummary,
    enabled: activeTab === 'dashboard',
  });

  const urgentQ = useQuery({
    queryKey: ['admin-urgent'],
    queryFn: () => api.getUrgentRequests(),
    enabled: activeTab === 'urgent',
  });

  const staffWorkloadQ = useQuery({
    queryKey: ['admin-staff-workloads'],
    queryFn: api.getStaffWorkloads,
    enabled: activeTab === 'staff',
  });

  const rankingsQ = useQuery({
    queryKey: ['admin-staff-rankings'],
    queryFn: api.getStaffRankings,
    enabled: activeTab === 'ranking',
  });

  const reviewsQ = useQuery({
    queryKey: ['admin-reviews', reviewFilter],
    queryFn: () => api.getAdminReviews(reviewFilter || undefined),
    enabled: activeTab === 'reviews',
  });

  const movementsQ = useQuery({
    queryKey: ['admin-movements'],
    queryFn: () => api.getAdminMovements(),
    enabled: activeTab === 'movements',
  });

  const locationsQ = useQuery({
    queryKey: ['admin-locations'],
    queryFn: api.getAdminLocations,
    enabled: activeTab === 'locations',
  });

  const pricingQ = useQuery({
    queryKey: ['admin-pricing'],
    queryFn: api.getAdminPricingRules,
    enabled: activeTab === 'pricing',
  });

  const slotsQ = useQuery({
    queryKey: ['admin-slots'],
    queryFn: api.getAdminTimeSlots,
    enabled: activeTab === 'appointments',
  });

  const usersQ = useQuery({
    queryKey: ['admin-users'],
    queryFn: api.getAdminUsers,
    enabled: activeTab === 'users',
  });

  const invoicesQ = useQuery({
    queryKey: ['admin-invoices'],
    queryFn: api.getAllInvoices,
    enabled: activeTab === 'invoices',
  });

  const logsQ = useQuery({
    queryKey: ['admin-logs'],
    queryFn: () => api.getAuditLogs(80),
    enabled: activeTab === 'logs',
  });

  const reviewUrgentMut = useMutation({
    mutationFn: ({ id, approve }: { id: number; approve: boolean }) =>
      api.reviewUrgentRequest(id, { approve, adminNote: adminNotes[id] }),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['admin-urgent'] });
      qc.invalidateQueries({ queryKey: ['admin-summary'] });
      notify(`Đã ${updated.status === 'APPROVED' ? 'DUYỆT' : 'TỪ CHỐI'} yêu cầu khẩn cho đơn ${updated.orderCode}.`);
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const replyReviewMut = useMutation({
    mutationFn: ({ id, adminReply }: { id: number; adminReply: string }) =>
      api.replyReview(id, { adminReply, isResolved: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-reviews'] });
      notify('Đã gửi phản hồi và đánh dấu đã xử lý.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const [newLoc, setNewLoc] = useState({ locationCode: '', zoneName: 'Khu A (Tiêu chuẩn)', floor: 'Tầng 1', maxWeightKg: 20 });
  const createLocMut = useMutation({
    mutationFn: () => api.createLocation({ ...newLoc, status: 'AVAILABLE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-locations'] });
      setNewLoc({ locationCode: '', zoneName: 'Khu A (Tiêu chuẩn)', floor: 'Tầng 1', maxWeightKg: 20 });
      notify('Đã thêm vị trí kệ mới.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const [newRule, setNewRule] = useState({
    ruleName: '',
    sizeTier: 'SMALL',
    baseHandlingFee: 5000,
    dailyRate: 10000,
    lateFeePerDay: 15000,
    freeGraceHours: 12,
  });
  const createRuleMut = useMutation({
    mutationFn: () => api.createPricingRule({ ...newRule, isActive: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-pricing'] });
      setNewRule({ ruleName: '', sizeTier: 'SMALL', baseHandlingFee: 5000, dailyRate: 10000, lateFeePerDay: 15000, freeGraceHours: 12 });
      notify('Đã thêm gói cước mới.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const [newSlot, setNewSlot] = useState({ slotLabel: '', startTime: '20:30', endTime: '21:30', maxCapacity: 10 });
  const createSlotMut = useMutation({
    mutationFn: () => api.createTimeSlot({ ...newSlot, isActive: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-slots'] });
      setNewSlot({ slotLabel: '', startTime: '20:30', endTime: '21:30', maxCapacity: 10 });
      notify('Đã thêm khung giờ hẹn mới.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const saveUserMut = useMutation({
    mutationFn: () => {
      if (!editUserModal) throw new Error('Chưa mở biểu mẫu');
      const payload = {
        fullName: userForm.fullName.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone.trim(),
        password: userForm.password.trim() || undefined,
        buildingBlock: userForm.buildingBlock.trim() || undefined,
        apartmentCode: userForm.apartmentCode.trim() || undefined,
        role: userForm.role,
        isActive: userForm.isActive,
      };
      return editUserModal.mode === 'create'
        ? api.createUser(payload)
        : api.updateUser(editUserModal.id!, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-staff-workloads'] });
      qc.invalidateQueries({ queryKey: ['admin-staff-rankings'] });
      setEditUserModal(null);
      notify(editUserModal?.mode === 'create' ? 'Đã thêm tài khoản mới thành công.' : 'Đã cập nhật thông tin tài khoản.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const deleteUserMut = useMutation({
    mutationFn: (id: number) => api.deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      notify('Đã xóa tài khoản khỏi hệ thống.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const toggleUserMut = useMutation({
    mutationFn: (id: number) => api.toggleUserActive(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      notify('Đã cập nhật trạng thái hoạt động của tài khoản.');
    },
    onError: (e: Error) => notify(e.message, 'error'),
  });

  const openCreateUser = (defaultRole: UserRole = 'STAFF') => {
    setUserForm({
      fullName: '',
      email: '',
      phone: '',
      password: '',
      buildingBlock: '',
      apartmentCode: '',
      role: defaultRole,
      isActive: true,
    });
    setEditUserModal({ mode: 'create' });
  };

  const openEditUser = (u: UserDto) => {
    setUserForm({
      fullName: u.fullName,
      email: u.email || '',
      phone: u.phone,
      password: '',
      buildingBlock: u.buildingBlock || '',
      apartmentCode: u.apartmentCode || '',
      role: u.role,
      isActive: u.isActive,
    });
    setEditUserModal({ mode: 'edit', id: u.id });
  };

  const filteredUsers = (usersQ.data ?? []).filter((u) => {
    if (userRoleFilter && u.role !== userRoleFilter) return false;
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q) ||
      (u.apartmentCode || '').toLowerCase().includes(q)
    );
  });

  const tierStyle = (tier: string) => {
    if (tier === 'S') return 'bg-amber-400 text-navy-900 border-amber-500';
    if (tier === 'A') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (tier === 'B') return 'bg-sky-100 text-sky-800 border-sky-300';
    return 'bg-rose-100 text-rose-800 border-rose-300';
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium shadow flex items-center justify-between ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white'
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)} className="text-xs underline ml-4">Đóng</button>
        </div>
      )}

      {/* TAB 1: DASHBOARD & BÁO CÁO THU NHẬP */}
      {activeTab === 'dashboard' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Báo Cáo Thu Nhập &amp; Tổng Quan Hệ Thống (Admin)</h1>
              <p className="text-sm text-slate-500">
                Theo dõi thu nhập chi tiết, đơn hàng vào/ra, yêu cầu xử lý khẩn &amp; tỷ lệ lấp đầy kho
              </p>
            </div>
            <button
              onClick={() => summaryQ.refetch()}
              className="inline-flex items-center gap-1.5 text-sm bg-white border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" /> Làm mới
            </button>
          </div>

          {summaryQ.data && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Đơn Đang Xử Lý / Lưu Kho</span>
                    <span className="text-emerald-600 font-semibold">+{summaryQ.data.newOrdersToday} hôm nay</span>
                  </div>
                  <div className="text-3xl font-bold text-slate-900 mt-2">{summaryQ.data.activeStoredOrders} đơn</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Giao tận cửa chờ xử lý: <strong>{summaryQ.data.homeDeliveryPendingCount}</strong> • Kho: {summaryQ.data.occupancyPercentage}%
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Yêu Cầu Xử Lý Khẩn</span>
                    <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-semibold">Cần Admin duyệt</span>
                  </div>
                  <div className="text-3xl font-bold text-amber-600 mt-2 flex items-center gap-2">
                    {summaryQ.data.pendingUrgentRequestsCount} chờ duyệt
                    {summaryQ.data.pendingUrgentRequestsCount > 0 && <AlertTriangle className="w-6 h-6" />}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Giao gấp, hàng lạnh, miễn giảm phí</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Tổng Thu Nhập Phí</span>
                    <span className="text-emerald-600 font-semibold">Hôm nay: {formatVnd(summaryQ.data.todayRevenue)}</span>
                  </div>
                  <div className="text-3xl font-bold text-navy-900 mt-2">
                    {formatVnd(summaryQ.data.incomeBreakdown.totalRevenue)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Từ {summaryQ.data.incomeBreakdown.totalPaidInvoices} hóa đơn đã thu tiền
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Cảnh Báo Quá Hạn</span>
                    <span className="bg-rose-50 text-rose-600 px-2 py-0.5 rounded-full font-semibold">Tự động quét</span>
                  </div>
                  <div className="text-3xl font-bold text-rose-600 mt-2 flex items-center gap-2">
                    {summaryQ.data.overdueOrdersCount} đơn quá hạn
                    {summaryQ.data.overdueOrdersCount > 0 && <ShieldAlert className="w-6 h-6" />}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Lịch hẹn hôm nay: {summaryQ.data.todayAppointmentsTotal}</div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-3">
                  Cơ Cấu Báo Cáo Thu Nhập Chi Tiết
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 border">
                    <div className="text-xs text-slate-500">Phí giữ hộ cơ bản</div>
                    <div className="font-bold text-slate-900 mt-1">{formatVnd(summaryQ.data.incomeBreakdown.baseFeeTotal)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border">
                    <div className="text-xs text-slate-500">Phí lưu kho qua đêm</div>
                    <div className="font-bold text-navy-900 mt-1">{formatVnd(summaryQ.data.incomeBreakdown.storageFeeTotal)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-50 border border-purple-100">
                    <div className="text-xs text-purple-700">Phí giao tận cửa</div>
                    <div className="font-bold text-purple-900 mt-1">{formatVnd(summaryQ.data.incomeBreakdown.doorDeliveryFeeTotal)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                    <div className="text-xs text-rose-700">Phí phạt quá hạn</div>
                    <div className="font-bold text-rose-700 mt-1">{formatVnd(summaryQ.data.incomeBreakdown.lateFeeTotal)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border">
                    <div className="text-xs text-slate-500">Phụ phí khác</div>
                    <div className="font-bold text-slate-900 mt-1">{formatVnd(summaryQ.data.incomeBreakdown.extraFeeTotal)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                    <div className="text-xs text-amber-800">Đối soát hoàn COD</div>
                    <div className="font-bold text-amber-900 mt-1">{formatVnd(summaryQ.data.incomeBreakdown.codReimbursedTotal)}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-2">
                    Biểu Đồ Doanh Thu 7 Ngày Gần Nhất
                  </h2>
                  <RevenueChart data={summaryQ.data.weeklyRevenueChart} />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">
                    Khung Giờ Hẹn Hôm Nay (Time Slots)
                  </h2>
                  <div className="space-y-4">
                    {summaryQ.data.todayTimeSlots.map((slot) => {
                      const pct = slot.maxCapacity > 0 ? Math.min(100, Math.round((slot.bookedCount / slot.maxCapacity) * 100)) : 0;
                      return (
                        <div key={slot.slotId}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-slate-800">{slot.slotLabel}</span>
                            <span className={`text-xs font-semibold ${slot.isFull ? 'text-rose-600' : 'text-slate-600'}`}>
                              {slot.bookedCount}/{slot.maxCapacity} {slot.isFull ? '• ĐẦY' : '• Còn chỗ'}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                            <div className={`h-full rounded-full ${slot.isFull ? 'bg-amber-500' : 'bg-navy-800'}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">
                    Đơn Hàng Gần Đây &amp; Nhân Viên Chịu Trách Nhiệm
                  </h2>
                  <div className="max-h-[380px] overflow-auto border border-slate-100 rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 sticky top-0 z-10">
                        <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                          <th className="p-2.5">Mã đơn</th>
                          <th className="p-2.5">Cư dân / Căn hộ</th>
                          <th className="p-2.5">NV phụ trách</th>
                          <th className="p-2.5">Tạm tính</th>
                          <th className="p-2.5">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {summaryQ.data.recentActionableOrders.map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50">
                            <td className="p-2.5 font-semibold text-navy-900">{o.orderCode}</td>
                            <td className="p-2.5">
                              <div className="font-medium text-slate-800">{o.recipientName}</div>
                              <div className="text-xs text-slate-500">{o.apartmentCode} • {o.recipientPhone}</div>
                            </td>
                            <td className="p-2.5 text-xs font-semibold text-sky-800">
                              {o.assignedStaffName || 'Chưa phân công'}
                            </td>
                            <td className="p-2.5 font-semibold">{formatVnd(o.estimatedFee.totalAmount)}</td>
                            <td className="p-2.5"><StatusBadge status={o.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">
                    Tỷ Lệ Khu Vực Kho
                  </h2>
                  <div className="space-y-5">
                    {summaryQ.data.zoneOccupancies.map((z, idx) => {
                      const barColor = idx === 0 ? 'bg-blue-500' : idx === 1 ? 'bg-amber-400' : 'bg-rose-400';
                      return (
                        <div key={z.zoneName}>
                          <div className="flex items-center justify-between text-sm mb-1.5">
                            <span className="font-semibold text-slate-800">{z.zoneName}</span>
                            <span className="text-xs text-slate-600 font-semibold">
                              {z.percentage}% ({z.occupied}/{z.total})
                            </span>
                          </div>
                          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${z.percentage}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 2: DUYỆT YÊU CẦU KHẨN */}
      {activeTab === 'urgent' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Duyệt Yêu Cầu Xử Lý Khẩn</h1>
            <p className="text-sm text-slate-500">
              Admin phê duyệt hoặc từ chối yêu cầu giao gấp tận cửa, ưu tiên hàng lạnh/dễ vỡ hoặc miễn giảm phí phạt
            </p>
          </div>
          <div className="space-y-3">
            {urgentQ.data?.length === 0 && (
              <div className="bg-white rounded-xl border p-6 text-center text-sm text-slate-500">
                Hiện không có yêu cầu xử lý khẩn nào.
              </div>
            )}
            {urgentQ.data?.map((u) => (
              <div key={u.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy-900">{u.orderCode}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 font-mono text-slate-700">{u.requestType}</span>
                      <StatusBadge status={u.status} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Người gửi: <strong>{u.requestedByName}</strong> ({u.requestedByRole}) • Cư dân: {u.recipientName} ({u.apartmentCode}) • {new Date(u.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                </div>

                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 text-sm text-slate-800">
                  {u.reason}
                </div>

                {u.status === 'PENDING' ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      className="flex-1 min-w-[220px] border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      placeholder="Ghi chú chỉ đạo của Admin (tùy chọn)..."
                      value={adminNotes[u.id] || ''}
                      onChange={(e) => setAdminNotes({ ...adminNotes, [u.id]: e.target.value })}
                    />
                    <button
                      onClick={() => reviewUrgentMut.mutate({ id: u.id, approve: true })}
                      disabled={reviewUrgentMut.isPending}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" /> Duyệt xử lý khẩn
                    </button>
                    <button
                      onClick={() => reviewUrgentMut.mutate({ id: u.id, approve: false })}
                      disabled={reviewUrgentMut.isPending}
                      className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
                    >
                      <X className="w-4 h-4" /> Từ chối
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border">
                    Đã xử lý bởi <strong>{u.handledByAdminName}</strong>: {u.adminNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: NHÂN VIÊN & CÔNG VIỆC PHỤ TRÁCH */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Danh Sách Nhân Viên &amp; Công Việc Phụ Trách</h1>
            <p className="text-sm text-slate-500">
              Theo dõi mức độ phân phối đều đơn online, số đơn mỗi nhân viên đang chịu trách nhiệm và lượt nhập/xuất đã thực hiện
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {staffWorkloadQ.data?.map((s) => {
              const isExpanded = expandedStaffId === s.staffId;
              return (
                <div key={s.staffId} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-navy-900 text-white flex items-center justify-center font-bold">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{s.fullName}</div>
                        <div className="text-xs text-slate-500">{s.email} • {s.phone}</div>
                      </div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {s.isActive ? 'Đang trực' : 'Tạm khóa'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center text-xs">
                    <div className="bg-blue-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-navy-900">{s.activeAssignedCount}</div>
                      <div className="text-slate-600">Đang phụ trách</div>
                    </div>
                    <div className="bg-amber-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-amber-700">{s.pendingDropOffCount}</div>
                      <div className="text-slate-600">Chờ nhận</div>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-purple-700">{s.homeDeliveryTasksCount}</div>
                      <div className="text-slate-600">Giao tận cửa</div>
                    </div>
                    <div className="bg-emerald-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-emerald-700">{s.inboundMovementsCount}</div>
                      <div className="text-slate-600">Lượt vào</div>
                    </div>
                    <div className="bg-slate-100 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-slate-800">{s.outboundMovementsCount}</div>
                      <div className="text-slate-600">Lượt ra</div>
                    </div>
                  </div>

                  <div>
                    <button
                      onClick={() => setExpandedStaffId(isExpanded ? null : s.staffId)}
                      className="text-xs font-bold text-navy-800 hover:underline"
                    >
                      {isExpanded ? 'Ẩn danh sách đơn phụ trách' : `Xem chi tiết ${s.assignedOrders.length} đơn nhân viên này phụ trách →`}
                    </button>

                    {isExpanded && (
                      <div className="mt-3 border-t pt-3 space-y-2">
                        {s.assignedOrders.length === 0 ? (
                          <div className="text-xs text-slate-500">Chưa có đơn hàng nào được gán.</div>
                        ) : (
                          s.assignedOrders.map((ord) => (
                            <div key={ord.orderId} className="flex items-center justify-between gap-2 text-xs bg-slate-50 rounded-lg p-2.5 border">
                              <div>
                                <div className="font-bold text-navy-900">
                                  {ord.orderCode} • {ord.recipientName} ({ord.apartmentCode})
                                </div>
                                <div className="text-slate-500 mt-0.5">
                                  Kệ: <strong className="font-mono">{ord.locationCode || 'Chưa xếp'}</strong> •{' '}
                                  {ord.deliveryMode === 'HOME_DELIVERY' ? 'Giao tận cửa' : 'Lấy tại quầy'}
                                </div>
                              </div>
                              <StatusBadge status={ord.status} />
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB MỚI: XẾP LOẠI NHÂN VIÊN (S / A / B / C) */}
      {activeTab === 'ranking' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-6 h-6 text-amber-500" /> Xếp Loại Hiệu Suất Nhân Viên
              </h1>
              <p className="text-sm text-slate-500">
                Đánh giá tự động dựa trên tổng số đơn nhận, tỷ lệ hoàn thành đơn, điểm sao từ khách hàng và số lượng phản ánh
              </p>
            </div>
            <button
              onClick={() => rankingsQ.refetch()}
              className="inline-flex items-center gap-1.5 text-sm bg-white border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" /> Cập nhật xếp hạng
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <div className="font-extrabold text-amber-900">Hạng S — Xuất sắc</div>
              <div className="text-amber-800 mt-0.5">Hoàn thành ≥ 80%, Sao ≥ 4.5, 0 phản ánh</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              <div className="font-extrabold text-emerald-900">Hạng A — Tốt</div>
              <div className="text-emerald-800 mt-0.5">Hoàn thành ≥ 60%, Sao ≥ 4.0</div>
            </div>
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
              <div className="font-extrabold text-sky-900">Hạng B — Khá</div>
              <div className="text-sky-800 mt-0.5">Hoàn thành ≥ 40%, Phản ánh ≤ 1</div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
              <div className="font-extrabold text-rose-900">Hạng C — Cần cải thiện</div>
              <div className="text-rose-800 mt-0.5">Tỷ lệ hoàn thành thấp hoặc nhiều phản ánh</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3.5">Xếp loại</th>
                  <th className="p-3.5">Nhân viên</th>
                  <th className="p-3.5 text-center">Tổng đơn nhận</th>
                  <th className="p-3.5 text-center">Đơn hoàn thành</th>
                  <th className="p-3.5">Tỷ lệ hoàn thành</th>
                  <th className="p-3.5 text-center">Đánh giá KH</th>
                  <th className="p-3.5 text-center">Phản ánh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankingsQ.data?.map((r) => (
                  <tr key={r.staffId} className="hover:bg-slate-50">
                    <td className="p-3.5">
                      <span className={`inline-flex items-center justify-center w-9 h-9 rounded-xl font-black text-base border ${tierStyle(r.rankTier)}`}>
                        {r.rankTier}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{r.fullName}</div>
                      <div className="text-xs text-slate-500">{r.email} • {r.phone}</div>
                    </td>
                    <td className="p-3.5 text-center font-bold text-slate-800">{r.totalOrders}</td>
                    <td className="p-3.5 text-center font-bold text-emerald-700">{r.completedOrders}</td>
                    <td className="p-3.5 min-w-[160px]">
                      <div className="flex items-center justify-between text-xs font-semibold mb-1">
                        <span>{r.completionRate}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            r.completionRate >= 80 ? 'bg-emerald-500' : r.completionRate >= 50 ? 'bg-sky-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, r.completionRate)}%` }}
                        />
                      </div>
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="inline-flex items-center gap-1 font-bold text-amber-600">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                        {r.averageRating.toFixed(1)}
                      </div>
                      <div className="text-[11px] text-slate-500">({r.totalReviews} lượt)</div>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${r.complaintCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                        {r.complaintCount} phản ánh
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB MỚI: ĐÁNH GIÁ & PHẢN ÁNH TỪ KHÁCH HÀNG */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <MessageSquareWarning className="w-6 h-6 text-rose-500" /> Đánh Giá &amp; Phản Ánh Từ Khách Hàng
              </h1>
              <p className="text-sm text-slate-500">
                Theo dõi đánh giá sao dịch vụ và tiếp nhận xử lý phản ánh/khiếu nại về nhân viên phụ trách đơn
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setReviewFilter('')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${reviewFilter === '' ? 'bg-navy-900 text-white' : 'bg-white border text-slate-700'}`}>
                Tất cả
              </button>
              <button onClick={() => setReviewFilter('RATING')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${reviewFilter === 'RATING' ? 'bg-amber-500 text-white' : 'bg-white border text-slate-700'}`}>
                Đánh giá sao
              </button>
              <button onClick={() => setReviewFilter('COMPLAINT')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${reviewFilter === 'COMPLAINT' ? 'bg-rose-600 text-white' : 'bg-white border text-slate-700'}`}>
                Phản ánh / Khiếu nại
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {reviewsQ.data?.length === 0 && (
              <div className="bg-white rounded-2xl border p-8 text-center text-sm text-slate-500">
                Chưa có đánh giá hoặc phản ánh nào trong bộ lọc này.
              </div>
            )}
            {reviewsQ.data?.map((rv) => (
              <div
                key={rv.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm space-y-3 ${
                  rv.feedbackType === 'COMPLAINT' && !rv.isResolved ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={rv.feedbackType} />
                      <span className="font-bold text-navy-900">{rv.orderCode}</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold text-xs">
                        {'★'.repeat(rv.rating)}{'☆'.repeat(5 - rv.rating)} ({rv.rating}/5)
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${rv.isResolved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {rv.isResolved ? 'Đã xử lý' : 'Chưa phản hồi'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Khách hàng: <strong>{rv.customerName}</strong> ({rv.customerPhone}) • Nhân viên phụ trách: <strong className="text-sky-800">{rv.staffName}</strong> • {new Date(rv.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-800">
                  “{rv.comment}”
                </div>

                {rv.adminReply ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
                    <strong>Phản hồi từ Admin:</strong> {rv.adminReply}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      className="flex-1 min-w-[240px] border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      placeholder="Nhập phản hồi của Admin gửi khách hàng & nhân viên..."
                      value={replyTexts[rv.id] || ''}
                      onChange={(e) => setReplyTexts({ ...replyTexts, [rv.id]: e.target.value })}
                    />
                    <button
                      onClick={() => {
                        const text = (replyTexts[rv.id] || '').trim();
                        if (!text) return notify('Vui lòng nhập nội dung phản hồi.', 'error');
                        replyReviewMut.mutate({ id: rv.id, adminReply: text });
                      }}
                      disabled={replyReviewMut.isPending}
                      className="bg-navy-900 hover:bg-navy-800 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                    >
                      Gửi Phản Hồi &amp; Đóng
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: QUẢN LÝ NHÂN VIÊN & KHÁCH HÀNG ĐĂNG KÝ (THÊM / SỬA / XÓA / XEM CHI TIẾT) */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Quản Lý Nhân Viên &amp; Khách Hàng Đăng Ký</h1>
              <p className="text-sm text-slate-500">
                Thêm mới, chỉnh sửa, xóa, khóa/mở khóa và xem đầy đủ hồ sơ nhân viên &amp; cư dân đăng ký hệ thống
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => openCreateUser('STAFF')}
                className="bg-navy-900 hover:bg-navy-800 text-white px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm"
              >
                <UserPlus className="w-4 h-4" /> + Thêm Nhân Viên
              </button>
              <button
                onClick={() => openCreateUser('CUSTOMER')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> + Thêm Khách Hàng
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm"
                  placeholder="Tìm theo tên, email, SĐT hoặc căn hộ..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <div className="flex gap-1.5">
                {(['', 'STAFF', 'CUSTOMER', 'ADMIN'] as const).map((r) => (
                  <button
                    key={r || 'ALL'}
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      userRoleFilter === r ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {r === '' ? 'Tất cả' : r === 'STAFF' ? 'Nhân viên' : r === 'CUSTOMER' ? 'Khách hàng' : 'Admin'}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[calc(100vh-300px)] min-h-[340px] overflow-auto border border-slate-100 rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                  <tr>
                    <th className="p-3">Họ tên &amp; Email</th>
                    <th className="p-3">Số điện thoại</th>
                    <th className="p-3">Tòa / Căn hộ</th>
                    <th className="p-3">Vai trò</th>
                    <th className="p-3">Trạng thái</th>
                    <th className="p-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 && (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-500">Không tìm thấy tài khoản phù hợp.</td></tr>
                  )}
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{u.fullName}</div>
                        <div className="text-xs text-slate-500">{u.email || '—'}</div>
                      </td>
                      <td className="p-3 font-mono font-medium">{u.phone}</td>
                      <td className="p-3 text-xs text-slate-600">
                        {[u.buildingBlock, u.apartmentCode].filter(Boolean).join(' - ') || '—'}
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          u.role === 'ADMIN' ? 'bg-amber-100 text-amber-900' :
                          u.role === 'STAFF' ? 'bg-sky-100 text-sky-900' : 'bg-emerald-100 text-emerald-900'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                          {u.isActive ? 'Hoạt động' : 'Đang khóa'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setViewUser(u)}
                            className="p-1.5 rounded-lg border text-slate-600 hover:bg-slate-100"
                            title="Xem hồ sơ chi tiết"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditUser(u)}
                            className="p-1.5 rounded-lg border text-sky-700 hover:bg-sky-50"
                            title="Chỉnh sửa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleUserMut.mutate(u.id)}
                            className="px-2 py-1 rounded-lg border text-xs font-semibold text-navy-800 hover:bg-slate-100"
                          >
                            {u.isActive ? 'Khóa' : 'Mở'}
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`Xác nhận xóa vĩnh viễn tài khoản "${u.fullName}"?`)) {
                                deleteUserMut.mutate(u.id);
                              }
                            }}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Xóa tài khoản"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SỔ NHẬP / XUẤT KHO */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Sổ Ghi Nhận Nhập / Xuất Kho (Đơn Vào &amp; Ra)</h1>
            <p className="text-sm text-slate-500">
              Mọi đơn hàng khi nhập kho từ shipper hoặc xuất kho (tại quầy / giao tận cửa) đều tự động lưu dấu nhân viên thực hiện
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 max-h-[calc(100vh-220px)] min-h-[360px] overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr>
                  <th className="p-3">Thời gian</th>
                  <th className="p-3">Loại giao dịch</th>
                  <th className="p-3">Mã đơn / Căn hộ</th>
                  <th className="p-3">Kệ</th>
                  <th className="p-3">NV thực hiện</th>
                  <th className="p-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {movementsQ.data?.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="p-3 text-xs text-slate-500 whitespace-nowrap">{new Date(m.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1">
                        {m.movementType === 'INBOUND' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5 text-purple-600" />
                        )}
                        <StatusBadge status={m.movementType} />
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-navy-900">{m.orderCode}</div>
                      <div className="text-xs text-slate-500">{m.recipientName} • {m.apartmentCode}</div>
                    </td>
                    <td className="p-3 font-mono text-xs font-semibold">{m.locationCode || '—'}</td>
                    <td className="p-3 font-medium">{m.handledByStaffName}</td>
                    <td className="p-3 text-slate-600 text-xs">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: QUẢN LÝ KHO & KỆ (CÓ TẦNG) */}
      {activeTab === 'locations' && (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Quản Lý Sơ Đồ Kệ Kho (Khu &amp; Tầng)</h1>
          <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-5 gap-3">
            <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Mã kệ (VD: A05-T1)" value={newLoc.locationCode} onChange={(e) => setNewLoc({ ...newLoc, locationCode: e.target.value })} />
            <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Tên khu vực" value={newLoc.zoneName} onChange={(e) => setNewLoc({ ...newLoc, zoneName: e.target.value })} />
            <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Tầng (VD: Tầng 1)" value={newLoc.floor} onChange={(e) => setNewLoc({ ...newLoc, floor: e.target.value })} />
            <input type="number" className="border rounded-lg px-3 py-2 text-sm" placeholder="Tải trọng (kg)" value={newLoc.maxWeightKg} onChange={(e) => setNewLoc({ ...newLoc, maxWeightKg: Number(e.target.value) })} />
            <button onClick={() => createLocMut.mutate()} disabled={!newLoc.locationCode || createLocMut.isPending} className="bg-navy-900 text-white rounded-lg px-4 py-2 text-sm font-semibold inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Thêm kệ
            </button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 max-h-[calc(100vh-260px)] min-h-[320px] overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr><th className="p-3">Mã kệ</th><th className="p-3">Khu vực</th><th className="p-3">Tầng</th><th className="p-3">Tải trọng</th><th className="p-3">Trạng thái</th></tr>
              </thead>
              <tbody className="divide-y">
                {locationsQ.data?.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3 font-mono font-bold text-navy-900">{l.locationCode}</td>
                    <td className="p-3">{l.zoneName}</td>
                    <td className="p-3 font-semibold text-sky-800">{l.floor || 'Tầng 1'}</td>
                    <td className="p-3">{l.maxWeightKg} kg</td>
                    <td className="p-3"><StatusBadge status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pricing' && (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Cấu Hình Bảng Giá</h1>
          <div className="bg-white p-4 rounded-xl border grid grid-cols-1 md:grid-cols-6 gap-3">
            <input className="border rounded-lg px-3 py-2 text-sm md:col-span-2" placeholder="Tên gói cước" value={newRule.ruleName} onChange={(e) => setNewRule({ ...newRule, ruleName: e.target.value })} />
            <input type="number" className="border rounded-lg px-3 py-2 text-sm" placeholder="Phí giữ ngày" value={newRule.baseHandlingFee} onChange={(e) => setNewRule({ ...newRule, baseHandlingFee: Number(e.target.value) })} />
            <input type="number" className="border rounded-lg px-3 py-2 text-sm" placeholder="Lưu/ngày" value={newRule.dailyRate} onChange={(e) => setNewRule({ ...newRule, dailyRate: Number(e.target.value) })} />
            <input type="number" className="border rounded-lg px-3 py-2 text-sm" placeholder="Giờ miễn lưu" value={newRule.freeGraceHours} onChange={(e) => setNewRule({ ...newRule, freeGraceHours: Number(e.target.value) })} />
            <button onClick={() => createRuleMut.mutate()} disabled={!newRule.ruleName} className="bg-navy-900 text-white rounded-lg px-4 py-2 text-sm font-semibold">+ Thêm</button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 max-h-[calc(100vh-260px)] min-h-[320px] overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr><th className="p-3">Gói cước</th><th className="p-3">Phí giữ ngày</th><th className="p-3">Miễn lưu đêm</th><th className="p-3">Lưu/ngày</th><th className="p-3">Phạt quá hạn</th></tr>
              </thead>
              <tbody className="divide-y">
                {pricingQ.data?.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-semibold">{r.ruleName}</td>
                    <td className="p-3 text-emerald-700 font-semibold">{formatVnd(r.baseHandlingFee)}</td>
                    <td className="p-3">{r.freeGraceHours} giờ</td>
                    <td className="p-3">{formatVnd(r.dailyRate)}</td>
                    <td className="p-3 text-rose-600">{formatVnd(r.lateFeePerDay)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Khung Giờ Hẹn (Time Slots)</h1>
          <div className="bg-white p-4 rounded-xl border grid grid-cols-1 md:grid-cols-5 gap-3">
            <input className="border rounded-lg px-3 py-2 text-sm md:col-span-2" placeholder="Nhãn khung giờ" value={newSlot.slotLabel} onChange={(e) => setNewSlot({ ...newSlot, slotLabel: e.target.value })} />
            <input type="time" className="border rounded-lg px-3 py-2 text-sm" value={newSlot.startTime} onChange={(e) => setNewSlot({ ...newSlot, startTime: e.target.value })} />
            <input type="time" className="border rounded-lg px-3 py-2 text-sm" value={newSlot.endTime} onChange={(e) => setNewSlot({ ...newSlot, endTime: e.target.value })} />
            <button onClick={() => createSlotMut.mutate()} disabled={!newSlot.slotLabel} className="bg-navy-900 text-white rounded-lg px-4 py-2 text-sm font-semibold">+ Thêm Slot</button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 max-h-[calc(100vh-260px)] min-h-[320px] overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr><th className="p-3">Khung giờ</th><th className="p-3">Bắt đầu</th><th className="p-3">Kết thúc</th><th className="p-3">Sức chứa</th></tr>
              </thead>
              <tbody className="divide-y">
                {slotsQ.data?.map((s) => (
                  <tr key={s.id}>
                    <td className="p-3 font-semibold">{s.slotLabel}</td>
                    <td className="p-3 font-mono">{s.startTime}</td>
                    <td className="p-3 font-mono">{s.endTime}</td>
                    <td className="p-3 font-semibold">{s.maxCapacity} lượt</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'invoices' && (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Hóa Đơn &amp; Đối Soát Thu Phí</h1>
          <div className="bg-white rounded-xl border border-slate-200 max-h-[calc(100vh-220px)] min-h-[360px] overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr><th className="p-3">Mã HĐ</th><th className="p-3">Đơn</th><th className="p-3">Giữ hộ</th><th className="p-3">Lưu kho</th><th className="p-3">Giao tận cửa</th><th className="p-3">Phạt</th><th className="p-3">Hoàn COD</th><th className="p-3">Tổng thu</th></tr>
              </thead>
              <tbody className="divide-y">
                {invoicesQ.data?.map((inv) => (
                  <tr key={inv.id}>
                    <td className="p-3 font-mono font-semibold">{inv.invoiceCode}</td>
                    <td className="p-3">{inv.orderCode}</td>
                    <td className="p-3">{formatVnd(inv.baseFee)}</td>
                    <td className="p-3">{formatVnd(inv.storageFee)}</td>
                    <td className="p-3 text-purple-700">{formatVnd(inv.doorDeliveryFee)}</td>
                    <td className="p-3 text-rose-600">{formatVnd(inv.lateFee)}</td>
                    <td className="p-3">{formatVnd(inv.codReimbursement)}</td>
                    <td className="p-3 font-bold text-navy-900">{formatVnd(inv.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-slate-900">Nhật Ký Hệ Thống (Audit Logs)</h1>
            <span className="text-xs text-slate-500">Hiển thị {logsQ.data?.length ?? 0} bản ghi</span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 max-h-[calc(100vh-220px)] min-h-[360px] overflow-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr><th className="p-3">Thời gian</th><th className="p-3">Mã đơn</th><th className="p-3">Người thao tác</th><th className="p-3">Trạng thái</th><th className="p-3">Chi tiết</th></tr>
              </thead>
              <tbody className="divide-y">
                {logsQ.data?.map((log) => (
                  <tr key={log.id}>
                    <td className="p-3 text-xs text-slate-500">{new Date(log.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="p-3 font-semibold">{log.orderCode}</td>
                    <td className="p-3">{log.changedByName}</td>
                    <td className="p-3 text-xs font-mono">{log.fromStatus || 'NEW'} → <strong>{log.toStatus}</strong></td>
                    <td className="p-3 text-slate-600">{log.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL XEM HỒ SƠ CHI TIẾT NHÂN VIÊN / KHÁCH HÀNG */}
      {viewUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-slate-900">Hồ Sơ Chi Tiết Tài Khoản</h2>
              <button onClick={() => setViewUser(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Họ và tên:</span><strong className="text-slate-900">{viewUser.fullName}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Vai trò:</span><strong className="text-navy-900">{viewUser.role}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Email:</span><span>{viewUser.email || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Số điện thoại:</span><span className="font-mono font-semibold">{viewUser.phone}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Tòa nhà:</span><span>{viewUser.buildingBlock || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Căn hộ:</span><span>{viewUser.apartmentCode || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Trạng thái:</span><strong>{viewUser.isActive ? 'Đang hoạt động' : 'Đã khóa'}</strong></div>
              {viewUser.createdAt && (
                <div className="flex justify-between"><span className="text-slate-500">Ngày đăng ký:</span><span>{new Date(viewUser.createdAt).toLocaleString('vi-VN')}</span></div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => { const u = viewUser; setViewUser(null); openEditUser(u); }} className="bg-navy-900 text-white px-4 py-2 rounded-lg text-sm font-semibold">
                Chỉnh sửa
              </button>
              <button onClick={() => setViewUser(null)} className="px-4 py-2 rounded-lg border text-sm">Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA NHÂN VIÊN & KHÁCH HÀNG */}
      {editUserModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editUserModal.mode === 'create' ? 'Thêm Tài Khoản Mới' : 'Chỉnh Sửa Thông Tin Tài Khoản'}
              </h2>
              <button onClick={() => setEditUserModal(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Họ tên *</label>
                <input className="w-full border rounded-lg px-3 py-2" value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Vai trò *</label>
                <select className="w-full border rounded-lg px-3 py-2 bg-white" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value as UserRole })}>
                  <option value="STAFF">Nhân viên (STAFF)</option>
                  <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
                  <option value="ADMIN">Quản trị viên (ADMIN)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
                <input type="email" className="w-full border rounded-lg px-3 py-2" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Số điện thoại *</label>
                <input className="w-full border rounded-lg px-3 py-2" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tòa nhà / Khu</label>
                <input className="w-full border rounded-lg px-3 py-2" placeholder="S1.02" value={userForm.buildingBlock} onChange={(e) => setUserForm({ ...userForm, buildingBlock: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Căn hộ</label>
                <input className="w-full border rounded-lg px-3 py-2" placeholder="1205" value={userForm.apartmentCode} onChange={(e) => setUserForm({ ...userForm, apartmentCode: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Mật khẩu {editUserModal.mode === 'create' ? '(để trống sẽ dùng mặc định Demo@123)' : '(để trống nếu không đổi)'}
                </label>
                <input type="password" className="w-full border rounded-lg px-3 py-2" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={userForm.isActive} onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })} />
              Kích hoạt tài khoản
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditUserModal(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button
                onClick={() => saveUserMut.mutate()}
                disabled={!userForm.fullName.trim() || !userForm.email.trim() || !userForm.phone.trim() || saveUserMut.isPending}
                className="bg-navy-900 hover:bg-navy-800 text-white px-5 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {saveUserMut.isPending ? 'Đang lưu...' : 'Lưu Thông Tin'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
