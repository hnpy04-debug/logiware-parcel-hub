import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { clearAuth, getSavedAuth, saveAuth } from './lib/api';
import type { AuthResponse } from './types';
import { LoginPage } from './pages/LoginPage';
import { AdminWorkspace, type AdminTab } from './pages/AdminWorkspace';
import { StaffWorkspace } from './pages/StaffWorkspace';
import { CustomerPortal } from './pages/CustomerPortal';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Box,
  Calendar,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';

export default function App() {
  const qc = useQueryClient();
  const [auth, setAuth] = useState<AuthResponse | null>(() => getSavedAuth());
  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');

  const handleLoginSuccess = (newAuth: AuthResponse) => {
    saveAuth(newAuth);
    qc.clear();
    setAuth(newAuth);
    setAdminTab('dashboard');
  };

  const handleLogout = () => {
    clearAuth();
    qc.clear();
    setAuth(null);
  };

  if (!auth) {
    return <LoginPage onSuccess={handleLoginSuccess} />;
  }

  const role = auth.user.role;

  const adminSidebar: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Báo Cáo Thu Nhập', icon: LayoutDashboard },
    { id: 'urgent', label: 'Duyệt Yêu Cầu Khẩn', icon: AlertTriangle },
    { id: 'staff', label: 'Nhân Viên & Phụ Trách', icon: UserCheck },
    { id: 'ranking', label: 'Xếp Loại Nhân Viên', icon: Award },
    { id: 'reviews', label: 'Đánh Giá & Phản Ánh', icon: MessageSquareWarning },
    { id: 'users', label: 'Nhân Viên & Khách Hàng', icon: Users },
    { id: 'movements', label: 'Sổ Nhập / Xuất Kho', icon: ArrowLeftRight },
    { id: 'locations', label: 'Quản Lý Kho & Kệ', icon: MapPin },
    { id: 'appointments', label: 'Khung Giờ Hẹn (17h)', icon: Calendar },
    { id: 'invoices', label: 'Hóa Đơn & Thu Phí', icon: FileText },
    { id: 'pricing', label: 'Cấu Hình Bảng Giá', icon: Settings },
    { id: 'logs', label: 'Nhật Ký Hệ Thống', icon: History },
  ];

  const roleBadge =
    role === 'ADMIN'
      ? 'bg-amber-100 text-amber-900 border-amber-300'
      : role === 'STAFF'
      ? 'bg-sky-100 text-sky-900 border-sky-300'
      : 'bg-emerald-100 text-emerald-900 border-emerald-300';

  return (
    <div className="min-h-screen flex bg-slate-100">
      {role === 'ADMIN' && (
        <aside className="w-64 bg-navy-900 text-slate-200 hidden md:flex flex-col justify-between shrink-0 sticky top-0 h-screen overflow-y-auto">
          <div>
            <div className="h-16 px-5 flex items-center gap-3 bg-white border-b border-slate-200">
              <div className="w-9 h-9 rounded-lg bg-navy-900 text-white flex items-center justify-center">
                <Box className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-navy-900 leading-none">LOGIWARE</div>
                <div className="text-[10px] font-semibold text-slate-500 mt-0.5">QUẢN TRỊ HỆ THỐNG PRO</div>
              </div>
            </div>

            <nav className="p-3 space-y-1 mt-1">
              {adminSidebar.map((item) => {
                const Icon = item.icon;
                const active = adminTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setAdminTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                      active ? 'bg-navy-700 text-amber-400 shadow-sm' : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="p-4 border-t border-navy-800 text-xs text-slate-400">
            LogiWare Parcel Hub v6 • Pro Edition
          </div>
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            {role !== 'ADMIN' && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-navy-900 text-white flex items-center justify-center">
                  <Box className="w-4 h-4" />
                </div>
                <span className="font-extrabold text-navy-900 tracking-tight">LOGIWARE</span>
              </div>
            )}
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${roleBadge}`}>
              {role === 'ADMIN' ? 'QUẢN TRỊ VIÊN' : role === 'STAFF' ? 'NHÂN VIÊN KHO' : 'CƯ DÂN / KHÁCH HÀNG'}
            </span>
          </div>

          {role === 'ADMIN' && (
            <select
              className="md:hidden border rounded-lg px-2 py-1 text-xs bg-white"
              value={adminTab}
              onChange={(e) => setAdminTab(e.target.value as AdminTab)}
            >
              {adminSidebar.map((i) => (
                <option key={i.id} value={i.id}>{i.label}</option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-800">{auth.user.fullName}</div>
              <div className="text-[11px] text-slate-500">{auth.user.email || auth.user.phone}</div>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Đăng xuất
            </button>
          </div>
        </header>

        <main className="p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {role === 'ADMIN' && <AdminWorkspace activeTab={adminTab} />}
          {role === 'STAFF' && <StaffWorkspace currentUser={auth.user} />}
          {role === 'CUSTOMER' && <CustomerPortal currentUser={auth.user} />}
        </main>
      </div>
    </div>
  );
}
