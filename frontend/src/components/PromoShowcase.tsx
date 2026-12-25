import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';

const SLIDES = [
  {
    badge: 'ƯU ĐÃI CƯ DÂN CHUNG CƯ',
    title: 'Tan làm 17h nhận hàng trong 10 giây',
    desc: 'Miễn phí lưu kho 12 giờ trong ngày. Quét mã PIN 6 số tại quầy, không lo lỡ hẹn shipper giờ hành chính.',
    highlight: 'Chỉ từ 5.000 đ / kiện',
    gradient: 'from-navy-900 via-navy-800 to-sky-900',
    accent: 'text-amber-300',
    icon: Clock,
  },
  {
    badge: 'DỊCH VỤ GIAO TẬN CỬA',
    title: 'Bấm "Lấy hàng tại nhà" — Mang lên tận phòng',
    desc: 'Bận nấu cơm hay trông bé? Nhân viên trạm kho giao thẳng tới cửa căn hộ đúng khung giờ bạn chọn.',
    highlight: 'Đồng giá 10.000 đ / lượt',
    gradient: 'from-purple-900 via-indigo-900 to-navy-900',
    accent: 'text-purple-200',
    icon: Home,
  },
  {
    badge: 'HỖ TRỢ ỨNG HỘ COD',
    title: 'An tâm mua sắm — Trạm ứng COD & kiểm hàng',
    desc: 'Chụp ảnh tình trạng kiện ngay khi nhận từ shipper. Hàng dễ vỡ & đồ lạnh được xếp tủ riêng an toàn.',
    highlight: 'Đóng băng giá minh bạch',
    gradient: 'from-emerald-900 via-teal-900 to-navy-900',
    accent: 'text-emerald-300',
    icon: ShieldCheck,
  },
];

export function PromoShowcase() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const slide = SLIDES[index];
  const Icon = slide.icon;

  return (
    <div className="space-y-4">
      <style>{`
        @keyframes driveLoop {
          0% { transform: translateX(-18px); opacity: 0.4; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translateX(185px); opacity: 0.4; }
        }
        @keyframes floatBox {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-7px); }
        }
        .animate-drive { animation: driveLoop 4.5s linear infinite; }
        .animate-float { animation: floatBox 2.6s ease-in-out infinite; }
      `}</style>

      {/* Banner Quảng Cáo Có Hình Động */}
      <div
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${slide.gradient} text-white p-6 shadow-lg transition-all duration-500`}
      >
        <div className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-white/10 blur-2xl animate-pulse" />
        <div className="pointer-events-none absolute -bottom-12 -left-10 w-36 h-36 rounded-full bg-amber-400/10 blur-2xl animate-pulse" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase bg-white/15 backdrop-blur px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {slide.badge}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition"
              aria-label="Slide trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition"
              aria-label="Slide tiếp"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Khung hình động: Xe shipper chạy tới trạm LogiWare */}
        <div className="relative z-10 mt-5 bg-white/10 border border-white/15 rounded-xl p-4 overflow-hidden">
          <div className="flex items-center justify-between text-xs text-white/80 mb-3">
            <span className="font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              Trạm kho chung cư đang mở cửa (07:00 – 21:00)
            </span>
          </div>

          <div className="relative h-16 flex items-end justify-between px-2">
            <div className="absolute left-0 right-0 bottom-2 border-b-2 border-dashed border-white/30" />

            <div className="animate-drive relative z-10 flex items-center gap-1 bg-amber-400 text-navy-900 px-2.5 py-1.5 rounded-lg shadow font-bold text-xs mb-2">
              <Truck className="w-4 h-4" />
              <span>Shipper</span>
            </div>

            <div className="animate-float relative z-10 bg-white text-navy-900 px-3 py-2 rounded-xl shadow-md flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-navy-900 text-amber-400 flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-extrabold">KHO LOGIWARE</div>
                <div className="text-[10px] text-emerald-700 font-semibold">Sẵn sàng nhận</div>
              </div>
            </div>
          </div>
        </div>

        {/* Nội dung slide */}
        <div className="relative z-10 mt-5 space-y-2">
          <h3 className="text-xl font-extrabold leading-snug">{slide.title}</h3>
          <p className="text-sm text-slate-200 leading-relaxed">{slide.desc}</p>
          <div className={`inline-block pt-1 text-sm font-bold ${slide.accent}`}>
            ★ {slide.highlight}
          </div>
        </div>

        {/* Chấm chuyển slide */}
        <div className="relative z-10 flex items-center gap-2 mt-5">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? 'w-8 bg-amber-400' : 'w-2 bg-white/35 hover:bg-white/60'
              }`}
              aria-label={`Chọn slide ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Thẻ Quy Trình 3 Bước */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Quy trình gửi hàng online 3 bước
        </div>
        <div className="space-y-2.5 text-sm">
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div>
              <div className="font-semibold text-slate-800">Khai báo mã vận đơn bên trái</div>
              <div className="text-xs text-slate-500">Hệ thống tự chia đều cho nhân viên trực kho phụ trách.</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-800 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <div>
              <div className="font-semibold text-slate-800">Nhắn shipper gửi tại quầy LogiWare</div>
              <div className="text-xs text-slate-500">Nhân viên kiểm hàng, ứng COD (nếu có) và xếp kệ ghi sổ.</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-800 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div>
              <div className="font-semibold text-slate-800">Tan làm 17h lấy hàng hoặc gọi giao tận cửa</div>
              <div className="text-xs text-slate-500">Đưa mã PIN 6 số để nhận kiện an toàn, không sợ thất lạc.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
