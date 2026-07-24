'use client';

import { useMemo, useState } from 'react';
import { provinceRankings, REGIONS, regionAverages, YEARS } from '@/data/dashboardData';
import { subjectsForYear } from '@/data/dashboardSchema';
import type { ProvinceRanking } from '@/types/dashboard';
import { ChartAIInsight } from './ChartAIInsight';
import { formatChartPoints } from './chartAI';
import { ChartCard, SimpleBarChart, SimpleHorizontalBarChart } from './charts';
import { DashboardShell } from './DashboardShell';
import { FilterBar } from './FilterBar';
import { RankingTable } from './RankingTable';

type Direction = 'highest' | 'lowest';

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function aggregateProvinceRows(rows: ProvinceRanking[], subjectId: string): ProvinceRanking[] {
  if (subjectId !== 'aggregate') return rows.filter(row => row.subjectId === subjectId);

  const grouped = new Map<string, ProvinceRanking[]>();
  rows.forEach(row => {
    const key = `${row.province}-${row.year}`;
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  });

  return [...grouped.values()].map(items => {
    const first = items[0];
    const average = items.reduce((sum, item) => sum + item.average, 0) / items.length;
    const candidates = Math.round(items.reduce((sum, item) => sum + item.candidates, 0) / items.length);
    return {
      ...first,
      subjectId: 'aggregate',
      subjectName: 'Tổng hợp',
      average: Number(average.toFixed(2)),
      candidates,
    };
  });
}

export function RegionTab() {
  const [year, setYear] = useState(2026);
  const [subjectId, setSubjectId] = useState('aggregate');
  const [regionId, setRegionId] = useState('all');
  const [topN, setTopN] = useState(10);
  const [direction, setDirection] = useState<Direction>('highest');
  const availableSubjects = useMemo(() => subjectsForYear(year), [year]);
  const availableSubjectIds = useMemo(() => new Set(availableSubjects.map(subject => subject.id)), [availableSubjects]);

  const scopedRows = useMemo(() => {
    const byYear = provinceRankings.filter(row => row.year === year && availableSubjectIds.has(row.subjectId));
    return aggregateProvinceRows(byYear, subjectId).filter(row => regionId === 'all' || row.regionId === regionId);
  }, [availableSubjectIds, year, subjectId, regionId]);

  const rankedRows = [...scopedRows].sort((a, b) => direction === 'highest' ? b.average - a.average : a.average - b.average);
  const topRows = rankedRows.slice(0, topN);
  const regionPoints = REGIONS.map(region => {
    const regionItems = regionAverages.filter(item =>
      item.year === year
      && item.regionId === region.id
      && availableSubjectIds.has(item.subjectId)
      && (subjectId === 'aggregate' || item.subjectId === subjectId)
    );
    const values = regionItems.map(item => item.average).filter(isFiniteNumber);
    const value = values.length > 0 ? values.reduce((sum, item) => sum + item, 0) / values.length : null;
    return { label: region.name, value: value === null ? null : Number(value.toFixed(2)) };
  });
  const topProvincePoints = topRows.map(row => ({ label: row.province, value: row.average }));
  const selectedSubjectName = subjectId === 'aggregate'
    ? 'T\u1ed5ng h\u1ee3p'
    : availableSubjects.find(subject => subject.id === subjectId)?.name ?? subjectId;
  const selectedRegionName = regionId === 'all'
    ? 'To\u00e0n qu\u1ed1c'
    : REGIONS.find(region => region.id === regionId)?.name ?? regionId;
  const filterContext = [
    `N\u0103m: ${year}`,
    `M\u00f4n h\u1ecdc: ${selectedSubjectName}`,
    `V\u00f9ng mi\u1ec1n: ${selectedRegionName}`,
    `X\u1ebfp h\u1ea1ng: ${direction === 'highest' ? 'Cao nh\u1ea5t' : 'Th\u1ea5p nh\u1ea5t'}`,
    `Top N: ${topN}`,
  ];

  return (
    <DashboardShell
      title="Địa phương & Vùng miền"
      question="So sánh kết quả thi theo tỉnh/thành và vùng miền."
    >
      <FilterBar
        controls={[
          {
            label: 'Năm',
            value: String(year),
            options: YEARS.map(item => ({ label: String(item), value: String(item) })),
            onChange: value => {
              const nextYear = Number(value);
              setYear(nextYear);
              if (subjectId !== 'aggregate' && !subjectsForYear(nextYear).some(subject => subject.id === subjectId)) setSubjectId('aggregate');
            },
          },
          {
            label: 'Môn học',
            value: subjectId,
            options: [{ label: 'Tổng hợp', value: 'aggregate' }, ...availableSubjects.map(subject => ({ label: subject.name, value: subject.id }))],
            onChange: setSubjectId,
          },
          {
            label: 'Vùng miền',
            value: regionId,
            options: [{ label: 'Toàn quốc', value: 'all' }, ...REGIONS.map(region => ({ label: region.name, value: region.id }))],
            onChange: setRegionId,
          },
          {
            label: 'Top N',
            value: String(topN),
            options: [5, 10, 20].map(item => ({ label: String(item), value: String(item) })),
            onChange: value => setTopN(Number(value)),
          },
          {
            label: 'Xếp hạng',
            value: direction,
            options: [
              { label: 'Cao nhất', value: 'highest' },
              { label: 'Thấp nhất', value: 'lowest' },
            ],
            onChange: value => setDirection(value as Direction),
          },
        ]}
        onReset={() => {
          setYear(2026);
          setSubjectId('aggregate');
          setRegionId('all');
          setTopN(10);
          setDirection('highest');
        }}
      />

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <ChartCard
          title={`${direction === 'highest' ? 'Top' : 'Bottom'} tỉnh/thành theo điểm TB`}
          action={(
            <ChartAIInsight
              title={`${direction === 'highest' ? 'Top' : 'Bottom'} tỉnh/thành theo điểm TB`}
              filters={filterContext}
              data={formatChartPoints(topProvincePoints)}
              task="Hãy nhận xét các tỉnh/thành nổi bật theo điểm trung bình, nêu tỉnh cao/thấp nhất trong danh sách và khoảng cách đáng chú ý."
            />
          )}
        >
          <SimpleHorizontalBarChart
            direction={direction}
            points={topProvincePoints}
          />
        </ChartCard>
        <ChartCard
          title="Điểm TB theo vùng miền"
          action={(
            <ChartAIInsight
              title="Điểm TB theo vùng miền"
              filters={filterContext}
              data={formatChartPoints(regionPoints)}
              task="Hãy so sánh điểm trung bình giữa các vùng miền, nêu vùng cao nhất, thấp nhất và mức chênh lệch đáng chú ý."
            />
          )}
        >
          <SimpleBarChart points={regionPoints} color="#594DA3" />
        </ChartCard>
      </div>

      <RankingTable rows={rankedRows} />
    </DashboardShell>
  );
}
