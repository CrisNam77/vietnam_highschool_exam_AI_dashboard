'use client';

import { useState } from 'react';
import { candidatesByYear, nationalAverageByYear, overviewKpis, PROGRAMS, subjectAverages, subjectYearMatrix } from '@/data/dashboardData';
import { subjectsForProgram } from '@/data/dashboardSchema';
import type { Program, YearOption } from '@/types/dashboard';
import { ChartAIInsight } from './ChartAIInsight';
import { formatChartPoints } from './chartAI';
import { ChartCard, SimpleBarChart, SimpleLineChart } from './charts';
import { DashboardShell } from './DashboardShell';
import { FilterBar } from './FilterBar';
import { KpiCard } from './KpiCard';

const COLORS = ['#00195A', '#594DA3', '#826ACA', '#AD88F1'];

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function hasFiniteValue<T extends { value: number | null }>(item: T): item is T & { value: number } {
  return isFiniteNumber(item.value);
}

export function OverviewTab() {
  const [year, setYear] = useState<YearOption>('all');
  const [program, setProgram] = useState<Program>('all');

  // Derive which years actually have data for the selected program
  const availableYears = candidatesByYear
    .filter(item => item.program === program)
    .map(item => item.year)
    .sort((a, b) => a - b);

  // When program changes: keep year if still valid, else reset to 'all'
  const handleProgramChange = (nextProgram: string) => {
    const p = nextProgram as Program;
    setProgram(p);
    if (year !== 'all') {
      const yearsForP = candidatesByYear
        .filter(item => item.program === p)
        .map(item => item.year);
      if (!yearsForP.includes(year as number)) setYear('all');
    }
  };

  const availableSubjectIds = new Set(subjectsForProgram(program).map(subject => subject.id));

  const scopedSubjectAverages = (year === 'all'
    ? subjectAverages.filter(item => item.program === program)
    : subjectYearMatrix
        .filter(item => item.year === year && item.program === program)
        .map(item => ({ subjectId: item.subjectId, subjectName: item.subjectName, value: item.average })))
    .filter((item): item is typeof item & { value: number } => availableSubjectIds.has(item.subjectId) && hasFiniteValue(item));

  const scopedCandidates = candidatesByYear
    .filter(item => (year === 'all' || item.year === year) && item.program === program)
    .map(item => ({ label: String(item.year), value: item.value }));

  const average = scopedSubjectAverages.length > 0
    ? scopedSubjectAverages.reduce((sum, item) => sum + item.value, 0) / scopedSubjectAverages.length
    : null;
  const totalCandidates = scopedCandidates.reduce((sum, item) => sum + item.value, 0);
  const nationalAveragePoints = nationalAverageByYear
    .filter(item => (year === 'all' || item.year === year) && item.program === program)
    .map(item => ({ label: String(item.year), value: item.value }));
  const subjectAveragePoints = scopedSubjectAverages.map(item => ({ label: item.subjectName, value: item.value }));
  const filterContext = [`Năm: ${year === 'all' ? 'Tất cả' : year}`, `Chương trình: ${program}`];

  const kpis = overviewKpis.map(item => {
    if (item.label === 'Điểm TB toàn quốc') {
      return { ...item, value: average === null ? '—' : average.toFixed(2) };
    }
    if (item.label === 'Tổng số thí sinh') {
      const valStr = totalCandidates >= 1000000 
        ? `${(totalCandidates / 1000000).toFixed(2)} triệu` 
        : totalCandidates.toLocaleString('vi-VN');
      return { ...item, value: valStr };
    }
    if (item.label === 'Giai đoạn') {
      return { ...item, value: year === 'all' ? '2022-2026' : String(year) };
    }
    return item;
  });

  return (
    <DashboardShell title="Tổng quan" question="Tóm tắt nhanh quy mô dữ liệu, điểm trung bình và xu hướng chung toàn quốc.">
      <FilterBar
        controls={[
          {
            label: 'Năm',
            value: String(year),
            options: [
              { label: 'Tất cả', value: 'all' },
              ...availableYears.map(y => ({ label: String(y), value: String(y) })),
            ],
            onChange: value => setYear(value === 'all' ? 'all' : Number(value) as YearOption),
          },
          {
            label: 'Chương trình',
            value: program,
            options: [{ label: 'Tất cả', value: 'all' }, ...PROGRAMS.map(item => ({ label: item, value: item }))],
            onChange: handleProgramChange,
          },
        ]}
        onReset={() => {
          setYear('all');
          setProgram('all');
        }}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpis.map(item => <KpiCard key={item.label} item={item} />)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <ChartCard
          title="Điểm trung bình toàn quốc theo năm"
          action={(
            <ChartAIInsight
              title={'Điểm trung bình toàn quốc theo năm'}
              filters={filterContext}
              data={formatChartPoints(nationalAveragePoints)}
              task={'Hãy phân tích xu hướng điểm trung bình qua các năm, nêu năm cao nhất/thấp nhất và giai đoạn biến động đáng chú ý.'}
            />
          )}
        >
          <SimpleLineChart
            valueMode="score"
            series={[{ name: 'Điểm TB', color: COLORS[1], points: nationalAveragePoints }]}
          />
        </ChartCard>
        <ChartCard
          title="Số thí sinh theo năm"
          action={(
            <ChartAIInsight
              title={'Số thí sinh theo năm'}
              filters={filterContext}
              data={formatChartPoints(scopedCandidates)}
              task={'Hãy phân tích sự thay đổi quy mô thí sinh qua các năm, chỉ ra năm có quy mô lớn nhất/nhỏ nhất và mức chênh lệch nổi bật.'}
            />
          )}
        >
          <SimpleBarChart points={scopedCandidates} color="#00195A" />
        </ChartCard>
      </div>

      <ChartCard
        title="Điểm trung bình theo môn"
          action={(
            <ChartAIInsight
              title={'Điểm trung bình theo môn'}
              filters={filterContext}
              data={formatChartPoints(subjectAveragePoints)}
              task={'Hãy so sánh điểm trung bình giữa các môn, chỉ ra môn cao nhất, thấp nhất, nhóm môn nổi bật và khoảng cách đáng chú ý.'}
            />
          )}
      >
        <SimpleBarChart points={subjectAveragePoints} color="#826ACA" />
      </ChartCard>
    </DashboardShell>
  );
}
