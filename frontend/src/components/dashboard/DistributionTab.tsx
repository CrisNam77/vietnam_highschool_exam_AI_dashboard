'use client';

import { useState, type ReactNode } from 'react';
import {
  combinationDistributions,
  combinationProvinceDistributionCounts,
  combinationProvinceThresholds,
  COMBINATIONS,
  distributionStats,
  provinceDistributionStats,
  subjectDistributions,
  subjectProvinceDistributionCounts,
  SUBJECTS,
  YEARS,
} from '@/data/dashboardData';
import { subjectAppliesToYear, subjectsForYear } from '@/data/dashboardSchema';
import type {
  DistributionKind,
  DistributionRecord,
  DistributionStats,
  ProvinceDistributionCounts,
  Subject,
} from '@/types/dashboard';
import { ChartAIInsight } from './ChartAIInsight';
import { DashboardShell } from './DashboardShell';
import { FilterBar } from './FilterBar';
import { ChartCard, SimpleBarChart } from './charts';

const primaryColor = '#594DA3';
const compareColor = '#AD88F1';
const ALL_PROVINCES = 'all';
const SCORE_STEP = 0.25;

const PROVINCE_OPTIONS = Array.from(new Set(combinationProvinceThresholds.map(row => row.province)))
  .sort((a, b) => a.localeCompare(b, 'vi'));


type HistogramTooltip = {
  x: number;
  y: number;
  objectName: string;
  year: number;
  range: string;
  count: number;
  percentage: number;
};

function recordsFor(type: DistributionKind) {
  return type === 'subject' ? subjectDistributions : combinationDistributions;
}

function provinceCountsFor(type: DistributionKind) {
  return type === 'subject' ? subjectProvinceDistributionCounts : combinationProvinceDistributionCounts;
}

function subjectOptions(subjects: Subject[]) {
  return subjects.map(subject => ({ label: subject.name, value: subject.id }));
}

function optionsFor(type: DistributionKind, subjects: Subject[] = SUBJECTS) {
  return type === 'subject'
    ? subjectOptions(subjects)
    : COMBINATIONS.map(combination => ({ label: combination.name, value: combination.id, description: combination.subjects }));
}

function subjectsForYearComparison(primaryYear: number, secondaryYear: number) {
  return SUBJECTS.filter(subject => subjectAppliesToYear(subject, primaryYear) && subjectAppliesToYear(subject, secondaryYear));
}

function firstValidSubject(subjects: Subject[], currentKey: string) {
  return subjects.some(subject => subject.id === currentKey) ? currentKey : subjects[0]?.id ?? 'toan';
}

function findRecord(type: DistributionKind, year: number, key: string, province = ALL_PROVINCES) {
  if (province !== ALL_PROVINCES) {
    const compactRecord = provinceCountsFor(type).find(record => (
      record.year === year
      && record.key === key
      && record.province === province
    ));
    return compactRecord ? expandProvinceRecord(compactRecord) : undefined;
  }

  return recordsFor(type).find(record => record.year === year && record.key === key);
}

function findStats(type: DistributionKind, year: number, key: string, province = ALL_PROVINCES) {
  const source = province === ALL_PROVINCES ? distributionStats : provinceDistributionStats;
  return source.find(stat => (
    stat.type === type
    && stat.year === year
    && stat.key === key
    && (province === ALL_PROVINCES || stat.province === province)
  ));
}

function provinceLabel(province: string) {
  return province === ALL_PROVINCES ? 'C\u1ea3 n\u01b0\u1edbc' : province;
}

function formatNumber(value: number) {
  return value.toLocaleString('vi-VN');
}

function formatCompactCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return String(Math.round(value));
}

function formatDelta(value: number, suffix = '') {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}${suffix}`;
}

function formatCountDelta(value: number) {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${formatNumber(Math.abs(Math.round(value)))}`;
}

function formatScore(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function formatBinLabel(start: number, end: number, isLast = false) {
  return `[${formatScore(start)}, ${formatScore(end)}${isLast ? ']' : ')'}`;
}

function expandProvinceRecord(record: ProvinceDistributionCounts): DistributionRecord {
  const scoreMin = 0;
  const scoreMax = record.type === 'subject' ? 10 : 30;
  const binSize = SCORE_STEP;
  const total = record.candidateCount;

  return {
    year: record.year,
    type: record.type,
    key: record.key,
    name: record.name,
    province: record.province,
    scoreMin,
    scoreMax,
    binSize,
    bins: record.counts.map((count, index) => {
      const start = scoreMin + index * binSize;
      const end = start + binSize;
      return {
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
        label: `${start.toFixed(2)}-${end.toFixed(2)}`,
        count,
        percentage: total > 0 ? Number(((count / total) * 100).toFixed(2)) : 0,
      };
    }),
  };
}

function DistributionHistogram({
  title,
  record,
  compareRecord,
  action,
}: {
  title: string;
  record: DistributionRecord;
  compareRecord?: DistributionRecord;
  action?: ReactNode;
}) {
  const [tooltip, setTooltip] = useState<HistogramTooltip | null>(null);
  const width = 760;
  const height = 320;
  const left = 64;
  const right = 18;
  const top = 22;
  const bottom = 44;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maxCount = Math.max(
    ...record.bins.map(bin => bin.count),
    ...(compareRecord?.bins.map(bin => bin.count) ?? []),
    1,
  );
  const xFor = (index: number) => left + (index / record.bins.length) * chartWidth;
  const barWidth = Math.max(1, chartWidth / record.bins.length - 1);
  const yFor = (count: number) => top + chartHeight - (count / maxCount) * chartHeight;
  const tickStep = record.scoreMax === 10 ? 1 : 5;
  const ticks = Array.from({ length: record.scoreMax / tickStep + 1 }, (_, index) => index * tickStep);
  const yTicks = [0, 1, 2, 3, 4].map(step => {
    const ratio = step / 4;
    return {
      y: top + ratio * chartHeight,
      value: maxCount * (1 - ratio),
    };
  });

  const showTooltip = (bin: DistributionRecord['bins'][number], index: number, year: number, objectName: string, xOffset = 0) => {
    const isLast = index === record.bins.length - 1;
    const barCenter = xFor(index) + xOffset + barWidth / (compareRecord ? 4 : 2);
    setTooltip({
      x: (barCenter / width) * 100,
      y: Math.max(72, (yFor(bin.count) / height) * 352),
      objectName,
      year,
      range: formatBinLabel(bin.start, bin.end, isLast),
      count: bin.count,
      percentage: bin.percentage,
    });
  };

  return (
    <section className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#0F172A]">{title}</h3>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="flex gap-3 text-xs font-bold text-[#64748B]">
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#594DA3]" />{record.year}</span>
            {compareRecord && <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#AD88F1]" />{compareRecord.year}</span>}
          </div>
          {action}
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[22rem] w-full">
        {yTicks.map(tick => (
          <g key={tick.y}>
            <line x1={left} x2={width - right} y1={tick.y} y2={tick.y} stroke="#E2E8F0" strokeWidth="1" />
            <text x={left - 8} y={tick.y + 4} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#64748B">
              {formatCompactCount(tick.value)}
            </text>
          </g>
        ))}
        {compareRecord?.bins.map((bin, index) => {
          const x = xFor(index);
          const barHeight = top + chartHeight - yFor(bin.count);
          return (
            <rect
              key={`compare-${bin.label}`}
              x={x + barWidth / 2}
              y={yFor(bin.count)}
              width={barWidth / 2}
              height={barHeight}
              rx="1.5"
              fill={compareColor}
              opacity={0.82}
              onMouseEnter={() => showTooltip(bin, index, compareRecord.year, compareRecord.name, barWidth / 2)}
              onMouseLeave={() => setTooltip(null)}
            >
              <title>{`${compareRecord.year} · ${bin.label}: ${formatNumber(bin.count)} (${bin.percentage}%)`}</title>
            </rect>
          );
        })}
        {record.bins.map((bin, index) => {
          const x = xFor(index);
          const barHeight = top + chartHeight - yFor(bin.count);
          const sideBySide = Boolean(compareRecord);
          return (
            <rect
              key={bin.label}
              x={x}
              y={yFor(bin.count)}
              width={sideBySide ? barWidth / 2 : barWidth}
              height={barHeight}
              rx="1.5"
              fill={primaryColor}
              opacity={0.92}
              onMouseEnter={() => showTooltip(bin, index, record.year, record.name)}
              onMouseLeave={() => setTooltip(null)}
            >
              <title>{`${record.year} · ${bin.label}: ${formatNumber(bin.count)} (${bin.percentage}%)`}</title>
            </rect>
          );
        })}
        {ticks.map(tick => {
          const x = left + (tick / record.scoreMax) * chartWidth;
          return (
            <g key={tick}>
              <line x1={x} x2={x} y1={top + chartHeight} y2={top + chartHeight + 5} stroke="#94A3B8" />
              <text x={x} y={height - 16} textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748B">{tick}</text>
            </g>
          );
        })}
        <text x={left + chartWidth / 2} y={height - 2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748B">Điểm</text>
        <text x="14" y={top + chartHeight / 2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748B" transform={`rotate(-90 14 ${top + chartHeight / 2})`}>
          Số lượng thí sinh
        </text>
      </svg>
      {tooltip && (
        <div
          className="pointer-events-none absolute z-40 min-w-48 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-xl shadow-[#00195A]/12"
          style={{
            left: `${tooltip.x}%`,
            top: tooltip.y,
            transform: tooltip.x > 78 ? 'translateX(-100%)' : 'translateX(-50%)',
          }}
        >
          <div className="font-extrabold text-[#0F172A]">{tooltip.objectName}</div>
          <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[#64748B]">
            <span>Năm</span>
            <span className="text-right font-bold text-[#31327E]">{tooltip.year}</span>
            <span>Khoảng điểm</span>
            <span className="text-right font-bold text-[#31327E]">{tooltip.range}</span>
            <span>Số thí sinh</span>
            <span className="text-right font-bold text-[#31327E]">{formatNumber(tooltip.count)}</span>
            <span>Tỷ lệ</span>
            <span className="text-right font-bold text-[#31327E]">{tooltip.percentage.toFixed(2)}%</span>
          </div>
        </div>
      )}
    </section>
  );
}

function StatsTable({ stats }: { stats: DistributionStats }) {
  const rows = stats.type === 'subject'
    ? [
        ['Số TS', formatNumber(stats.candidateCount)],
        ['ĐTB', stats.mean.toFixed(2)],
        ['Trung vị', stats.median.toFixed(2)],
        ['ĐLC', stats.std.toFixed(2)],
        ['MAD', stats.mad.toFixed(2)],
        ['<5', formatNumber(stats.underFiveCount ?? 0)],
        ['>=8', formatNumber(stats.eightPlusCount ?? 0)],
        ['Mode', stats.mode.toFixed(1)],
        ['Điểm 10', formatNumber(stats.perfectCount ?? 0)],
        ['Điểm 0', formatNumber(stats.zeroCount ?? 0)],
        ['<=1', formatNumber(stats.belowOneCount ?? 0)],
      ]
    : [
        ['Số TS đủ tổ hợp', formatNumber(stats.candidateCount)],
        ['ĐTB tổ hợp', stats.mean.toFixed(2)],
        ['Trung vị', stats.median.toFixed(2)],
        ['ĐLC', stats.std.toFixed(2)],
        ['MAD', stats.mad.toFixed(2)],
        ['<15', formatNumber(stats.underFifteenCount ?? 0)],
        ['>=24', formatNumber(stats.aboveTwentyFourCount ?? 0)],
        ['>=27', formatNumber(stats.aboveTwentySevenCount ?? 0)],
        ['Mode', stats.mode.toFixed(1)],
        ['Điểm tối đa', formatNumber(stats.maxScoreCount ?? 0)],
      ];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[#F5F7FB] px-5 py-4">
        <h3 className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#0F172A]">Bảng thống kê</h3>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {rows.map(([label, value], index) => (
            <tr key={label} className={index > 0 ? 'border-t border-slate-100' : ''}>
              <th className="px-5 py-3 text-left font-bold text-[#64748B]">{label}</th>
              <td className="px-5 py-3 text-right font-extrabold text-[#31327E]">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function CompareTable({ current, compare }: { current: DistributionStats; compare: DistributionStats }) {
  const rows = current.type === 'subject'
    ? [
        { label: 'Số TS', currentValue: current.candidateCount, compareValue: compare.candidateCount, kind: 'count' as const },
        { label: 'ĐTB', currentValue: current.mean, compareValue: compare.mean, kind: 'score' as const },
        { label: 'Trung vị', currentValue: current.median, compareValue: compare.median, kind: 'score' as const },
        { label: 'ĐLC', currentValue: current.std, compareValue: compare.std, kind: 'score' as const },
        { label: '<5', currentValue: current.underFiveCount ?? 0, compareValue: compare.underFiveCount ?? 0, kind: 'count' as const },
        { label: '>=8', currentValue: current.eightPlusCount ?? 0, compareValue: compare.eightPlusCount ?? 0, kind: 'count' as const },
        { label: 'Điểm 10', currentValue: current.perfectCount ?? 0, compareValue: compare.perfectCount ?? 0, kind: 'count' as const },
      ]
    : [
        { label: 'Số TS', currentValue: current.candidateCount, compareValue: compare.candidateCount, kind: 'count' as const },
        { label: 'ĐTB', currentValue: current.mean, compareValue: compare.mean, kind: 'score' as const },
        { label: 'Trung vị', currentValue: current.median, compareValue: compare.median, kind: 'score' as const },
        { label: 'ĐLC', currentValue: current.std, compareValue: compare.std, kind: 'score' as const },
        { label: '<15', currentValue: current.underFifteenCount ?? 0, compareValue: compare.underFifteenCount ?? 0, kind: 'count' as const },
        { label: '>=24', currentValue: current.aboveTwentyFourCount ?? 0, compareValue: compare.aboveTwentyFourCount ?? 0, kind: 'count' as const },
        { label: '>=27', currentValue: current.aboveTwentySevenCount ?? 0, compareValue: compare.aboveTwentySevenCount ?? 0, kind: 'count' as const },
      ];

  const formatCell = (value: number, kind: 'count' | 'score') => {
    if (kind === 'count') return formatNumber(Math.round(value));
    return value.toFixed(2);
  };

  const formatCompareDelta = (value: number, kind: 'count' | 'score') => {
    if (kind === 'count') return formatCountDelta(value);
    return formatDelta(value);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[#F5F7FB] px-5 py-4">
        <h3 className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#0F172A]">So sánh chỉ số</h3>
      </div>
      <table className="w-full table-fixed text-[12px] sm:text-sm">
        <thead className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#64748B] sm:text-xs">
          <tr>
            <th className="w-[28%] px-3 py-3 text-left">Chỉ số</th>
            <th className="w-[22%] px-2 py-3 text-right">{current.year}</th>
            <th className="w-[22%] px-2 py-3 text-right">{compare.year}</th>
            <th className="w-[28%] px-3 py-3 text-right">Δ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const delta = row.currentValue - row.compareValue;
            const deltaClass = Math.abs(delta) < 0.005 ? 'text-[#64748B]' : delta > 0 ? 'text-[#059669]' : 'text-[#EF4444]';
            return (
              <tr key={row.label} className="border-t border-slate-100">
                <th className="px-3 py-3 text-left font-bold text-[#0F172A]">{row.label}</th>
                <td className="px-2 py-3 text-right font-semibold text-[#31327E]">{formatCell(row.currentValue, row.kind)}</td>
                <td className="px-2 py-3 text-right font-semibold text-[#64748B]">{formatCell(row.compareValue, row.kind)}</td>
                <td className={`px-3 py-3 text-right font-extrabold ${deltaClass}`}>{formatCompareDelta(delta, row.kind)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}


function normalizeThreshold(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(30, Math.max(0, Math.round(value / SCORE_STEP) * SCORE_STEP));
}

function getThresholdCount(year: number, combinationKey: string, province: string, threshold: number) {
  const thresholdScore = normalizeThreshold(threshold);
  const rows = combinationProvinceThresholds.filter(row => (
    row.year === year
    && row.key === combinationKey
    && (province === ALL_PROVINCES || row.province === province)
  ));

  if (rows.length === 0) return { count: 0, sample: 0, rate: 0 };

  const thresholdIndex = Math.round(thresholdScore / SCORE_STEP);
  const count = rows.reduce((sum, row) => sum + (row.counts[thresholdIndex] ?? 0), 0);
  const sample = rows.reduce((sum, row) => sum + row.candidateCount, 0);

  return {
    count,
    sample,
    rate: sample > 0 ? (count / sample) * 100 : 0,
  };
}

function WhatIfAdmissionPanel() {
  const [year, setYear] = useState(2026);
  const [combinationKey, setCombinationKey] = useState('a00');
  const [province, setProvince] = useState(ALL_PROVINCES);
  const [threshold, setThreshold] = useState(24);
  const thresholdScore = normalizeThreshold(threshold);
  const currentStats = getThresholdCount(year, combinationKey, province, thresholdScore);
  const selectedProvinceLabel = province === ALL_PROVINCES ? 'Cả nước' : province;
  const yearPoints = YEARS.map(item => {
    const stats = getThresholdCount(item, combinationKey, province, thresholdScore);
    return { label: String(item), value: stats.sample > 0 ? stats.count : null };
  });
  const selectedCombination = COMBINATIONS.find(item => item.id === combinationKey);

  return (
    <section className="space-y-5 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-[#00195A]">Giả lập ngưỡng điểm xét tuyển</h3>
          <p className="mt-1 max-w-3xl text-sm font-medium text-[#64748B]">
            Chọn năm, tỉnh/thành, tổ hợp và ngưỡng điểm để đếm trực tiếp số thí sinh đạt mức điểm đó.
          </p>
        </div>
      </div>
      <FilterBar
        controls={[
          {
            label: 'Năm',
            value: String(year),
            options: YEARS.map(item => ({ label: String(item), value: String(item) })),
            onChange: value => setYear(Number(value)),
          },
          {
            label: 'Tỉnh/thành',
            value: province,
            options: [
              { label: 'Cả nước', value: ALL_PROVINCES },
              ...PROVINCE_OPTIONS.map(item => ({ label: item, value: item })),
            ],
            onChange: setProvince,
          },
          {
            label: 'Tổ hợp',
            value: combinationKey,
            options: COMBINATIONS.map(item => ({ label: item.name, value: item.id, description: item.subjects })),
            onChange: setCombinationKey,
          },
        ]}
        onReset={() => {
          setYear(2026);
          setProvince(ALL_PROVINCES);
          setCombinationKey('a00');
          setThreshold(24);
        }}
      />
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
          <div>
            <label className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#64748B]">Ngưỡng điểm</label>
            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="30"
                step="0.25"
                value={thresholdScore}
                onChange={event => setThreshold(normalizeThreshold(Number(event.target.value)))}
                className="w-full accent-[#594DA3]"
              />
              <input
                type="number"
                min="0"
                max="30"
                step="0.25"
                value={thresholdScore}
                onChange={event => setThreshold(normalizeThreshold(Number(event.target.value)))}
                className="h-10 w-20 rounded-lg border border-slate-200 px-2 text-right text-sm font-extrabold text-[#31327E] outline-none focus:border-[#826ACA]"
              />
            </div>
            {selectedCombination && <p className="mt-3 text-xs font-bold text-[#64748B]">{selectedCombination.name} - {selectedCombination.subjects}</p>}
            <p className="mt-2 text-xs font-semibold text-[#64748B]">
              {province === ALL_PROVINCES ? 'Đếm trực tiếp tất cả thí sinh có điểm tổ hợp đạt ngưỡng.' : 'Đếm trực tiếp thí sinh của tỉnh/thành có điểm tổ hợp đạt ngưỡng.'}
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-sky-700">Đạt ngưỡng</div>
              <div className="mt-2 text-2xl font-extrabold text-[#00195A]">{currentStats.count.toLocaleString('vi-VN')}</div>
              <div className="mt-1 text-xs font-semibold text-[#64748B]">thí sinh</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-emerald-700">Tỷ lệ</div>
              <div className="mt-2 text-2xl font-extrabold text-[#00195A]">{currentStats.rate.toFixed(2)}%</div>
              <div className="mt-1 text-xs font-semibold text-[#64748B]">trong mẫu đang lọc</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#64748B]">Mẫu đủ tổ hợp</div>
              <div className="mt-2 text-2xl font-extrabold text-[#00195A]">{currentStats.sample.toLocaleString('vi-VN')}</div>
              <div className="mt-1 text-xs font-semibold text-[#64748B]">{selectedProvinceLabel}, năm {year}</div>
            </div>
          </div>
        </div>
      </section>
      <ChartCard title={`Số thí sinh đạt từ ${thresholdScore.toFixed(2)} điểm theo năm - ${selectedProvinceLabel}`}>
        <SimpleBarChart points={yearPoints} color="#0E7490" />
      </ChartCard>
    </section>
  );
}

function combinationDescription(key: string) {
  return COMBINATIONS.find(combination => combination.id === key)?.subjects;
}

function formatHistogramData(record: DistributionRecord, compareRecord?: DistributionRecord) {
  const formatRecord = (item: DistributionRecord) => [
    `${item.name} - ${item.year}${item.province ? ` - ${item.province}` : ''}`,
    ...item.bins.map(bin => `- ${bin.label}: ${formatNumber(bin.count)} thí sinh (${bin.percentage.toFixed(2)}%)`),
  ].join('\\n');

  return [formatRecord(record), compareRecord ? formatRecord(compareRecord) : ''].filter(Boolean).join('\\n\\n');
}

export function DistributionTab() {
  const [detailYear, setDetailYear] = useState(2026);
  const [detailType, setDetailType] = useState<DistributionKind>('subject');
  const [detailKey, setDetailKey] = useState('toan');
  const [detailProvince, setDetailProvince] = useState(ALL_PROVINCES);
  const [compareType, setCompareType] = useState<DistributionKind>('subject');
  const [compareKey, setCompareKey] = useState('toan');
  const [compareProvince, setCompareProvince] = useState(ALL_PROVINCES);
  const [primaryYear, setPrimaryYear] = useState(2026);
  const [secondaryYear, setSecondaryYear] = useState(2025);

  const detailRecord = findRecord(detailType, detailYear, detailKey, detailProvince);
  const detailStats = findStats(detailType, detailYear, detailKey, detailProvince);
  const detailSubjects = subjectsForYear(detailYear);
  const compareSubjects = subjectsForYearComparison(primaryYear, secondaryYear);
  const primaryRecord = findRecord(compareType, primaryYear, compareKey, compareProvince);
  const secondaryRecord = findRecord(compareType, secondaryYear, compareKey, compareProvince);
  const primaryStats = findStats(compareType, primaryYear, compareKey, compareProvince);
  const secondaryStats = findStats(compareType, secondaryYear, compareKey, compareProvince);
  const detailFilterContext = [
    `N\u0103m: ${detailYear}`,
    `Lo\u1ea1i: ${detailType === 'subject' ? 'M\u00f4n h\u1ecdc' : 'T\u1ed5 h\u1ee3p'}`,
    `\u0110\u1ed1i t\u01b0\u1ee3ng: ${detailRecord?.name ?? detailKey}`,
    `T\u1ec9nh/th\u00e0nh: ${provinceLabel(detailProvince)}`,
  ];
  const compareFilterContext = [
    `Lo\u1ea1i: ${compareType === 'subject' ? 'M\u00f4n h\u1ecdc' : 'T\u1ed5 h\u1ee3p'}`,
    `\u0110\u1ed1i t\u01b0\u1ee3ng: ${primaryRecord?.name ?? compareKey}`,
    `N\u0103m ch\u00ednh: ${primaryYear}`,
    `So v\u1edbi n\u0103m: ${secondaryYear}`,
    `T\u1ec9nh/th\u00e0nh: ${provinceLabel(compareProvince)}`,
  ];

  return (
    <DashboardShell title="Phổ điểm & Tổ hợp" question="Khám phá phân phối điểm theo môn, tổ hợp và so sánh giữa các năm.">
      <section className="space-y-5">
        <h3 className="text-lg font-extrabold text-[#00195A]">Phân phối chi tiết</h3>
        <FilterBar
          controls={[
            {
              label: 'Năm',
              value: String(detailYear),
              options: YEARS.map(year => ({ label: String(year), value: String(year) })),
              onChange: value => {
                const nextYear = Number(value);
                setDetailYear(nextYear);
                if (detailType === 'subject') setDetailKey(firstValidSubject(subjectsForYear(nextYear), detailKey));
              },
            },
            {
              label: 'Loại',
              value: detailType,
              options: [
                { label: 'Môn học', value: 'subject' },
                { label: 'Tổ hợp', value: 'combination' },
              ],
              onChange: value => {
                const nextType = value as DistributionKind;
                setDetailType(nextType);
                setDetailKey(nextType === 'subject' ? 'toan' : 'a00');
              },
            },
            {
              label: detailType === 'subject' ? 'Môn học' : 'Tổ hợp',
              value: detailKey,
              options: optionsFor(detailType, detailSubjects),
              onChange: setDetailKey,
            },
            {
              label: 'T\u1ec9nh/th\u00e0nh',
              value: detailProvince,
              options: [
                { label: 'C\u1ea3 n\u01b0\u1edbc', value: ALL_PROVINCES },
                ...PROVINCE_OPTIONS.map(item => ({ label: item, value: item })),
              ],
              onChange: setDetailProvince,
            },
          ]}
          onReset={() => {
            setDetailYear(2026);
            setDetailType('subject');
            setDetailKey('toan');
            setDetailProvince(ALL_PROVINCES);
          }}
        />
        {detailType === 'combination' && detailKey && (
          <p className="text-xs font-bold text-[#64748B]">{detailKey.toUpperCase()} — {combinationDescription(detailKey)}</p>
        )}
        {detailRecord && detailStats && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_360px]">
            <DistributionHistogram
              title={`${detailType === 'subject' ? 'Phổ điểm môn' : 'Phổ điểm tổ hợp'} ${detailRecord.name} năm ${detailYear} - ${provinceLabel(detailProvince)}`}
              record={detailRecord}
              action={(
                <ChartAIInsight
                  title={`${detailType === 'subject' ? 'Phổ điểm môn' : 'Phổ điểm tổ hợp'} ${detailRecord.name} năm ${detailYear} - ${provinceLabel(detailProvince)}`}
                  filters={detailFilterContext}
                  data={formatHistogramData(detailRecord)}
                  task="Hãy phân tích hình dạng phổ điểm, khoảng điểm tập trung nhiều thí sinh nhất, nhóm điểm cao/thấp và điểm bất thường nếu có."
                />
              )}
            />
            <StatsTable stats={detailStats} />
          </div>
        )}
      </section>

      <WhatIfAdmissionPanel />

      <section className="space-y-5 pt-2">
        <h3 className="text-lg font-extrabold text-[#00195A]">So sánh phân phối theo năm</h3>
        <FilterBar
          controls={[
            {
              label: 'Loại',
              value: compareType,
              options: [
                { label: 'Môn học', value: 'subject' },
                { label: 'Tổ hợp', value: 'combination' },
              ],
              onChange: value => {
                const nextType = value as DistributionKind;
                setCompareType(nextType);
                setCompareKey(nextType === 'subject' ? 'toan' : 'a00');
              },
            },
            {
              label: compareType === 'subject' ? 'Môn học' : 'Tổ hợp',
              value: compareKey,
              options: optionsFor(compareType, compareSubjects),
              onChange: setCompareKey,
            },
            {
              label: 'T\u1ec9nh/th\u00e0nh',
              value: compareProvince,
              options: [
                { label: 'C\u1ea3 n\u01b0\u1edbc', value: ALL_PROVINCES },
                ...PROVINCE_OPTIONS.map(item => ({ label: item, value: item })),
              ],
              onChange: setCompareProvince,
            },
            {
              label: 'Năm chính',
              value: String(primaryYear),
              options: YEARS.map(year => ({ label: String(year), value: String(year) })),
              onChange: value => {
                const nextYear = Number(value);
                setPrimaryYear(nextYear);
                if (nextYear === secondaryYear) setSecondaryYear(nextYear === 2026 ? 2025 : 2026);
                if (compareType === 'subject') {
                  const nextSecondaryYear = nextYear === secondaryYear ? (nextYear === 2026 ? 2025 : 2026) : secondaryYear;
                  setCompareKey(firstValidSubject(subjectsForYearComparison(nextYear, nextSecondaryYear), compareKey));
                }
              },
            },
            {
              label: 'So với năm',
              value: String(secondaryYear),
              options: YEARS.filter(year => year !== primaryYear).map(year => ({ label: String(year), value: String(year) })),
              onChange: value => {
                const nextYear = Number(value);
                setSecondaryYear(nextYear);
                if (compareType === 'subject') setCompareKey(firstValidSubject(subjectsForYearComparison(primaryYear, nextYear), compareKey));
              },
            },
          ]}
          onReset={() => {
            setCompareType('subject');
            setCompareKey('toan');
            setCompareProvince(ALL_PROVINCES);
            setPrimaryYear(2026);
            setSecondaryYear(2025);
          }}
        />
        {compareType === 'combination' && compareKey && (
          <p className="text-xs font-bold text-[#64748B]">{compareKey.toUpperCase()} — {combinationDescription(compareKey)}</p>
        )}
        {primaryRecord && secondaryRecord && primaryStats && secondaryStats && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_0.85fr]">
            <DistributionHistogram
              title={`${primaryRecord.name}: ${primaryYear} so v\u1edbi ${secondaryYear} - ${provinceLabel(compareProvince)}`}
              record={primaryRecord}
              compareRecord={secondaryRecord}
              action={(
                <ChartAIInsight
                  title={`${primaryRecord.name}: ${primaryYear} so v\u1edbi ${secondaryYear} - ${provinceLabel(compareProvince)}`}
                  filters={compareFilterContext}
                  data={formatHistogramData(primaryRecord, secondaryRecord)}
                  task="Hãy so sánh hai phổ điểm, nêu khoảng điểm thay đổi rõ nhất, năm nào có phân phối tốt hơn và điểm cần chú ý khi đọc biểu đồ."
                />
              )}
            />
            <CompareTable current={primaryStats} compare={secondaryStats} />
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
