'use client';

import { trackNationalComparison, trackRegionAnalysis } from '@/data/dashboardData';
import { ChartCard } from './charts';
import { ChartAIInsight } from './ChartAIInsight';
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

function formatTrackMetricData(metric: 'rawMean' | 'relativeMean') {
  return comparisonRows
    .map(row => `- ${row.year} ${trackLabels[row.track]}: ${metric === 'rawMean' ? formatScore(row.rawMean) : formatPrecise(row.relativeMean)}`)
    .join('\n');
}

function formatRegionAverageData() {
  return regionIds
    .flatMap(regionId => {
      const rows = trackRegionAnalysis.filter(row => row.regionId === regionId);
      return rows.map(row => `- ${row.regionName} ${trackLabels[row.track]}: ${formatScore(row.average)}`);
    })
    .join('\n');
}

function formatRegionCompositionData() {
  return regionIds
    .flatMap(regionId => {
      const rows = trackRegionAnalysis.filter(row => row.regionId === regionId);
      return rows
        .filter(row => row.track !== 'all')
        .map(row => `- ${row.regionName} ${trackLabels[row.track]}: ${formatPercent(row.share)}`);
    })
    .join('\n');
}

const analysisFilterContext = [
  'Tab: Phân tích',
  'Phạm vi: dữ liệu CT2006 được dùng trong các câu hỏi phân tích',
  'Giai đoạn câu hỏi 1: 2022-2024',
  'Phạm vi câu hỏi 2: năm 2023, Đông Nam Bộ và Đồng bằng sông Cửu Long',
];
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
        {metric === 'relativeMean' && <line x1={left} x2={width - right} y1={zeroY} y2={zeroY} stroke="#94A3B8" strokeDasharray="5 4" />}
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
        {metric === 'relativeMean' && <span className="text-[#94A3B8]">Đường gạch: mốc 0</span>}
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
      title="Phân tích"
      question="Đối chiếu kết quả gốc, vị trí tương đối và cơ cấu thí sinh để đọc đầy đủ hơn các khác biệt trong dữ liệu."
    >
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">1. So sánh KHTN và KHXH trên hai thước đo</h2>
          <p className="mt-1 text-sm font-medium leading-6 text-[#64748B]">CT2006, giai đoạn 2022–2024<br />KHTN: Toán, Ngữ văn, Tiếng Anh, Vật lý, Hóa học, Sinh học<br />KHXH: Toán, Ngữ văn, Tiếng Anh, Lịch sử, Địa lý, GDCD</p>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-[#475569]">Biểu đồ bên trái giữ nguyên thang điểm 10; biểu đồ bên phải chuẩn hóa từng môn theo mặt bằng quốc gia để so sánh vị trí tương đối.</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="space-y-2">
            <ChartCard
              title="Điểm gốc trung bình theo ban"
              action={(
                <ChartAIInsight
                  title="Điểm gốc trung bình theo ban"
                  filters={analysisFilterContext}
                  data={formatTrackMetricData('rawMean')}
                  task="Hãy so sánh điểm gốc trung bình giữa KHTN và KHXH trong giai đoạn 2022-2024, nêu năm cao/thấp và khoảng cách đáng chú ý."
                />
              )}
            >
              <TrackMetricChart metric="rawMean" min={6.3} max={7.3} ticks={[6.4, 6.6, 6.8, 7, 7.2]} title="Điểm gốc trung bình của KHTN và KHXH theo năm" />
            </ChartCard>
            <p className="px-1 text-xs leading-5 text-[#64748B]">Đơn vị: điểm trung bình trên thang 10. Chỉ số này phản ánh mức điểm quan sát trực tiếp.</p>
          </div>
          <div className="space-y-2">
            <ChartCard
              title="Vị trí tương đối trong từng môn"
              action={(
                <ChartAIInsight
                  title="Vị trí tương đối trong từng môn"
                  filters={analysisFilterContext}
                  data={formatTrackMetricData('relativeMean')}
                  task="Hãy phân tích z-score trung bình của KHTN và KHXH, chỉ ra ban nào có vị trí tương đối tốt hơn và xu hướng qua từng năm."
                />
              )}
            >
              <TrackMetricChart metric="relativeMean" min={-0.05} max={0.25} ticks={[-0.05, 0, 0.05, 0.1, 0.15, 0.2, 0.25]} title="Điểm z trung bình của KHTN và KHXH theo năm" />
            </ChartCard>
            <p className="px-1 text-xs leading-5 text-[#64748B]">Đơn vị: z-score trung bình. Giá trị dương cho biết kết quả cao hơn mặt bằng của chính môn thi.</p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">2. Đảo chiều thứ hạng giữa Đông Nam Bộ và Đồng bằng sông Cửu Long</h2>
          <p className="mt-1 text-sm font-medium leading-6 text-[#64748B]">CT2006, năm 2023<br />KHTN: Toán, Ngữ văn, Tiếng Anh, Vật lý, Hóa học, Sinh học<br />KHXH: Toán, Ngữ văn, Tiếng Anh, Lịch sử, Địa lý, GDCD</p>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-[#475569]">Đọc kết quả theo hai bước: so sánh từng ban trước, sau đó đối chiếu cột “Gộp chung” với cơ cấu thí sinh của mỗi vùng.</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-2">
            <ChartCard
              title="Điểm theo ban và sau khi gộp"
              action={(
                <ChartAIInsight
                  title="Điểm theo ban và sau khi gộp"
                  filters={analysisFilterContext}
                  data={formatRegionAverageData()}
                  task="Hãy phân tích hiện tượng đảo chiều giữa điểm từng ban và điểm gộp của Đông Nam Bộ so với Đồng bằng sông Cửu Long."
                />
              )}
            >
              <TrackComparisonChart />
              <div className="mt-2 flex flex-wrap gap-4 text-xs font-bold text-[#64748B]">
                {Object.entries(trackLabels).map(([track, label]) => (
                  <span key={track} className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded" style={{ background: trackColors[track as keyof typeof trackColors] }} />{label}</span>
                ))}
              </div>
            </ChartCard>
            <p className="px-1 text-xs leading-5 text-[#64748B]">“Gộp chung” là trung bình có trọng số theo số lượng thí sinh của KHTN và KHXH trong từng vùng.</p>
          </div>
          <div className="space-y-2">
            <ChartCard
              title="Cơ cấu thí sinh theo ban"
              action={(
                <ChartAIInsight
                  title="Cơ cấu thí sinh theo ban"
                  filters={analysisFilterContext}
                  data={formatRegionCompositionData()}
                  task="Hãy phân tích tỷ trọng KHTN/KHXH của hai vùng và giải thích vì sao cơ cấu thí sinh ảnh hưởng đến điểm gộp."
                />
              )}
            >
              <TrackComposition />
            </ChartCard>
            <p className="px-1 text-xs leading-5 text-[#64748B]">Trong mỗi vùng, tỷ trọng KHTN và KHXH cộng lại 100%; đây là cơ cấu dùng để giải thích sự thay đổi của điểm gộp.</p>
          </div>
        </div>
      </section>
    </DashboardShell>
  );
}
