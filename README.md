---
title: THPT Exam AI Backend
emoji: 📊
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Vietnam High School Exam AI Dashboard

Dashboard phân tích và trực quan hóa điểm thi tốt nghiệp THPT Việt Nam giai đoạn 2022-2026. Dự án dùng Next.js cho giao diện dashboard, FastAPI cho backend AI/execution, và Python cho pipeline xử lý dữ liệu.

## Kiến Trúc

```text
Next.js Frontend
├── Tổng quan
├── Xu hướng & Môn học
├── Phổ điểm & Tổ hợp
├── Địa phương & Vùng miền
├── Trợ lý AI
└── Proxy /api/backend/... sang FastAPI

FastAPI Backend
├── AI generate API
├── Execution API
├── Attachment API
├── Logs API
└── Đọc DataFrame từ DATA_PATH khi chạy phân tích AI

Python Pipeline
├── src/load_data.py
├── src/clean_data.py
├── src/feature_engineering.py
├── src/metrics.py
└── scripts/generate_dashboard_json.py
```

## Công Nghệ

- Frontend: Next.js, TypeScript, React, Tailwind CSS.
- Backend: FastAPI, Pandas, NumPy, Matplotlib, Seaborn.
- AI: OpenRouter API, sinh code Python ở trạng thái chờ duyệt trước khi thực thi.
- Lưu lịch sử: chat session ở `localStorage`; interaction log backend ở JSON local `data/logs/interaction_history.json`.
- Dữ liệu dashboard: `frontend/src/data/data.ts` là TypeScript module được sinh tự động và được commit để dashboard chạy ngay sau khi clone.

## Cấu Trúc Chính

```text
backend/app/             # FastAPI backend
frontend/                # Next.js frontend
frontend/src/data/       # Schema, adapter và data.ts generated cho dashboard
src/                     # Data pipeline, metrics, visualization helpers
scripts/                 # Script build data, generate dashboard data, checks
notebook/                # Notebook phân tích
notebook/assets/         # SVG được notebook tham chiếu
reports/                 # Báo cáo dữ liệu và AI/dashboard
docs/                   # API contract, data schema, runbook
tests/                  # Unit tests backend/pipeline
```

## Cài Đặt

Python:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Frontend:

```bash
cd frontend
npm install
```

Tạo file môi trường local khi cần:

```cmd
copy .env.example .env
```

Nếu dùng AI thật, điền:

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=openai/gpt-4.1-mini
```

Không commit `.env`, API key, dữ liệu raw/processed lớn, logs local hoặc output sinh tự động.

## Chạy Nhanh Trên Windows

Chạy cả backend và frontend:

```cmd
scripts\windows\start_dashboard.cmd
```

Hoặc chạy riêng:

```cmd
scripts\windows\start_backend.cmd
scripts\windows\start_frontend.cmd
```

URL local:

- Frontend: http://localhost:3000
- Backend: http://localhost:8001
- FastAPI Docs: http://localhost:8001/docs

## Dữ Liệu

Dashboard dùng module:

```text
frontend/src/data/data.ts
```

File này:

- Là TypeScript data module được sinh tự động bởi `scripts/generate_dashboard_json.py`.
- Được commit có chủ đích để người khác clone repo và chạy dashboard ngay.
- Không chỉnh sửa thủ công; khi dữ liệu nguồn thay đổi, chạy lại pipeline để cập nhật.

Nguồn processed đầy đủ cho AI execution mặc định là:

```text
data/processed/final_data.csv
```

File CSV processed rất lớn nên không commit. Nếu cần tái tạo:

```bash
python scripts/build_final_data.py
python scripts/generate_dashboard_json.py
```

## Notebook

Thứ tự notebook hiện tại:

1. `notebook/01_data_overview.ipynb`
2. `notebook/02_eda.ipynb`
3. `notebook/03_analytical_questions.ipynb`

## Trợ Lý AI

Luồng chính:

```text
User nhập câu hỏi
→ Backend sinh explanation + code Python
→ Frontend hiển thị code để user duyệt/chỉnh sửa
→ User bấm chấp nhận
→ Backend chạy code trên DataFrame df
→ Trả stdout, bảng Markdown, biểu đồ base64 và insight
→ Lưu interaction log JSON local
```

Endpoint chính:

- `GET /api/health`
- `POST /api/ai/generate`
- `POST /api/execute`
- `POST /api/attachments`
- `GET /api/logs`
- `POST /api/logs/event`
- `GET /api/report/ai-usage`

## Kiểm Tra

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

E2E cần môi trường Playwright/browser và backend phù hợp.

## Không Commit

- `.env` và API keys.
- `data/*.csv`, `data/*.xlsx`, `data/raw/*`, `data/processed/*`.
- `data/logs/*`, `logs/`, `.tmp/`, `.pytest_run/`, `pytest_tmp/`.
- Virtual environment, `node_modules`, build outputs.