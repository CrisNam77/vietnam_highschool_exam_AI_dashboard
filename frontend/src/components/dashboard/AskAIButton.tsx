type AskAIButtonProps = {
  onClick: () => void;
  loading?: boolean;
};

export function AskAIButton({ onClick, loading = false }: AskAIButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#C7B7F5] bg-[#F8F7FF] px-3 text-xs font-extrabold text-[#594DA3] shadow-sm transition hover:border-[#AD88F1] hover:bg-[#F3F0FF] disabled:cursor-wait disabled:opacity-70"
      title={'Gửi dữ liệu biểu đồ hiện tại sang trợ lý AI'}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white text-[#594DA3]">AI</span>
      <span>{loading ? 'Đang hỏi' : 'Hỏi AI'}</span>
    </button>
  );
}
