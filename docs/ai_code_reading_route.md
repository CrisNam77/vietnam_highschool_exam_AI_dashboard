# Lộ Trình Đọc Code Module AI

Tài liệu này mô tả luồng chạy thật của module AI trong phiên bản hiện tại.

## 1. Luồng tổng quan

```text
User nhập prompt ở Next.js
-> Frontend gọi proxy /api/backend/...
-> FastAPI nhận POST /api/ai/generate
-> OpenRouter sinh explanation + Python code
-> Frontend hiển thị code chờ duyệt
-> User bấm Chấp nhận & Thực thi
-> FastAPI nhận POST /api/execute
-> Backend chạy code trên DataFrame df
-> Backend gom stdout, stderr, plot base64 và analysis
-> Lưu log JSON
-> Frontend hiển thị insight, bảng, biểu đồ và code
```

## 2. Backend entry point

- `backend/app/main.py`: khởi tạo FastAPI, CORS và router.
- `backend/app/api/router.py`: gắn health, AI, execution, attachments, logs và report routes.
- `backend/app/core/config.py`: đọc `.env`, gồm `DATA_PATH`, `LOG_PATH`, OpenRouter config, CORS và Hugging Face dataset repo.

## 3. Sinh code AI

- `backend/app/api/routes/ai.py`: endpoint `POST /api/ai/generate`.
- `backend/app/schemas/ai.py`: request/response schema.
- `backend/app/services/ai_service.py`: system instruction, gọi OpenRouter, parse JSON/code block, fallback khi thiếu API key.

## 4. Thực thi code

- `backend/app/api/routes/execution.py`: endpoint `POST /api/execute` và alias `/api/run`.
- `backend/app/services/execution_service.py`: chuẩn hóa code, tạo globals, capture stdout/stderr, render plot base64, helper `print_table`.
- `src/viz.py`: load data và các helper biểu đồ dùng trong notebook/AI runtime.

## 5. Logging và lịch sử

- Backend log lưu JSON local tại `data/logs/interaction_history.json` qua `backend/app/services/log_service.py`.
- Frontend chat history lưu trong `localStorage`, không phụ thuộc database.

## 6. Frontend

- `frontend/src/app/page.tsx`: dashboard shell, tab AI, duyệt code, execute, history và API docs trong UI.
- `frontend/src/app/api/backend/[...path]/route.ts`: proxy sang FastAPI bằng `BACKEND_URL` hoặc `NEXT_PUBLIC_API_URL`.
- `frontend/src/data/data.ts`: TypeScript data module generated được commit để dashboard chạy ngay.

## 7. Tests nên chạy

```bash
pytest -q
cd frontend
npm run lint
npm run typecheck
npm run build
```

E2E Playwright chạy bằng `npm run test:e2e` khi có browser/backend phù hợp.