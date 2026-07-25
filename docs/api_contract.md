# API Contract

Base URL local chuẩn:

```text
http://localhost:8001
```

Next.js gọi backend thông qua proxy nội bộ `/api/backend/...`; contract dưới đây mô tả endpoint FastAPI thật.

## GET /

Trả thông tin service cơ bản.

```json
{
  "service": "vietnam-highschool-exam-ai-dashboard",
  "status": "ok",
  "docs": "/docs"
}
```

## GET /api/health

Kiểm tra trạng thái backend.

```json
{
  "status": "ok",
  "service": "vietnam-highschool-exam-ai-dashboard"
}
```

## POST /api/ai/generate

Sinh code Python và explanation từ câu hỏi tự nhiên. Code được trả về ở trạng thái chờ người dùng duyệt, chưa tự động thực thi.

Request:

```json
{
  "prompt": "Vẽ biểu đồ phổ điểm môn Toán năm 2024",
  "history": []
}
```

Hoặc:

```json
{
  "question": "Vẽ biểu đồ phổ điểm môn Toán năm 2024"
}
```

Response:

```json
{
  "status": "pending_approval",
  "answer_type": "code",
  "explanation": "Markdown explanation",
  "code": "print(df.head())",
  "expected_output": "table",
  "warnings": []
}
```

Ghi chú:

- Backend dùng OpenRouter khi có `OPENROUTER_API_KEY`.
- Nếu thiếu API key hoặc provider lỗi, backend trả explanation mô tả vấn đề và code có thể rỗng.
- `answer_type` là `code` hoặc `text`.
- `expected_output` có thể là `text`, `table`, `chart`, hoặc `chart_table`.

## POST /api/execute

Endpoint chính để thực thi code đã được người dùng duyệt/chỉnh sửa.

Request:

```json
{
  "code": "print(df.head())",
  "approved": true,
  "prompt": "Xem thử dữ liệu",
  "explanation": "Code in 5 dòng đầu tiên của DataFrame."
}
```

Response thành công:

```json
{
  "status": "success",
  "message": "Đã thực thi mã.",
  "output": "stdout text",
  "logs": [],
  "success": true,
  "stdout": "stdout text",
  "stderr": "",
  "plot_b64": null
}
```

Response lỗi:

```json
{
  "status": "error",
  "message": "Mã thực thi bị lỗi.",
  "output": "",
  "logs": ["traceback text"],
  "success": false,
  "stdout": "",
  "stderr": "traceback text",
  "plot_b64": null
}
```

Response khi bị từ chối:

```json
{
  "status": "rejected",
  "message": "Code chưa được phê duyệt nên không thực thi.",
  "output": null,
  "logs": []
}
```

Ghi chú:

- Code chạy trên DataFrame đọc từ `DATA_PATH`, mặc định `data/processed/final_data.csv`.
- `approved: true` là bắt buộc.
- Validator từ chối code có thao tác không phù hợp như đọc file, gọi network hoặc subprocess.
- Nếu code tạo Matplotlib figure, backend trả ảnh base64 qua `plot_b64`.
- Execution event được ghi vào JSON log local.

## POST /api/attachments

Nhận file CSV/XLSX hoặc ảnh nhỏ để tạo summary phục vụ câu hỏi AI.

## GET /api/logs

Trả toàn bộ lịch sử tương tác hiện có từ JSON log local.

```json
[
  {
    "timestamp": "2026-07-08T10:00:00",
    "event_type": "execute",
    "model": "openai/gpt-4.1-mini",
    "prompt": "Vẽ biểu đồ phổ điểm môn Toán",
    "generated_code": "",
    "explanation": "Markdown explanation",
    "executed_code": "print(df.head())",
    "status": "success",
    "output": "stdout text",
    "plot_b64": null
  }
]
```

Log hiện lưu tại:

```text
data/logs/interaction_history.json
```

## POST /api/logs/event

Ghi một event thủ công, ví dụ người dùng hủy code trước khi thực thi.

```json
{
  "prompt": "Vẽ biểu đồ phổ điểm môn Toán",
  "generated_code": "print(df.head())",
  "explanation": "Markdown explanation",
  "executed_code": "",
  "status": "cancelled",
  "output": "Người dùng đã hủy, mã không được thực thi.",
  "event_type": "cancel"
}
```

## GET /api/report/ai-usage

Tổng hợp lịch sử sử dụng AI từ JSON log.

```json
{
  "total_logs": 10,
  "status_counts": {
    "success": 5,
    "cancelled": 2
  },
  "event_counts": {
    "generate": 5,
    "execute": 3,
    "cancel": 2
  },
  "recent_requests": []
}
```

## Execution Endpoint Aliases

Các alias còn tồn tại để tương thích nội bộ:

```text
POST /api/run
POST /api/execution/execute
POST /api/execution/run
```

Endpoint chính dùng trong frontend/demo là:

```text
POST /api/execute
```