# Dashboard Storyboard

## Mục tiêu kể chuyện dữ liệu

Dashboard giúp người xem đi từ bức tranh toàn quốc đến các lát cắt theo môn, tổ hợp, tỉnh/thành, vùng miền và cuối cùng là phân tích tự do bằng Trợ lý AI.

## Luồng màn hình

1. **Tổng quan**: tóm tắt quy mô dữ liệu, số thí sinh, điểm trung bình và các KPI chính theo năm.
2. **Xu hướng & Môn học**: so sánh biến động điểm trung bình, tỷ lệ dưới 5 và tỷ lệ từ 8 trở lên theo môn qua giai đoạn 2022-2026.
3. **Phổ điểm & Tổ hợp**: xem phân phối điểm theo môn/tổ hợp, thống kê trung vị, độ phân tán và ngưỡng điểm.
4. **Địa phương & Vùng miền**: so sánh kết quả giữa tỉnh/thành và vùng kinh tế, hỗ trợ lọc theo năm/chương trình/môn.
5. **Trợ lý AI**: đặt câu hỏi phân tích tùy biến, duyệt code trước khi chạy và xem bảng/biểu đồ/insight.

## Nguyên tắc hiển thị

- Ưu tiên số liệu đã tổng hợp để dashboard phản hồi nhanh.
- Với so sánh theo năm, cần lưu ý khác biệt giữa CT2006 và CT2018.
- Với biểu đồ phân phối, dùng dữ liệu đã bin/tổng hợp thay vì vẽ trực tiếp hàng triệu dòng trên frontend.