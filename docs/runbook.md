# Local Runbook

Runbook này mô tả cách chạy local hai service chính: FastAPI Backend và Next.js Frontend.

## Prerequisites

- Python 3.10+
- Node.js và npm
- Git
- OpenRouter API key nếu muốn dùng AI generate thật

## 1. Setup Python Backend

```bash
python -m venv .venv
```

Windows:

```cmd
.venv\Scripts\activate
pip install -r requirements.txt
```

Linux/WSL:

```bash
source .venv/bin/activate
pip install -r requirements.txt
```

## 2. Setup Environment

Tạo `.env` local từ `.env.example`:

```cmd
copy .env.example .env
```

Nếu dùng AI Assistant thật:

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=openai/gpt-4.1-mini
```

Không commit `.env`.

## 3. Run FastAPI Backend

```cmd
scripts\windows\start_backend.cmd
```

Hoặc chạy thủ công:

```bash
uvicorn backend.app.main:app --reload --port 8001
```

Backend docs: `http://localhost:8001/docs`.

## 4. Setup Next.js Frontend

```bash
cd frontend
npm install
```

## 5. Prepare Dashboard Data

Repo đã commit `frontend/src/data/data.ts`, vì vậy dashboard có thể chạy ngay sau khi clone mà không cần generate lại dữ liệu tĩnh.

Khi dữ liệu nguồn thay đổi, đặt raw files trong `data/raw/`, rebuild processed dataset và sinh lại module TypeScript:

```bash
python scripts/build_final_data.py
python scripts/generate_dashboard_json.py
```

`frontend/src/data/data.ts` là file generated, không chỉnh thủ công.

AI execution đọc DataFrame đầy đủ từ `DATA_PATH`, mặc định:

```text
data/processed/final_data.csv
```

File này lớn nên không commit.

## 6. Run Next.js Frontend

```cmd
scripts\windows\start_frontend.cmd
```

Hoặc chạy từ `frontend/`:

```bash
npm run dev
```

Frontend: `http://localhost:3000`.

Ghi chú:

- Frontend gọi backend qua proxy `/api/backend/...`.
- Backend target mặc định là `http://localhost:8001`.
- Có thể override bằng `BACKEND_URL` hoặc `NEXT_PUBLIC_API_URL`.

## 7. Demo Trợ Lý AI

Checklist:

- Backend chạy ở port `8001`.
- Frontend chạy ở port `3000`.
- Có `.env` và `OPENROUTER_API_KEY` nếu muốn generate code thật.
- Có `data/processed/final_data.csv` nếu muốn execute phân tích thật.
- Mở tab Trợ lý AI, nhập câu hỏi, kiểm tra code chờ duyệt, sau đó hủy hoặc phê duyệt thực thi.

## 8. Demo Dashboard Pages

Frontend có 5 khu vực chính:

1. Tổng quan
2. Xu hướng & Môn học
3. Phổ điểm & Tổ hợp
4. Địa phương & Vùng miền
5. Trợ lý AI

## 9. Troubleshooting

- AI generate không trả code: kiểm tra `OPENROUTER_API_KEY`, quota và model.
- Execute thiếu dữ liệu: kiểm tra `DATA_PATH` và `data/processed/final_data.csv`.
- Frontend không gọi được backend: kiểm tra `BACKEND_URL`, `NEXT_PUBLIC_API_URL` và port `8001`.
- Frontend thiếu dependencies: chạy `npm install` trong `frontend/`.

## 10. Checks

Backend/pipeline:

```bash
python -m compileall backend src scripts tests
pytest -q
python scripts/run_checks.py
```

Frontend:

```bash
cd frontend
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

Playwright E2E cần browser và backend phù hợp.

## Local URLs

```text
Next.js Frontend: http://localhost:3000
FastAPI Backend: http://localhost:8001
FastAPI Docs: http://localhost:8001/docs
```

## Notes

- Logs backend hiện lưu JSON local tại `data/logs/interaction_history.json`.
- Chat history frontend lưu trong `localStorage`.
- Không commit `.env`, API key, data raw/processed, logs hoặc output sinh tự động.