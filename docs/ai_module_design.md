# AI Analysis Module Design

## Mục tiêu

Module AI Analysis phục vụ luồng:

```text
User prompt -> AI sinh code -> User kiểm tra/chỉnh sửa và xác nhận -> Backend thực thi -> Lưu log JSON -> Frontend hiển thị kết quả
```

Bước xác nhận của người dùng trước khi thực thi là bắt buộc. Frontend giữ trạng thái `pending`, `editedCode`, `handleAccept`, `handleCancel` và khối duyệt code trước khi gọi execution API.

## Lưu trữ hiện tại

- Chat session phía frontend lưu trong `localStorage` với key `examdata_ai_chat_sessions`.
- Interaction log backend lưu dạng JSON tại `data/logs/interaction_history.json`.
- Repo không còn Prisma/SQLite scaffold vì runtime hiện tại không dùng database quan hệ.

## Nguyên tắc thiết kế

- Một prompt tạo một bản code chờ duyệt; execution chỉ chạy sau khi người dùng xác nhận.
- Output phải có số liệu cụ thể, không chỉ nhận xét chung.
- Bảng phải dùng Markdown table hoặc helper `print_table`, không in DataFrame thô.
- Code AI chạy trên DataFrame `df` đã load từ `DATA_PATH`.
- Backend trả `plot_b64` nếu code tạo biểu đồ Matplotlib.

## API chính

### `POST /api/ai/generate`

Sinh explanation và Python code để frontend hiển thị trước khi duyệt.

### `POST /api/execute`

Thực thi code đã được người dùng xác nhận. Endpoint này trả stdout, stderr, analysis và plot base64 nếu có.

### `GET /api/logs`

Đọc interaction log JSON local.

### `GET /api/report/ai-usage`

Tóm tắt trạng thái log AI từ `data/logs/interaction_history.json`.

## File liên quan

```text
backend/app/api/routes/ai.py              # API sinh code
backend/app/api/routes/execution.py       # API thực thi code
backend/app/services/ai_service.py        # System prompt và OpenRouter client
backend/app/services/execution_service.py # Runtime exec, print_table, plot capture
backend/app/services/log_service.py       # JSON interaction log
frontend/src/app/page.tsx                 # Chat UI, duyệt code, history
frontend/src/app/api/backend/[...path]/route.ts # Next.js proxy
```