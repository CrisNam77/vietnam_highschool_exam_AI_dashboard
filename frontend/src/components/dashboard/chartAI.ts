import type { ChartPoint, LineSeries } from '@/types/dashboard';

export type AskAIHandler = (prompt: string) => void;

function formatValue(value: number | null) {
  if (value === null || !Number.isFinite(value)) return 'Không có dữ liệu';
  return Number.isInteger(value) ? value.toLocaleString('vi-VN') : value.toFixed(2);
}

export function formatChartPoints(points: ChartPoint[]) {
  return points.map(point => `- ${point.label}: ${formatValue(point.value)}`).join('\n');
}

export function formatLineSeries(series: LineSeries[]) {
  return series
    .map(item => [item.name, ...item.points.map(point => `- ${point.label}: ${formatValue(point.value)}`)].join('\n'))
    .join('\n\n');
}

export function buildChartPrompt({ title, filters, data, task }: {
  title: string;
  filters: string[];
  data: string;
  task: string;
}) {
  return [
    `Phân tích biểu đồ: ${title}`,
    '',
    'Bộ lọc hiện tại:',
    ...filters.map(item => `- ${item}`),
    '',
    'Dữ liệu biểu đồ:',
    data,
    '',
    'Yêu cầu phân tích:',
    task,
    '',
    'Hãy trả lời trực tiếp bằng tiếng Việt, không sinh code.',
    'Trình bày 4 phần ngắn: (1) nhận xét chính, (2) con số nổi bật, (3) điểm bất thường/nên chú ý, (4) kết luận.',
    'Chỉ sử dụng đúng số liệu được cung cấp ở trên; không tự thêm số liệu, hình ảnh hoặc giả định khác.',
  ].join('\n');
}
