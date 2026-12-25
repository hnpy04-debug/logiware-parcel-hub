import { useState } from 'react';
import { api } from '../lib/api';
import type { AuthResponse, UserRole } from '../types';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  Home,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  UserCheck,
  UserPlus,
} from 'lucide-react';

type PortalView = 'home' | 'customer-login' | 'customer-register' | 'internal-login';

export function LoginPage({ onSuccess }: { onSuccess: (auth: AuthResponse) => void }) {
  const [view, setView] = useState<PortalView>('home');
  const [internalRole, setInternalRole] = useState<'STAFF' | 'ADMIN'>('STAFF');

  // Form đăng nhập luôn để trống (không điền sẵn tài khoản / mật khẩu)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form đăng ký cư dân mới
  const [reg, setReg] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    buildingBlock: '',
    apartmentCode: '',
  });

  const switchView = (next: PortalView) => {
    setView(next);
    setEmail('');
    setPassword('');
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent, expectedRole: UserRole) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const auth = await api.login(email.trim(), password, expectedRole);
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const auth = await api.register({
        ...reg,
        fullName: reg.fullName.trim(),
        email: reg.email.trim(),
        phone: reg.phone.trim(),
        buildingBlock: reg.buildingBlock.trim() || undefined,
        apartmentCode: reg.apartmentCode.trim() || undefined,
      });
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  };

  // =========================================================================
  // 1. TRANG HOME GIỚI THIỆU LOGIWARE (DÀNH CHO KHÁCH HÀNG)
  // =========================================================================
  if (view === 'home') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {/* Header */}
        <header className="bg-white/90 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-navy-900 text-amber-400 flex items-center justify-center shadow-sm">
                <Box className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-navy-900 tracking-tight leading-none">LOGIWARE</div>
                <div className="text-[10px] font-semibold text-slate-500 mt-0.5">TRẠM GIỮ HỘ HÀNG CHUNG CƯ</div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => switchView('customer-login')}
                className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-navy-900 hover:bg-slate-100 transition"
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => switchView('customer-register')}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" /> Tạo tài khoản
              </button>
              <button
                type="button"
                onClick={() => switchView('internal-login')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 text-slate-600 hover:bg-slate-100 transition"
                title="Dành riêng cho Quản trị viên & Nhân viên kho"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-navy-900" /> Cổng nội bộ
              </button>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-slate-900 text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 border border-white/15 text-amber-300">
                <Sparkles className="w-3.5 h-3.5" /> Giải pháp nhận &amp; giữ hộ hàng shipper thông minh cho cư dân
              </span>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
                Đi làm an tâm — <span className="text-amber-400">LogiWare</span> nhận hộ &amp; giao tận cửa
              </h1>
              <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
                Không còn lo lỡ hẹn shipper giờ hành chính. Theo dõi chính xác kiện hàng đã đến kho chưa, đang nằm ở{' '}
                <strong className="text-white">tầng mấy, khu nào, kệ nào</strong>, nhân viên nào phụ trách và bấm giao tận cửa chỉ trong 1 chạm.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => switchView('customer-login')}
                  className="bg-amber-400 hover:bg-amber-300 text-navy-900 px-6 py-3.5 rounded-xl font-extrabold text-sm shadow-lg transition inline-flex items-center gap-2"
                >
                  Đăng Nhập Khách Hàng <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => switchView('customer-register')}
                  className="bg-white/10 hover:bg-white/20 border border-white/20 text-white px-6 py-3.5 rounded-xl font-bold text-sm transition inline-flex items-center gap-2"
                >
                  <UserPlus className="w-4 h-4" /> Tạo Tài Khoản Mới
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Miễn phí lưu 12 giờ đầu</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Xác thực PIN 6 số an toàn</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Hỗ trợ ứng hộ COD minh bạch</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur border border-white/15 rounded-3xl p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-bold text-white uppercase tracking-wider">Theo dõi kiện hàng thời gian thực</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">Hoạt động 07:00 – 21:00</span>
                </div>
                <div className="bg-slate-950/60 rounded-2xl p-4 space-y-3 border border-white/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-400 font-mono">WH-2026-PRO • SPX Express</div>
                      <div className="font-bold text-sm text-white mt-0.5">Kiện hàng Shopee — Đã đến kho</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">ĐANG LƯU KHO</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-white/5 rounded-xl p-2 border border-white/10">
                      <div className="text-[10px] text-slate-400">Tầng</div>
                      <div className="font-bold text-amber-300">Tầng 1</div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2 border border-white/10">
                      <div className="text-[10px] text-slate-400">Khu vực</div>
                      <div className="font-bold text-white">Khu A</div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2 border border-white/10">
                      <div className="text-[10px] text-slate-400">Mã kệ</div>
                      <div className="font-mono font-bold text-sky-300">A01-T1</div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 flex items-center justify-between pt-1">
                    <span>NV phụ trách: <strong className="text-white">Phân công tự động</strong></span>
                    <span className="text-amber-300 font-semibold">★ Đánh giá 5 sao</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 flex-1 w-full">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Vì sao cư dân chọn LogiWare?</h2>
            <p className="text-sm text-slate-500 mt-2">
              Quy trình khép kín từ lúc shipper giao hàng tại sảnh cho đến khi kiện hàng lên tận tay bạn.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Biết rõ vị trí từng kiện</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cập nhật tức thì hàng đã đến kho chưa, đang lưu ở tầng mấy, khu vực nào, kệ số bao nhiêu.
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Giao tận cửa căn hộ</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Bận nấu ăn hay trông bé? Bấm "Lấy hàng tại nhà" để nhân viên kho mang lên tận cửa đúng giờ hẹn.
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Hẹn lấy tan làm 17h</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Đặt trước khung giờ xuống quầy nhận hàng, quét mã PIN 6 số trong 10 giây không phải chờ đợi.
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Star className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Đánh giá minh bạch</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Mỗi đơn hàng đều có nhân viên phụ trách rõ ràng. Hoàn tất đơn là bạn có thể chấm sao hoặc gửi phản ánh ngay.
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 py-6">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div>© 2026 LogiWare Parcel Hub v6 Pro — Trạm Giữ Hộ Hàng Shipper Chung Cư</div>
            <button
              type="button"
              onClick={() => switchView('internal-login')}
              className="inline-flex items-center gap-1.5 font-semibold text-navy-900 hover:underline"
            >
              <ShieldCheck className="w-4 h-4" /> Đăng nhập Cổng Nội Bộ (Admin / Nhân viên)
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 2. CỔNG ĐĂNG NHẬP / ĐĂNG KÝ RIÊNG CHO KHÁCH HÀNG
  // =========================================================================
  if (view === 'customer-login' || view === 'customer-register') {
    const isRegister = view === 'customer-register';
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-navy-900 to-slate-900 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-3xl shadow-2xl p-7 sm:p-9 space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => switchView('home')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-900"
            >
              <ArrowLeft className="w-4 h-4" /> Về trang giới thiệu
            </button>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
              <Home className="w-3.5 h-3.5" /> CỔNG KHÁCH HÀNG
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              {isRegister ? 'Tạo Tài Khoản Cư Dân Mới' : 'Đăng Nhập Khách Hàng'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {isRegister
                ? 'Đăng ký bằng số điện thoại để tự động kết nối các kiện hàng shipper đã gửi tại kho.'
                : 'Đăng nhập để theo dõi vị trí kiện hàng, đặt lịch nhận hoặc gọi giao tận cửa.'}
            </p>
          </div>

          <div className="flex gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => switchView('customer-login')}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${
                !isRegister ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => switchView('customer-register')}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 ${
                isRegister ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <UserPlus className="w-4 h-4" /> Tạo tài khoản mới
            </button>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          {!isRegister ? (
            <form onSubmit={(e) => handleLogin(e, 'CUSTOMER')} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email hoặc Số điện thoại *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    className="w-full border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    placeholder="Nhập email hoặc số điện thoại..."
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mật khẩu *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    className="w-full border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    placeholder="Nhập mật khẩu..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold text-sm shadow transition disabled:opacity-50"
              >
                {loading ? 'Đang xác thực...' : 'Đăng Nhập'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Họ tên cư dân *</label>
                  <input required className="w-full border rounded-xl px-3 py-2" placeholder="Nguyễn Văn A" value={reg.fullName} onChange={(e) => setReg({ ...reg, fullName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Số điện thoại *</label>
                  <input required className="w-full border rounded-xl px-3 py-2" placeholder="09xxxxxxxx" value={reg.phone} onChange={(e) => setReg({ ...reg, phone: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
                  <input type="email" required className="w-full border rounded-xl px-3 py-2" placeholder="email@domain.com" value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mật khẩu (tối thiểu 6 ký tự) *</label>
                  <input type="password" required minLength={6} className="w-full border rounded-xl px-3 py-2" placeholder="••••••••" value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tòa nhà / Khu phố</label>
                  <input className="w-full border rounded-xl px-3 py-2" placeholder="VD: S1.02" value={reg.buildingBlock} onChange={(e) => setReg({ ...reg, buildingBlock: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Số căn hộ / Số nhà</label>
                  <input className="w-full border rounded-xl px-3 py-2" placeholder="VD: 1205" value={reg.apartmentCode} onChange={(e) => setReg({ ...reg, apartmentCode: e.target.value })} />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold text-sm shadow transition disabled:opacity-50"
              >
                {loading ? 'Đang tạo tài khoản...' : 'Hoàn Tất Đăng Ký'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. CỔNG NỘI BỘ RIÊNG CHO NHÂN VIÊN & ADMIN (KHÔNG ĐỂ SẴN TK / MK)
  // =========================================================================
  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-slate-900 to-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-7 sm:p-9 space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => switchView('home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-900"
          >
            <ArrowLeft className="w-4 h-4" /> Về trang chủ
          </button>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
            CỔNG NỘI BỘ
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navy-900 text-amber-400 flex items-center justify-center shadow">
            <Box className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Đăng Nhập Nội Bộ</h1>
            <p className="text-xs text-slate-500">Dành riêng cho Nhân viên kho &amp; Quản trị viên</p>
          </div>
        </div>

        {/* Chỉ chọn giữa Nhân viên và Admin (đã tách Khách hàng ra riêng) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => { setInternalRole('STAFF'); setError(null); }}
            className={`p-3 rounded-xl border text-left transition flex items-center gap-2.5 ${
              internalRole === 'STAFF'
                ? 'border-sky-500 bg-sky-50 text-sky-900 font-bold'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <UserCheck className="w-5 h-5 text-sky-600 shrink-0" />
            <div className="text-xs">
              <div className="font-bold">Nhân Viên</div>
              <div className="text-[10px] opacity-75">STAFF</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => { setInternalRole('ADMIN'); setError(null); }}
            className={`p-3 rounded-xl border text-left transition flex items-center gap-2.5 ${
              internalRole === 'ADMIN'
                ? 'border-amber-500 bg-amber-50 text-amber-900 font-bold'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="text-xs">
              <div className="font-bold">Quản Trị Viên</div>
              <div className="text-[10px] opacity-75">ADMIN</div>
            </div>
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={(e) => handleLogin(e, internalRole)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email hoặc Số điện thoại *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                autoComplete="username"
                className="w-full border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                placeholder="Nhập tài khoản được cấp..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mật khẩu *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                autoComplete="current-password"
                className="w-full border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                placeholder="Nhập mật khẩu..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-navy-900 hover:bg-navy-800 text-white py-3 rounded-xl font-bold text-sm shadow transition disabled:opacity-50"
          >
            {loading ? 'Đang xác thực...' : `Đăng Nhập ${internalRole === 'ADMIN' ? 'Quản Trị Viên' : 'Nhân Viên Kho'}`}
          </button>
        </form>
      </div>
    </div>
  );
}
