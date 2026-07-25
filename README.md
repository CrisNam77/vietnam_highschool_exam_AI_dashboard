# Vietnam High School Exam AI Dashboard

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![Pandas](https://img.shields.io/badge/Pandas-Data_Analysis-150458?logo=pandas&logoColor=white)
![OpenRouter](https://img.shields.io/badge/OpenRouter-AI_Assistant-6C47FF)

Dashboard phân tích và trực quan hóa điểm thi tốt nghiệp THPT Việt Nam giai đoạn 2022-2026, kết hợp trợ lý AI để sinh mã Python phân tích dữ liệu theo câu hỏi của người dùng.

Dự án gồm ba phần chính:

- Frontend: Next.js, React, TypeScript, Tailwind CSS.
- Backend: FastAPI, Pandas, NumPy, Matplotlib, Seaborn.
- Data pipeline: Python scripts xử lý dữ liệu thô, tạo dữ liệu phân tích và sinh file dữ liệu cho dashboard.

## Nhóm Thực Hiện

**Nhóm 8**

| Họ và tên | MSSV | Phân công công việc | Phần trăm đóng góp |
| --- | --- | --- | --- |
| Phạm Quốc Khánh | 23120283 | Thu thập dữ liệu điểm thi; kiểm tra nguồn dữ liệu; tổng hợp mô tả dataset và dữ liệu đầu vào. | 100% |
| Phạm Thành Nam | 23120301 | Khảo sát dữ liệu, tiền xử lý dữ liệu, chuẩn hóa schema, tạo `final_data.csv` và báo cáo chất lượng dữ liệu. | 100% |
| Trương Quang Phát | 23120318 | Xây dựng dashboard frontend, thiết kế giao diện, tab Tổng quan, Xu hướng & Môn học, biểu đồ và bảng xếp hạng. | 100% |
| Châu Huỳnh Phúc | 23120329 | Xây dựng tab Phổ điểm & Tổ hợp, Địa phương & Vùng miền, đồng bộ dashboard với dữ liệu xử lý và phân tích trực quan. | 100% |
| Huỳnh Tấn Phước | 23120334 | Tích hợp AI Assistant, backend FastAPI, API sinh code, API thực thi local, logs và kiểm thử AI flow. | 100% |

## Cấu Trúc Repository

```text
backend/app/             # FastAPI backend cho AI, execution, attachments, logs
frontend/                # Next.js frontend dashboard
frontend/src/data/       # Schema, adapter và data.ts generated cho dashboard
src/                     # Pipeline xử lý dữ liệu, metrics, visualization helpers
scripts/                 # Script build data, generate dashboard data, kiểm tra project
scripts/windows/         # Script chạy nhanh backend/frontend trên Windows
notebook/                # Notebook phân tích dữ liệu
notebook/assets/         # Asset SVG được notebook tham chiếu
reports/                 # Báo cáo dữ liệu, dashboard và AI usage
docs/                    # API contract, thiết kế AI module, runbook
tests/                   # Unit tests backend/pipeline
```

## Dữ Liệu

Người dùng cần hiểu phần dữ liệu trước khi chạy dashboard vì dự án có ba loại dữ liệu khác nhau:

1. Dữ liệu dashboard đã sinh sẵn:

```text
frontend/src/data/data.ts
```

File này đã được commit vào repository để dashboard có thể chạy ngay sau khi clone, không cần tải lại toàn bộ CSV lớn. Đây là file TypeScript được sinh tự động từ pipeline, không nên chỉnh sửa thủ công.

2. Dữ liệu raw:

Dữ liệu raw không được commit trực tiếp vào repository vì dung lượng lớn. Nhóm lưu dữ liệu raw trên Google Drive: [https://drive.google.com/drive/folders/1oRTlyhKMrlNMhVNN71iRTG-mv1Grr2Bi?usp=sharing](https://drive.google.com/drive/folders/1oRTlyhKMrlNMhVNN71iRTG-mv1Grr2Bi?usp=sharing).

Sau khi tải, đặt dữ liệu raw vào thư mục:

```text
data/raw/
```

3. Dữ liệu processed cho AI execution:

```text
data/processed/final_data.csv
```

File này là dữ liệu CSV đầy đủ để backend AI chạy code phân tích trên DataFrame `df`. Vì file processed thường lớn nên không commit lên repository. Nếu máy chưa có file này, các phần dashboard tĩnh vẫn có thể chạy nhờ `frontend/src/data/data.ts`, nhưng các câu hỏi AI cần truy cập dữ liệu đầy đủ có thể bị lỗi hoặc thiếu kết quả.

## Chuẩn Bị Dữ Liệu

Nếu đã có sẵn `data/processed/final_data.csv`, đặt file đúng đường dẫn:

```text
data/processed/final_data.csv
```

Nếu cần tạo lại dữ liệu processed và dữ liệu dashboard từ dữ liệu raw trên Google Drive:

1. Tải dữ liệu raw từ Google Drive của nhóm: [https://drive.google.com/drive/folders/1oRTlyhKMrlNMhVNN71iRTG-mv1Grr2Bi?usp=sharing](https://drive.google.com/drive/folders/1oRTlyhKMrlNMhVNN71iRTG-mv1Grr2Bi?usp=sharing).
2. Đặt các file raw vào `data/raw/`.
3. Chạy pipeline:

```bash
python scripts/build_final_data.py
python scripts/generate_dashboard_json.py
```

Sau khi chạy, kiểm tra:

- `data/processed/final_data.csv` tồn tại để backend AI dùng.
- `frontend/src/data/data.ts` được cập nhật để frontend hiển thị dashboard.

## Cài Đặt

### 1. Cài Python Environment

Từ thư mục gốc repository:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Cài Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

### 3. Tạo File Môi Trường

Từ thư mục gốc repository:

```cmd
copy .env.example .env
```

Nếu dùng AI thật qua OpenRouter, điền API key trong `.env`:

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=openai/gpt-4.1-mini
```

Không commit `.env`, API key, dữ liệu raw/processed lớn, logs local hoặc output sinh tự động.

## Chạy Dashboard

### Cách 1: Chạy nhanh trên Windows

Từ thư mục gốc repository:

```cmd
scripts\windows\start_dashboard.cmd
```

Script này mở backend và frontend để chạy dashboard local.

### Cách 2: Chạy riêng backend và frontend

Terminal 1:

```cmd
scripts\windows\start_backend.cmd
```

Terminal 2:

```cmd
scripts\windows\start_frontend.cmd
```

URL local:

- Frontend: http://localhost:3000
- Backend: http://localhost:8001
- FastAPI Docs: http://localhost:8001/docs

## Luồng Hoạt Động AI

```text
Người dùng nhập câu hỏi
→ Backend sinh explanation + code Python
→ Frontend hiển thị code để người dùng duyệt/chỉnh sửa
→ Người dùng bấm chấp nhận
→ Backend chạy code trên DataFrame df
→ Trả stdout, bảng Markdown, biểu đồ base64 và insight
→ Lưu interaction log JSON local
```

Các endpoint chính:

- `GET /api/health`
- `POST /api/ai/generate`
- `POST /api/execute`
- `POST /api/attachments`
- `GET /api/logs`
- `POST /api/logs/event`
- `GET /api/report/ai-usage`

## Các Tab Dashboard

- Tổng quan: thống kê tổng số thí sinh, điểm trung bình, xu hướng theo năm.
- Xu hướng & Môn học: so sánh điểm trung bình, biến động điểm theo từng môn.
- Phổ điểm & Tổ hợp: phân phối điểm, tổ hợp xét tuyển, tỷ lệ điểm cao.
- Địa phương & Vùng miền: so sánh tỉnh/thành, vùng miền và chênh lệch theo khu vực.
- Trợ lý AI: hỏi đáp phân tích dữ liệu, sinh code Python và chạy phân tích có kiểm soát.

## Notebook

Thứ tự notebook hiện tại:

1. `notebook/01_data_overview.ipynb`
2. `notebook/02_eda.ipynb`
3. `notebook/03_analytical_questions.ipynb`

## Kiểm Tra Trước Khi Nộp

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

Lưu ý:

- `npm run build` có thể cần mạng nếu môi trường phải tải Google Fonts.
- `npm run test:e2e` cần Playwright browser. Nếu máy chưa cài browser, chạy `npx playwright install`.

## Không Commit

- `.env` và API keys.
- `data/*.csv`, `data/*.xlsx`, `data/raw/*`, `data/processed/*`.
- `data/logs/*`, `logs/`, `.tmp/`, `.test-tmp/`, `.pytest_run/`, `pytest_tmp/`.
- Virtual environment, `node_modules`, build outputs.
