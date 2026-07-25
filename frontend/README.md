# Frontend

Next.js frontend cho dashboard điểm thi THPT 2022-2026 và tab Trợ lý AI.

## Cài đặt

```bash
cd frontend
npm install
```

## Chạy dev

```bash
npm run dev
```

Frontend mặc định chạy tại `http://localhost:3000` và gọi backend qua proxy `/api/backend/...`.

Backend target lấy từ `BACKEND_URL`, sau đó fallback sang `NEXT_PUBLIC_API_URL`, mặc định `http://localhost:8001`.

```powershell
$env:BACKEND_URL="http://localhost:8001"
npm run dev
```

## Kiểm tra

```bash
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

`frontend/src/data/data.ts` là file generated được commit để dashboard chạy ngay sau khi clone. Không chỉnh file này thủ công; cập nhật bằng `python scripts/generate_dashboard_json.py` từ thư mục gốc repo.