'use client';

import { trackNationalComparison, trackRegionAnalysis } from '@/data/dashboardData';
import { ChartCard } from './charts';
import { DashboardShell } from './DashboardShell';

const years = [2022, 2023, 2024];
const regionIds = ['dnb', 'dbscl'] as const;
const trackLabels = { KHTN: 'KHTN', KHXH: 'KHXH', all: 'Gộp chung' } as const;
const trackColors = { KHTN: '#00195A', KHXH: '#826ACA', all: '#0F766E' } as const;
const comparisonRows = trackNationalComparison.filter(row => row.program === 'CT2006');

function formatScore(value: number) {
  return value.toFixed(2).replace('.', ',');
}

function formatPrecise(value: number) {
  return value.toFixed(3).replace('.', ',');
}

function formatPercent(value: number) {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

function TrackMetricChart({ metric, min, max, ticks, title }: { metric: 'rawMean' | 'relativeMean'; min: number; max: number; ticks: number[]; title: string }) {
  const width = 760;
  const height = 340;
  const left = 60;
  const right = 20;
  const top = 28;
  const bottom = 60;
  const chartHeight = height - top - bottom;
  const chartWidth = width - left - right;
  const yFor = (value: number) => top + chartHeight - ((value - min) / (max - min)) * chartHeight;
  const zeroY = min <= 0 && max >= 0 ? yFor(0) : yFor(min);
  const groupWidth = chartWidth / years.length;
  const barWidth = 62;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[21rem] w-full" role="img" aria-label={title}>
        {ticks.map(tick => (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={yFor(tick)} y2={yFor(tick)} stroke="#E2E8F0" />
            <text x={left - 8} y={yFor(tick) + 4} textAnchor="end" fontSize="11" fontWeight="700" fill="#64748B">
              {metric === 'relativeMean' ? tick.toFixed(2) : tick.toFixed(1)}
            </text>
          </g>
        ))}
        <line x1={left} x2={width - right} y1={zeroY} y2={zeroY} stroke="#94A3B8" strokeDasharray="5 4" />
        {years.map((year, yearIndex) => {
          const center = left + groupWidth * yearIndex + groupWidth / 2;
          return (
            <g key={year}>
              {(['KHTN', 'KHXH'] as const).map((track, trackIndex) => {
                const row = comparisonRows.find(item => item.year === year && item.track === track);
                if (!row) return null;
                const value = row[metric];
                const y = value >= 0 ? yFor(value) : zeroY;
                const barHeight = Math.abs(yFor(value) - zeroY);
                const x = center - barWidth - 5 + trackIndex * (barWidth + 10);
                return (
                  <g key={track}>
                    <rect x={x} y={y} width={barWidth} height={Math.max(barHeight, 1)} rx="6" fill={trackColors[track]} />
                    <text x={x + barWidth / 2} y={value >= 0 ? y - 8 : zeroY + barHeight + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill="#334155">
                      {metric === 'relativeMean' ? formatPrecise(value) : formatScore(value)}
                    </text>
                  </g>
                );
              })}
              <text x={center} y={height - 20} textAnchor="middle" fontSize="12" fontWeight="800" fill="#64748B">{year}</text>
            </g>
          );
        })}
        <text x={left + chartWidth / 2} y={height - 2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748B">Năm</text>
      </svg>
      <div className="flex flex-wrap gap-4 text-xs font-bold text-[#64748B]">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded bg-[#00195A]" />KHTN</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded bg-[#826ACA]" />KHXH</span>
        <span className="text-[#94A3B8]">Đường gạch: mốc 0 của chỉ số tương đối</span>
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
                  <rect x={x} y={yFor(row.average)} width={barWidth} height={heightValue} rx="6" fill={trackColors[track]} />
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
  return (
    <DashboardShell
      title="Phân tích chuyên sâu"
      question="Kiểm tra những kết luận có thể bị che khuất khi chỉ nhìn vào một chỉ số tổng hợp."
    >
      <div className="rounded-2xl border border-[#AD88F1]/40 bg-[#F3F0FF] px-5 py-4 text-sm leading-6 text-[#31327E]">
        Các biểu đồ trong tab này sử dụng trực tiếp dữ liệu đã được sinh trong pipeline dashboard. Mỗi câu hỏi đặt cạnh nhau kết quả gốc, thước đo tương đối hoặc cơ cấu thí sinh để làm rõ phần thông tin mà một con số tổng hợp có thể che khuất.
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">1. KHTN hay KHXH: lợi thế của học lực hay lợi thế của thước đo?</h2>
          <p className="mt-1 text-sm font-medium text-[#64748B]">CT2006, giai đoạn 2022–2024 · cùng chỉ số 6 môn với phân tích Simpson</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <ChartCard title="Điểm gốc trung bình theo ban">
            <TrackMetricChart metric="rawMean" min={6.3} max={7.3} ticks={[6.4, 6.6, 6.8, 7, 7.2]} title="Điểm gốc trung bình của KHTN và KHXH theo năm" />
          </ChartCard>
          <ChartCard title="Vị trí tương đối trong từng môn">
            <TrackMetricChart metric="relativeMean" min={-0.05} max={0.25} ticks={[-0.05, 0, 0.05, 0.1, 0.15, 0.2, 0.25]} title="Điểm z trung bình của KHTN và KHXH theo năm" />
          </ChartCard>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-900">
          <strong>Điểm cần lưu ý:</strong> điểm gốc không cho cùng một câu trả lời với điểm tương đối. Hai chỉ số dùng cùng 6 môn: Toán, Ngữ văn, Tiếng Anh và ba môn chuyên ban. Điểm tương đối là trung bình z-score, trong đó 0 biểu thị đúng mặt bằng của chính môn đó trong cùng năm. Vì vậy, KHXH có thể đạt điểm gốc cao hơn nhưng chỉ ở quanh mặt bằng nội bộ; ngược lại, KHTN có thể gần ngang hoặc thấp hơn trên thang điểm gốc nhưng đứng cao hơn khi đã loại ảnh hưởng của độ khó và phân phối từng môn.
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">2. Vì sao Đông Nam Bộ thấp hơn Đồng bằng sông Cửu Long ở cả KHTN và KHXH, nhưng lại cao hơn khi gộp chung?</h2>
          <p className="mt-1 text-sm font-medium text-[#64748B]">CT2006, năm 2023 · so sánh KHTN, KHXH và kết quả gộp</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <ChartCard title="Điểm theo ban và sau khi gộp">
            <TrackComparisonChart />
            <div className="mt-2 flex flex-wrap gap-4 text-xs font-bold text-[#64748B]">
              {Object.entries(trackLabels).map(([track, label]) => (
                <span key={track} className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded" style={{ background: trackColors[track as keyof typeof trackColors] }} />{label}</span>
              ))}
            </div>
          </ChartCard>
          <ChartCard title="Cơ cấu thí sinh theo ban">
            <TrackComposition />
          </ChartCard>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-900">
          <strong>Điểm cần lưu ý:</strong> chỉ số ban trong phân tích Simpson dùng cùng định nghĩa đã có trong pipeline: Toán, Ngữ văn, Tiếng Anh và ba môn chuyên ban. Đông Nam Bộ có tỷ trọng KHTN lớn hơn, trong khi KHTN có điểm trung bình cao hơn KHXH; vì thế trung bình có trọng số có thể đảo chiều thứ hạng giữa hai vùng.
        </div>
      </section>
    </DashboardShell>
  );
}
