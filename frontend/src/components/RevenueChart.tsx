import type { DailyRevenuePointDto } from '../types';
import { formatVnd } from '../lib/api';

export function RevenueChart({ data }: { data: DailyRevenuePointDto[] }) {
  const width = 640;
  const height = 220;
  const padX = 48;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const maxVal = Math.max(
    50000,
    ...data.map((d) => Math.max(d.storageAndBaseFee, d.lateFee, d.doorDeliveryFee))
  );

  const points = (selector: (d: DailyRevenuePointDto) => number) =>
    data.map((d, i) => {
      const x = padX + (data.length <= 1 ? chartW / 2 : (i / (data.length - 1)) * chartW);
      const y = padY + chartH - (selector(d) / maxVal) * chartH;
      return { x, y, val: selector(d), label: d.label };
    });

  const storagePts = points((d) => d.storageAndBaseFee);
  const doorPts = points((d) => d.doorDeliveryFee);
  const latePts = points((d) => d.lateFee);

  const toPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const areaPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    return `${toPath(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${(padY + chartH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padY + chartH).toFixed(1)} Z`;
  };

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-600 mb-3">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-navy-800 inline-block" />
          Phí giữ hộ &amp; lưu kho
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-purple-600 inline-block" />
          Phí giao tận cửa
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-amber-400 inline-block" />
          Phí phạt quá hạn
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56">
        <defs>
          <linearGradient id="storageGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1f3366" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1f3366" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="lateGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const y = padY + chartH * (1 - t);
          return (
            <g key={idx}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
              <text x={padX - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                {Math.round((maxVal * t) / 1000)}k
              </text>
            </g>
          );
        })}

        {storagePts.length > 0 && (
          <>
            <path d={areaPath(storagePts)} fill="url(#storageGrad)" />
            <path d={toPath(storagePts)} fill="none" stroke="#1f3366" strokeWidth="2.5" />
            {storagePts.map((p, i) => (
              <circle key={`s-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#1f3366">
                <title>{`${p.label} (Giữ hộ/Lưu kho): ${formatVnd(p.val)}`}</title>
              </circle>
            ))}
          </>
        )}

        {doorPts.length > 0 && (
          <>
            <path d={toPath(doorPts)} fill="none" stroke="#9333ea" strokeWidth="2" strokeDasharray="4 2" />
            {doorPts.map((p, i) => (
              <circle key={`d-${i}`} cx={p.x} cy={p.y} r="3" fill="#9333ea">
                <title>{`${p.label} (Giao tận cửa): ${formatVnd(p.val)}`}</title>
              </circle>
            ))}
          </>
        )}

        {latePts.length > 0 && (
          <>
            <path d={areaPath(latePts)} fill="url(#lateGrad)" />
            <path d={toPath(latePts)} fill="none" stroke="#f59e0b" strokeWidth="2.5" />
            {latePts.map((p, i) => (
              <circle key={`l-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#f59e0b">
                <title>{`${p.label} (Quá hạn): ${formatVnd(p.val)}`}</title>
              </circle>
            ))}
          </>
        )}

        {storagePts.map((p, i) => (
          <text key={`lbl-${i}`} x={p.x} y={height - 4} textAnchor="middle" className="fill-slate-500 text-[11px]">
            {p.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
