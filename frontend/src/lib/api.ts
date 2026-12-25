import type {
  AppointmentSummaryDto,
  AuthResponse,
  DashboardSummaryDto,
  FeedbackType,
  FeeBreakdownDto,
  InvoiceDto,
  OrderStatusLogDto,
  PricingRuleDto,
  StaffRankingDto,
  StaffReviewDto,
  StaffWorkloadDto,
  StorageLocationDto,
  StorageOrderDto,
  TimeSlotAvailabilityDto,
  TimeSlotDto,
  UrgentRequestViewDto,
  UserDto,
  UserRole,
  WarehouseMovementDto,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'logiware_v2_token';
const USER_KEY = 'logiware_v2_user';

export function getSavedAuth(): AuthResponse | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return null;
  try {
    return { accessToken: token, user: JSON.parse(rawUser) };
  } catch {
    return null;
  }
}

export function saveAuth(auth: AuthResponse) {
  localStorage.setItem(TOKEN_KEY, auth.accessToken);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    let msg = `Lỗi API (${res.status})`;
    try {
      const errData = await res.json();
      if (errData.errors && typeof errData.errors === 'object') {
        const flat = Object.values(errData.errors).flat().filter(Boolean);
        if (flat.length > 0) msg = String(flat[0]);
      } else if (errData.message) {
        msg = errData.message;
      } else if (errData.title) {
        msg = errData.title;
      }
    } catch {
      if (res.status === 429) {
        msg = 'Bạn thao tác quá nhanh. Vui lòng thử lại sau 1 phút.';
      }
    }
    throw new Error(msg);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Auth
  login: (email: string, password: string, expectedRole: UserRole) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, expectedRole }),
    }),
  register: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    buildingBlock?: string;
    apartmentCode?: string;
  }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request<UserDto>('/auth/me'),

  // Public
  getPublicPricingRules: () => request<PricingRuleDto[]>('/public/pricing-rules'),
  getSlotAvailability: (date?: string) =>
    request<TimeSlotAvailabilityDto[]>(`/time-slots/availability${date ? `?date=${date}` : ''}`),

  // Customer
  getMyOrders: () => request<StorageOrderDto[]>('/orders/my'),
  getMyInvoices: () => request<InvoiceDto[]>('/orders/my/invoices'),
  createOnlineOrder: (payload: unknown, idempotencyKey?: string) =>
    request<StorageOrderDto>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    }),
  schedulePickup: (orderId: number, payload: { slotId: number; appointmentDate: string; note?: string }) =>
    request<StorageOrderDto>(`/orders/${orderId}/schedule-pickup`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  requestHomeDelivery: (
    orderId: number,
    payload: {
      deliveryAddress: string;
      deliveryTimeWindow?: string;
      isUrgent: boolean;
      urgentReason?: string;
      note?: string;
    }
  ) =>
    request<StorageOrderDto>(`/orders/${orderId}/request-home-delivery`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cancelOrder: (orderId: number) =>
    request<StorageOrderDto>(`/orders/${orderId}/cancel`, { method: 'PATCH' }),
  createUrgentRequest: (payload: { orderId: number; requestType: string; reason: string }) =>
    request<UrgentRequestViewDto>('/urgent-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createReview: (payload: { orderId: number; rating: number; feedbackType: FeedbackType; comment: string }) =>
    request<StaffReviewDto>('/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMyReviews: () => request<StaffReviewDto[]>('/reviews/my'),

  // Staff
  searchStaffOrders: (q?: string, status?: string, mineOnly = false) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (mineOnly) params.set('mineOnly', 'true');
    const qs = params.toString();
    return request<StorageOrderDto[]>(`/staff/orders${qs ? `?${qs}` : ''}`);
  },
  getAvailableLocations: () => request<StorageLocationDto[]>('/staff/locations/available'),
  getStaffAppointments: (date?: string, type?: string) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (type) params.set('type', type);
    const qs = params.toString();
    return request<AppointmentSummaryDto[]>(`/staff/appointments${qs ? `?${qs}` : ''}`);
  },
  walkInCheckIn: (payload: unknown) =>
    request<StorageOrderDto>('/staff/orders/walk-in-check-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  staffCheckInOnlineOrder: (orderId: number, payload: unknown) =>
    request<StorageOrderDto>(`/staff/orders/${orderId}/check-in`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  claimOrder: (orderId: number) =>
    request<StorageOrderDto>(`/staff/orders/${orderId}/claim`, { method: 'POST' }),
  startHomeDelivery: (orderId: number) =>
    request<StorageOrderDto>(`/staff/orders/${orderId}/start-delivery`, { method: 'POST' }),
  rejectHighCod: (orderId: number, payload: { reason: string }) =>
    request<StorageOrderDto>(`/staff/orders/${orderId}/reject-high-cod`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  requestReschedule: (orderId: number, payload: { newExpectedDate: string; reason: string }) =>
    request<StorageOrderDto>(`/staff/orders/${orderId}/request-reschedule`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  previewInvoice: (orderId: number, extraFee = 0) =>
    request<FeeBreakdownDto>(`/staff/orders/${orderId}/preview-invoice?extraFee=${extraFee}`),
  staffCheckOut: (
    orderId: number,
    payload: { pickupPin: string; extraFee: number; paymentMethod: string; staffNote?: string }
  ) =>
    request<StorageOrderDto>(`/staff/orders/${orderId}/check-out`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getStaffMovements: (mineOnly = false) =>
    request<WarehouseMovementDto[]>(`/staff/movements${mineOnly ? '?mineOnly=true' : ''}`),
  getAllInvoices: () => request<InvoiceDto[]>('/staff/invoices'),

  // Admin
  getDashboardSummary: () => request<DashboardSummaryDto>('/admin/dashboard/summary'),
  getUrgentRequests: (status?: string) =>
    request<UrgentRequestViewDto[]>(`/admin/urgent-requests${status ? `?status=${status}` : ''}`),
  reviewUrgentRequest: (id: number, payload: { approve: boolean; adminNote?: string }) =>
    request<UrgentRequestViewDto>(`/admin/urgent-requests/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getStaffWorkloads: () => request<StaffWorkloadDto[]>('/admin/staff-workloads'),
  getStaffRankings: () => request<StaffRankingDto[]>('/admin/staff-rankings'),
  getAdminReviews: (type?: FeedbackType) =>
    request<StaffReviewDto[]>(`/admin/reviews${type ? `?type=${type}` : ''}`),
  replyReview: (id: number, payload: { adminReply: string; isResolved: boolean }) =>
    request<StaffReviewDto>(`/admin/reviews/${id}/reply`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAdminMovements: (staffId?: number) =>
    request<WarehouseMovementDto[]>(`/admin/movements${staffId ? `?staffId=${staffId}` : ''}`),
  getAdminPricingRules: () => request<PricingRuleDto[]>('/admin/pricing-rules'),
  createPricingRule: (payload: unknown) =>
    request<PricingRuleDto>('/admin/pricing-rules', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminLocations: () => request<StorageLocationDto[]>('/admin/locations'),
  createLocation: (payload: unknown) =>
    request<StorageLocationDto>('/admin/locations', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminTimeSlots: () => request<TimeSlotDto[]>('/admin/time-slots'),
  createTimeSlot: (payload: unknown) =>
    request<TimeSlotDto>('/admin/time-slots', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminUsers: () => request<UserDto[]>('/admin/users'),
  createUser: (payload: unknown) =>
    request<UserDto>('/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id: number, payload: unknown) =>
    request<UserDto>(`/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteUser: (id: number) =>
    request<void>(`/admin/users/${id}`, { method: 'DELETE' }),
  toggleUserActive: (id: number) =>
    request<UserDto>(`/admin/users/${id}/toggle-active`, { method: 'PATCH' }),
  getAuditLogs: (limit = 50) => request<OrderStatusLogDto[]>(`/admin/audit-logs?limit=${limit}`),
};

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} đ`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 10);
}
