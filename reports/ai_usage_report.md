# AI Usage Report

## Mục đích

Trợ lý AI hỗ trợ người dùng đặt câu hỏi tự nhiên về dữ liệu điểm thi THPT 2022-2026. AI không tự chạy code ngay; backend sinh explanation và Python code, frontend hiển thị để người dùng duyệt hoặc chỉnh sửa trước khi thực thi.

## Luồng sử dụng

1. Người dùng nhập câu hỏi trong tab Trợ lý AI.
2. Frontend gọi `POST /api/ai/generate` qua proxy Next.js.
3. Backend gọi OpenRouter để sinh explanation và code Python.
4. Frontend hiển thị code ở trạng thái chờ duyệt.
5. Người dùng bấm chấp nhận để gọi `POST /api/execute`.
6. Backend chạy code trên DataFrame `df`, trả stdout, bảng Markdown, biểu đồ PNG base64 nếu có, và insight.
7. Interaction log được lưu dạng JSON local tại `data/logs/interaction_history.json`.

## Câu hỏi kiểm thử mẫu

- So sánh xu hướng điểm trung bình Toán, Ngữ văn và Ngoại ngữ toàn quốc từ 2022 đến 2026; tách riêng CT2006 và CT2018 nếu cần.
- Tỉnh/thành nào có chênh lệch lớn nhất giữa điểm trung bình Toán và Ngữ văn trong năm gần nhất?
- Phân tích tỷ lệ thí sinh đạt từ 8 điểm trở lên và tỷ lệ dưới điểm liệt theo từng môn trong năm gần nhất.
- So sánh phân phối điểm Tiếng Anh giữa Hà Nội, TP.HCM và toàn quốc bằng histogram dạng đường viền.
- Kiểm tra tương quan giữa các môn trong tổ hợp A00 và D01.

## Giới hạn an toàn

- Code phải được người dùng duyệt trước khi chạy.
- Validator chặn các import/thao tác hệ thống không phù hợp.
- Backend hướng dẫn AI dùng đúng tên cột kỹ thuật và in bảng bằng Markdown.
- Nếu thiếu `OPENROUTER_API_KEY`, backend trả thông báo cấu hình thay vì gọi AI thật.