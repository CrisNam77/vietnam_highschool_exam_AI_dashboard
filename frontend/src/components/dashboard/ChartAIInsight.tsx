'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AskAIButton } from './AskAIButton';
import { buildChartPrompt } from './chartAI';

type ChartAIInsightProps = {
  title: string;
  filters: string[];
  data: string;
  task: string;
};

const API_BASE = '/api/backend';

async function postJson(endpoint: string, payload: object) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`HTTP ${response.status}: ${detail}`);
  }

  return response.json();
}

export function ChartAIInsight({ title, filters, data, task }: ChartAIInsightProps) {
  const [answer, setAnswer] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const askAI = async () => {
    const prompt = buildChartPrompt({ title, filters, data, task });
    setOpen(true);
    setLoading(true);
    setError('');

    try {
      const result = await postJson('/api/ai/chart-insight', { prompt }) as { answer?: string };
      const nextAnswer = result.answer?.trim() || 'AI chưa trả về được nhận xét cho biểu đồ này.';
      setAnswer(nextAnswer);
      await postJson('/api/logs/event', {
        prompt,
        explanation: nextAnswer,
        status: 'success',
        output: nextAnswer,
        event_type: 'chart_insight',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gọi được AI cho biểu đồ này.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex justify-end">
      <AskAIButton onClick={askAI} loading={loading} />
      {open && (
        <div className="absolute right-0 top-11 z-40 w-[min(440px,calc(100vw-3rem))] overflow-hidden rounded-xl border border-[#DDE3EE] bg-white text-left shadow-2xl shadow-[#00195A]/18">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-[#F8FAFC] px-4 py-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#594DA3]">AI insight</p>
              <p className="mt-0.5 line-clamp-1 text-xs font-bold text-[#0F172A]">{title}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-[#64748B] transition hover:bg-white hover:text-[#0F172A]"
              aria-label="Đóng nhận xét AI"
            >
              x
            </button>
          </div>
          <div className="max-h-80 overflow-auto px-4 py-3 text-sm leading-6 text-[#334155]">
            {loading && <p className="font-semibold text-[#64748B]">AI đang đọc số liệu biểu đồ...</p>}
            {!loading && error && <p className="font-semibold text-rose-600">{error}</p>}
            {!loading && !error && answer && (
              <div className="prose prose-sm max-w-none prose-headings:mb-2 prose-headings:text-[#00195A] prose-p:my-2 prose-strong:text-[#0F172A]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
