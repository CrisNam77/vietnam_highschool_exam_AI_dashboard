'use client';

import { distributionStats, trackRegionAnalysis } from '@/data/dashboardData';
import { ChartCard, SimpleLineChart } from './charts';
import { DashboardShell } from './DashboardShell';

const years = [2022, 2023, 2024];
const physicsStats = years
  .map(year => distributionStats.find(stat => stat.type === 'subject' && stat.key === 'vat_li' && stat.year === year))
  .filter((stat): stat is NonNullable<typeof stat> => Boolean(stat));

const regionIds = ['dnb', 'dbscl'] as const;
const trackLabels = { KHTN: 'KHTN', KHXH: 'KHXH', all: 'Gộp chung' } as const;

function formatScore(value: number) {
  return value.toFixed(2).replace('.', ',');
}

function formatPercent(value: number) {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

function PhysicsDistributionChart() {
  const width = 720;
  const height = 300;
  const left = 54;
  const right = 20;
  const top = 20;
  const bottom = 48;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const max = 35;
  const yFor = (value: number) => top + chartHeight - (value / max) * chartHeight;
  const groupWidth = chartWidth / Math.max(physicsStats.length, 1);
  const barWidth = 30;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-72 w-full" role="img" aria-label="Tỷ lệ dưới 5 và từ 8 điểm trở lên của môn Vật lý">
        {[0, 10, 20, 30].map(tick => (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={yFor(tick)} y2={yFor(tick)} stroke="#E2E8F0" />
            <text x={left - 8} y={yFor(tick) + 4} textAnchor="end" fontSize="11" fontWeight="700" fill="#64748B">{tick}%</text>
          </g>
        ))}
        {physicsStats.map((stat, index) => {
          const center = left + groupWidth * index + groupWidth / 2;
          const underFive = stat.underFiveRate ?? 0;
          const eightPlus = stat.eightPlusRate ?? 0;
          return (
            <g key={stat.year}>
              <rect x={center - barWidth - 4} y={yFor(underFive)} width={barWidth} height={chartHeight - (yFor(underFive) - top)} rx="5" fill="#D97706" />
              <rect x={center + 4} y={yFor(eightPlus)} width={barWidth} height={chartHeight - (yFor(eightPlus) - top)} rx="5" fill="#0F766E" />
              <text x={center - barWidth / 2 - 4} y={yFor(underFive) - 8} textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400E">{formatPercent(underFive)}</text>
              <text x={center + barWidth / 2 + 4} y={yFor(eightPlus) - 8} textAnchor="middle" fontSize="11" fontWeight="800" fill="#065F46">{formatPercent(eightPlus)}</text>
              <text x={center} y={height - 18} textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748B">{stat.year}</text>
            </g>
          );
        })}
        <text x={left + chartWidth / 2} y={height - 2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748B">Năm</text>
      </svg>
      <div className="flex flex-wrap gap-4 text-xs font-bold text-[#64748B]">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded bg-[#D97706]" />Dưới 5 điểm</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded bg-[#0F766E]" />Từ 8 điểm trở lên</span>
      </div>
    </div>
  );
}

function TrackComparisonChart() {
  const width = 760;
  const height = 360;
  const left = 58;
  const right = 20;
  const top = 28;
  const bottom = 66;
  const chartHeight = height - top - bottom;
  const min = 5;
  const max = 7;
  const yFor = (value: number) => top + chartHeight - ((value - min) / (max - min)) * chartHeight;
  const colors = { KHTN: '#00195A', KHXH: '#826ACA', all: '#0F766E' } as const;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-[22rem] w-full" role="img" aria-label="So sánh điểm theo ban và điểm gộp giữa Đông Nam Bộ và Đồng bằng sông Cửu Long">
      {[5, 5.5, 6, 6.5, 7].map(tick => (
        <g key={tick}>
          <line x1={left} x2={width - right} y1={yFor(tick)} y2={yFor(tick)} stroke="#E2E8F0" />
          <text x={left - 8} y={yFor(tick) + 4} textAnchor="end" fontSize="11" fontWeight="700" fill="#64748B">{tick.toFixed(1)}</text>
        </g>
      ))}
      {regionIds.map((regionId, regionIndex) => {
        const rows = trackRegionAnalysis.filter(row => row.regionId === regionId);
        const center = 220 + regionIndex * 310;
        return (
          <g key={regionId}>
            {(['KHTN', 'KHXH', 'all'] as const).map((track, trackIndex) => {
              const row = rows.find(item => item.track === track);
              if (!row) return null;
              const barWidth = 58;
              const x = center - 100 + trackIndex * 74;
              const heightValue = yFor(min) - yFor(row.average);
              return (
                <g key={track}>
                  <rect x={x} y={yFor(row.average)} width={barWidth} height={heightValue} rx="6" fill={colors[track]} />
                  <text x={x + barWidth / 2} y={yFor(row.average) - 9} textAnchor="middle" fontSize="11" fontWeight="800" fill="#334155">{formatScore(row.average)}</text>
                  <text x={x + barWidth / 2} y={yFor(min) + 22} textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748B">{track === 'all' ? 'Gộp' : track}</text>
                </g>
              );
            })}
            <text x={center} y={height - 20} textAnchor="middle" fontSize="13" fontWeight="800" fill="#0F172A">{rows[0]?.regionName}</text>
          </g>
        );
      })}
    </svg>
  );
}

function TrackComposition() {
  return (
    <div className="space-y-5">
      {regionIds.map(regionId => {
        const rows = trackRegionAnalysis.filter(row => row.regionId === regionId);
        const khtn = rows.find(row => row.track === 'KHTN');
        const khxh = rows.find(row => row.track === 'KHXH');
        if (!khtn || !khxh) return null;
        return (
          <div key={regionId}>
            <div className="mb-2 text-sm font-extrabold text-[#0F172A]">{khtn.regionName}</div>
            <div className="flex h-8 overflow-hidden rounded-lg bg-slate-100">
              <div className="flex items-center justify-center bg-[#00195A] text-xs font-extrabold text-white" style={{ width: `${khtn.share}%` }}>{`KHTN ${formatPercent(khtn.share)}`}</div>
              <div className="flex items-center justify-center text-xs font-extrabold text-[#475569]" style={{ width: `${khxh.share}%` }}>{`KHXH ${formatPercent(khxh.share)}`}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AnalyticalQuestionsTab() {
  const physicsMeanSeries = {
    name: 'Điểm trung bình Vật lý',
    color: '#00195A',
    points: physicsStats.map(stat => ({ label: String(stat.year), value: stat.mean })),
  };

  return (
    <DashboardShell
      title="Phân tích chuyên sâu"
      question="Kiểm tra những kết luận có thể bị che khuất khi chỉ nhìn vào một chỉ số tổng hợp."
    >
      <div className="rounded-2xl border border-[#AD88F1]/40 bg-[#F3F0FF] px-5 py-4 text-sm leading-6 text-[#31327E]">
        Các biểu đồ trong tab này sử dụng trực tiếp dữ liệu đã được sinh trong pipeline dashboard. Hai phân tích được thiết kế để đọc đồng thời kết quả nhóm, kết quả gộp và cơ cấu thí sinh.
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">1. Vật lý: ổn định về trung bình hay phân cực về phân phối?</h2>
          <p className="mt-1 text-sm font-medium text-[#64748B]">CT2006, giai đoạn 2022–2024</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <ChartCard title="Điểm trung bình theo năm">
            <SimpleLineChart series={[physicsMeanSeries]} valueMode="score" />
          </ChartCard>
          <ChartCard title="Tỷ lệ ở hai đầu phân phối">
            <PhysicsDistributionChart />
          </ChartCard>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">2. Nghịch lý Simpson giữa hai vùng</h2>
          <p className="mt-1 text-sm font-medium text-[#64748B]">CT2006, năm 2023 · so sánh KHTN, KHXH và kết quả gộp</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <ChartCard title="Điểm theo ban và sau khi gộp">
            <TrackComparisonChart />
            <div className="mt-2 flex flex-wrap gap-4 text-xs font-bold text-[#64748B]">
              {Object.entries(trackLabels).map(([track, label]) => (
                <span key={track} className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded bg-[#00195A]" style={{ background: track === 'KHTN' ? '#00195A' : track === 'KHXH' ? '#826ACA' : '#0F766E' }} />{label}</span>
              ))}
            </div>
          </ChartCard>
          <ChartCard title="Cơ cấu thí sinh theo ban">
            <TrackComposition />
          </ChartCard>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-900">
          <strong>Điểm cần lưu ý:</strong> Đông Nam Bộ thấp hơn Đồng bằng sông Cửu Long trong cả KHTN và KHXH, nhưng cao hơn khi gộp vì có tỷ trọng KHTN lớn hơn — nhóm có điểm trung bình cao hơn.
        </div>
      </section>
    </DashboardShell>
  );
}
