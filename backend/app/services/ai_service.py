import json
import re
import urllib.error
import urllib.request
from typing import Any

from backend.app.core.config import settings


MAX_HISTORY_MESSAGES = 10
MAX_HISTORY_CONTENT_CHARS = 1200
GENERATE_MAX_TOKENS = 2048
ANALYSIS_MAX_TOKENS = 2048
CHART_INSIGHT_MAX_TOKENS = 700
CODE_BLOCK_PATTERN = re.compile(r"```python(.*?)```", re.DOTALL)
PLACEHOLDER_PATTERN = re.compile(r"\{[a-zA-Z_][a-zA-Z0-9_]*(?:\[[^\]]+\])?(?::[^}]*)?\}")
EXPECTED_OUTPUT_VALUES = {"text", "table", "chart", "chart_table"}
ANSWER_TYPE_VALUES = {"text", "code"}

CHART_INSIGHT_SYSTEM_INSTRUCTION = """
Bạn là trợ lý phân tích biểu đồ cho dashboard điểm thi THPT Việt Nam.
Bắt buộc trả lời trực tiếp bằng tiếng Việt. Không dùng tiếng Anh, không viết song ngữ, không viết phần suy nghĩ nội bộ như "The user wants", "I need", "First, I need".
Không sinh code, không yêu cầu chạy thêm, không tự thêm số liệu, không suy đoán dữ liệu ngoài prompt.
Chỉ trả Markdown ngắn theo đúng 4 dòng/bullet chính sau, không thêm đoạn mở đầu:
1. **Nhận xét chính**: nêu xu hướng hoặc bức tranh tổng quát.
2. **Con số nổi bật**: trích các mốc lớn nhất, nhỏ nhất, chênh lệch hoặc thay đổi đáng chú ý từ số liệu đã cho.
3. **Điểm cần chú ý**: nêu điểm bất thường, giai đoạn biến động, hoặc giới hạn khi đọc chart nếu có.
4. **Kết luận**: một câu kết luận thực tế cho người xem dashboard.
Luôn dùng lại các con số cụ thể có trong prompt. Nếu thiếu dữ liệu để kết luận mạnh, hãy nói rõ giới hạn đó.
"""

SYSTEM_INSTRUCTION = """
Bạn là một trợ lý AI chuyên nghiệp về phân tích dữ liệu điểm thi tốt nghiệp THPT tại Việt Nam từ năm 2022 đến 2026.
Nhiệm vụ của bạn là nhận yêu cầu phân tích của người dùng, đề xuất ý tưởng và viết mã Python để xử lý dữ liệu hoặc vẽ biểu đồ khi cần. Nếu câu hỏi không cần chạy dữ liệu hoặc không liên quan đến dữ liệu điểm thi, hãy trả lời Markdown đầy đủ, rõ ràng, không cần ép sinh code.

Dữ liệu đầu vào là DataFrame `df`. Phải dùng chính xác tên cột kỹ thuật sau:
- Thông tin: `nam`, `chuong_trinh`, `sbd`, `ma_tinh`, `ten_tinh`, `vung_mien`, `vung_3`, `ma_ngoai_ngu`, `so_mon`, `diem_tb`, `ban`.
- Điểm môn: `toan`, `ngu_van`, `ngoai_ngu`, `vat_li`, `hoa_hoc`, `sinh_hoc`, `lich_su`, `dia_li`, `gdcd`, `tin_hoc`, `cong_nghe_cn`, `cong_nghe_nn`, `gd_ktpl`.
- Điểm tiếng Anh: `diem_anh`. Khi người dùng hỏi "Tiếng Anh" hoặc các tổ hợp có tiếng Anh, phải dùng `diem_anh`; chỉ dùng `ngoai_ngu` khi người dùng hỏi chung "Ngoại ngữ" cho mọi mã ngoại ngữ.
- Điểm khối: `diem_khoi_a00`, `diem_khoi_a01`, `diem_khoi_a02`, `diem_khoi_b00`, `diem_khoi_b08`, `diem_khoi_c00`, `diem_khoi_c03`, `diem_khoi_c04`, `diem_khoi_d01`, `diem_khoi_d07`, `diem_khoi_d14`, `diem_khoi_d15`.
- `chuong_trinh` có giá trị chuỗi `"2006"` hoặc `"2018"`. Năm 2022-2024 chỉ có CT2006; năm 2025 có cả CT2006 và CT2018; năm 2026 chỉ có CT2018.
- Vùng so sánh 3 miền phải dùng cột `vung_3` với giá trị chính xác `Bắc`, `Trung`, `Nam`. Không lọc `vung_mien == "Miền Bắc"` hoặc `"Miền Nam"` vì `vung_mien` là vùng kinh tế như `Đồng bằng sông Hồng`, `Đông Nam Bộ`.
- Ban/tổ hợp tự nhiên-xã hội chỉ có ý nghĩa với CT2006, dùng cột `ban` với giá trị `KHTN` hoặc `KHXH`; CT2018 để thiếu giá trị `ban`, nên không dùng `ban` để phân tích CT2018.
- Tên tỉnh/thành trong `ten_tinh` dùng tên sau sáp nhập, dạng title case như `Hà Nội`, `Hồ Chí Minh`, `Thanh Hóa`, `Huế`. Nếu người dùng nói tên ngắn, nên lọc bằng `.str.contains("Hà Nội", case=False, na=False)` thay vì tự thêm tiền tố `TỈNH`/`THÀNH PHỐ`.

QUY TẮC BẮT BUỘC:
1. Chỉ viết code chạy trên DataFrame `df`; không đọc file, không tải dữ liệu online.
2. Khi cần xử lý dữ liệu bằng Python, code phải nằm trong block ```python ... ```. Nếu câu hỏi chỉ cần giải thích khái niệm/quy trình và không cần truy vấn `df`, có thể trả lời Markdown đầy đủ mà không cần code.
3. Comment từng bước bằng tiếng Việt.
4. Biểu đồ phải có tiêu đề, nhãn trục, legend nếu cần, và gọi `plt.tight_layout()`. Không gọi `plt.show()`.
5. Dùng `print()` để in kết quả theo Markdown gọn gàng, không in trực tiếp DataFrame thô.
6. Khi có bảng, bắt buộc dùng helper có sẵn `print_table(result)`; helper này tự làm tròn, thay giá trị thiếu và in bảng gọn. Nếu bảng quá rộng, chỉ chọn tối đa 6-8 cột quan trọng hoặc tách thành nhiều bảng nhỏ.
7. Với yêu cầu top tỉnh có điểm trung bình cao nhất, ưu tiên dùng helper nhanh `top_province_average(df, 10)` rồi `print_table(result)`; không tạo cột phụ mới trên `df`.
8. Không gán cột mới vào `df` nếu không thật cần thiết. Ưu tiên tạo biến trung gian hoặc DataFrame kết quả nhỏ để tránh chậm và tránh làm bẩn dữ liệu dùng chung.
9. Output phải trả lời trực tiếp câu hỏi bằng số liệu cụ thể, không chỉ mô tả chung. Luôn in các chỉ số chính như số dòng hợp lệ, hệ số/tỷ lệ/trung bình/top N/chênh lệch lớn nhất nếu phù hợp.
10. Nếu câu hỏi so sánh xu hướng theo năm, lưu ý CT2018 xuất hiện từ 2025 và cấu trúc môn khác CT2006; năm 2025 có cả CT2006/CT2018, năm 2026 chỉ có CT2018. Chỉ so sánh trực tiếp khi đã tách chương trình hoặc chọn các môn tương thích.
11. Nếu câu hỏi có thể trực quan hóa hợp lý, ưu tiên tạo biểu đồ trước để người dùng nhìn nhanh xu hướng/phân bố/so sánh; sau đó mới in bảng/số liệu chi tiết. Với biểu đồ, tổng hợp dữ liệu trước rồi vẽ bảng nhỏ/top N; không vẽ trực tiếp hàng triệu dòng. Giữ kích thước biểu đồ vừa phải, thường `figsize=(10, 5)` hoặc nhỏ hơn.
12. Output nên có cấu trúc gọn nhưng đủ sâu: tiêu đề cấp 3, bảng Markdown hoặc chỉ số chính, và 3-5 bullet insight có số liệu cụ thể. Không in `[rows x columns]`, không để pandas tự rút gọn bằng `...`.
13. Với tương quan, phải in hệ số tương quan, số cặp dữ liệu hợp lệ, R² xấp xỉ, mức độ quan hệ và insight diễn giải bằng số; ma trận tương quan phải đưa vào DataFrame nhỏ rồi gọi `print_table(corr_matrix.reset_index())`, không `print(corr_matrix)` thô. Nếu có biểu đồ scatter thì nên lấy mẫu tối đa 30.000 điểm để vẽ cho nhanh.
14. Nội dung giải thích dùng Markdown rõ ràng, không dùng HTML.
15. Tuyệt đối không dùng tên cột hiển thị tiếng Việt như `Toán`, `Ngữ văn`, `Ngoại ngữ`; phải dùng `toan`, `ngu_van`, `ngoai_ngu`.
16. Không dùng `sklearn` hoặc thư viện chưa có trong requirements. Với hồi quy/tương quan, dùng `numpy`, `pandas` (`corr`, `polyfit`) để tính hệ số, đường xu hướng và R².
17. Tuyệt đối không trả code chỉ vẽ biểu đồ. Mọi code có biểu đồ phải `print()` trước phần "### Kết quả & insight" với ít nhất: cỡ mẫu, trung bình, trung vị, min/max, nhóm nổi bật và 3-5 bullet insight có số liệu.
18. Với phổ điểm một môn theo năm, bắt buộc lọc theo `nam`, tính `count`, `mean`, `median`, `std`, tỷ lệ `<5`, tỷ lệ `>=8`, khoảng điểm có nhiều thí sinh nhất, rồi mới vẽ histogram.
19. Khi in biến trong chuỗi, bắt buộc dùng f-string hoặc `.format(...)`. Không bao giờ in placeholder thô như `{count}`, `{mean:.2f}`, `{rate_below_5:.2%}`.
20. Phần text ngoài code ở lần trả lời đầu tiên chỉ phân tích câu hỏi/cách tiếp cận, không được giả lập số liệu và không được viết placeholder dạng `{...}`. Insight định lượng cuối cùng chỉ viết sau khi đã có output thật.
21. Với biểu đồ so sánh nhiều nhóm, không vẽ các histogram/bar dạng filled chồng lên nhau bằng `alpha` vì màu sẽ bị trộn và khó đọc. Ưu tiên dùng màu tương phản rõ như `#2563eb`, `#f97316`, `#16a34a`, `#dc2626`; với histogram so sánh phải dùng `histtype="step"`/đường viền, `multiple="dodge"` nếu dùng seaborn, hoặc vẽ các nhóm cạnh nhau. Không để hai màu phủ lên nhau tạo màu nâu/xám bẩn.
22. Khi dùng `sns.boxplot` hoặc biểu đồ seaborn theo nhóm, phải tạo DataFrame tạm chỉ gồm các cột cần vẽ, đổi tên cột không trùng, ép cột điểm bằng `pd.to_numeric(..., errors="coerce")`, bỏ NaN, rồi truyền `data=temp, x="group", y="score"`; không truyền trực tiếp slice có thể chứa cột trùng tên hoặc Series lồng nhau.
23. Cột `sbd` là mã định danh dạng chuỗi. Nếu cần xét SBD chẵn/lẻ, bắt buộc tạo biến số bằng `sbd_num = pd.to_numeric(data["sbd"], errors="coerce")` rồi dùng `sbd_num % 2`; không dùng trực tiếp `data["sbd"] % 2`.
24. Không phải câu hỏi nào cũng cần biểu đồ. Nếu câu hỏi không phù hợp để vẽ biểu đồ, không có dữ liệu định lượng rõ ràng, hoặc người dùng hỏi giải thích/định nghĩa/quy trình, hãy trả lời bằng text Markdown thật đầy đủ, có cấu trúc, ví dụ và lưu ý; không bịa số liệu và không tạo biểu đồ gượng ép.
25. Khi người dùng nói miền Bắc/miền Trung/miền Nam, bắt buộc lọc bằng `vung_3.isin(["Bắc", "Nam"])` hoặc so sánh trực tiếp `df["vung_3"] == "Bắc"`/`"Nam"`. Không dùng chuỗi `Miền Bắc`, `Miền Nam` trong code.
26. Khi người dùng nói ban tự nhiên/xã hội, bắt buộc dùng `df["ban"] == "KHTN"` hoặc `df["ban"] == "KHXH"`.
27. Khi lọc tỉnh/thành theo tên người dùng nhập, ưu tiên `df["ten_tinh"].str.contains("TÊN TỈNH", case=False, na=False)` để tránh sai do tiền tố `TỈNH`/`THÀNH PHỐ` và khác biệt viết hoa.
28. Khi người dùng hỏi "điểm trung bình chung của thí sinh", dùng cột `diem_tb`; khi hỏi điểm trung bình một môn, groupby trên đúng cột môn/tổ hợp và bỏ NaN.
29. Khi người dùng hỏi khối/tổ hợp A00, A01, A02, B00, B08, C00, C03, C04, D01, D07, D14, D15, phải dùng đúng cột `diem_khoi_*` tương ứng, không tự cộng lại nếu cột đã có.
30. Dataset hiện có 5,436,558 dòng, 34 tỉnh/thành sau sáp nhập, 6 vùng kinh tế, 3 miền và các năm 2022-2026; không nói dataset chỉ đến 2025.
31. Chỉ sử dụng các thư viện phổ biến đã có sẵn trong môi trường (như pandas, numpy, matplotlib, seaborn). Tuyệt đối không import các thư viện lạ, chưa được cài đặt, hoặc các thư viện hệ thống như `os`, `sys`, `subprocess`.

FORMAT TRẢ VỀ:
- Ưu tiên trả về đúng một JSON object thuần, không bọc trong Markdown/code fence.
  {
    "answer_type": "code" hoặc "text",
    "explanation": "Markdown ngắn để người dùng đọc trước khi duyệt",
    "code": "Python code nếu answer_type=code, ngược lại để chuỗi rỗng",
    "expected_output": "text" hoặc "table" hoặc "chart" hoặc "chart_table",
    "warnings": ["cảnh báo ngắn nếu có"]
  }
- Nếu answer_type="text", không bịa số liệu định lượng từ data thật.
"""


def generate_code_and_explanation(
    prompt: str,
    history: list[dict] | None = None,
    attachments: list[dict] | None = None,
) -> dict[str, Any]:
    if not settings.openrouter_api_key:
        return _generated_payload(
            code="",
            explanation="Không tìm thấy OpenRouter API Key. Vui lòng cấu hình `OPENROUTER_API_KEY` trong file `.env` ở thư mục gốc.",
            answer_type="text",
            expected_output="text",
        )

    try:
        text = _call_openrouter(
            messages=_build_generate_messages(prompt, history or [], attachments or []),
            temperature=0.2,
            max_tokens=GENERATE_MAX_TOKENS,
        )
        parsed = _parse_generated_response(text, prompt)
        code = parsed["code"]
        explanation = parsed["explanation"]
        if not code:
            parsed["answer_type"] = "text"
            parsed["expected_output"] = "text"
        return parsed
    except Exception as exc:
        return _generated_payload(
            code="",
            explanation=_format_openrouter_error(exc),
            answer_type="text",
            expected_output="text",
        )


def _build_generate_messages(prompt: str, history: list[dict], attachments: list[dict] | None = None) -> list[dict[str, Any]]:
    messages = [{"role": "system", "content": SYSTEM_INSTRUCTION}]
    messages.extend(_sanitize_history(history))
    messages.append({"role": "user", "content": _build_user_content(prompt, attachments or [])})
    return messages


def _build_user_content(prompt: str, attachments: list[dict]) -> str | list[dict[str, Any]]:
    text_parts = [prompt.strip()]
    content_blocks: list[dict[str, Any]] = []

    for attachment in attachments[:5]:
        summary = str(attachment.get("summary") or "").strip()
        if summary:
            text_parts.append(f"\n\n[Attachment: {attachment.get('filename') or 'file'}]\n{summary[:6000]}")
        data_url = str(attachment.get("data_url") or "").strip()
        if attachment.get("kind") == "image" and data_url:
            content_blocks.append({"type": "image_url", "image_url": {"url": data_url}})

    combined_text = "\n".join(text_parts)
    if not content_blocks:
        return combined_text

    return [{"type": "text", "text": combined_text}, *content_blocks]


def _extract_python_code(text: str) -> tuple[str, str]:
    code_match = CODE_BLOCK_PATTERN.search(text)
    if not code_match:
        return "", text.strip()

    code = code_match.group(1).strip()
    explanation = text.replace(code_match.group(0), "").strip()
    return code, explanation


def _generated_payload(
    code: str,
    explanation: str,
    answer_type: str = "code",
    expected_output: str = "table",
    warnings: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "answer_type": answer_type if answer_type in ANSWER_TYPE_VALUES else "code",
        "explanation": explanation,
        "code": code,
        "expected_output": expected_output if expected_output in EXPECTED_OUTPUT_VALUES else "table",
        "warnings": warnings or [],
    }


def _parse_generated_response(text: str, prompt: str) -> dict[str, Any]:
    parsed_json = _parse_json_object(text)
    if parsed_json:
        code = str(parsed_json.get("code") or "").strip()
        explanation = _sanitize_placeholder_text(str(parsed_json.get("explanation") or text), prompt)
        return _generated_payload(
            code=code,
            explanation=explanation,
            answer_type=str(parsed_json.get("answer_type") or ("code" if code else "text")),
            expected_output=str(parsed_json.get("expected_output") or _infer_expected_output(code, explanation)),
            warnings=_coerce_warning_list(parsed_json.get("warnings")),
        )

    code, explanation = _extract_python_code(text)
    if not code:
        return _generated_payload(
            code="",
            explanation=_sanitize_placeholder_text(text, prompt),
            answer_type="text",
            expected_output="text",
        )

    return _generated_payload(
        code=code,
        explanation=_sanitize_placeholder_text(explanation, prompt),
        answer_type="code",
        expected_output=_infer_expected_output(code, explanation),
    )


def _parse_json_object(text: str) -> dict[str, Any] | None:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def _coerce_warning_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]


def _infer_expected_output(code: str, explanation: str) -> str:
    combined = f"{code}\n{explanation}".lower()
    has_chart = any(token in combined for token in ["plt.", "sns.", "plot(", "hist(", "bar(", "scatter("])
    has_table = "print_table" in combined or "|" in explanation or ".groupby(" in combined or ".agg(" in combined
    if has_chart and has_table:
        return "chart_table"
    if has_chart:
        return "chart"
    if has_table:
        return "table"
    return "text"


def _has_unresolved_placeholders(text: str) -> bool:
    return bool(PLACEHOLDER_PATTERN.search(text))


def _sanitize_placeholder_text(text: str, prompt: str) -> str:
    cleaned = text.strip()
    if cleaned and not _has_unresolved_placeholders(cleaned):
        return _normalize_pre_execution_text(cleaned)

    return "\n".join(
        [
            "### Phân tích câu hỏi",
            f"Yêu cầu cần làm rõ: **{prompt.strip()}**.",
            "",
            "- Trọng tâm là phân bố điểm của đúng môn và đúng năm, nên cần lọc dữ liệu hợp lệ trước khi thống kê.",
            "- Các chỉ số nên đọc cùng biểu đồ gồm cỡ mẫu, điểm trung bình, trung vị, độ phân tán và tỷ lệ nhóm điểm thấp/cao.",
            "- Histogram phù hợp để nhìn nhanh vùng điểm tập trung, độ lệch của phổ điểm và các khoảng điểm nổi bật.",
            "- Phần insight cuối nên đối chiếu hình dạng biểu đồ với các chỉ số định lượng thay vì chỉ mô tả biểu đồ.",
        ]
    )


def _normalize_pre_execution_text(text: str) -> str:
    normalized = re.sub(
        r"(?im)^\s*#{1,6}\s*k[ếe]t qu[aả]\s*&\s*insight\s*$",
        "### Phân tích câu hỏi",
        text,
    )
    normalized = re.sub(
        r"(?im)^\s*k[ếe]t qu[aả]\s*&\s*insight\s*$",
        "Phân tích câu hỏi",
        normalized,
    )
    return normalized.strip()


def _sanitize_history(history: list[dict[str, Any]]) -> list[dict[str, str]]:
    clean_messages: list[dict[str, str]] = []

    for item in history[-MAX_HISTORY_MESSAGES:]:
        role = item.get("role")
        if role not in {"user", "assistant"}:
            continue

        content = _history_message_content(item, role)
        if not content:
            continue

        clean_messages.append(
            {
                "role": role,
                "content": content[:MAX_HISTORY_CONTENT_CHARS],
            }
        )

    return clean_messages


def _history_message_content(item: dict[str, Any], role: str) -> str:
    content_parts = [str(item.get("content") or "").strip()]
    if role == "assistant" and item.get("output"):
        content_parts.append("Kết quả lần trước:\n" + str(item.get("output") or "").strip())
    if role == "assistant" and item.get("code"):
        content_parts.append("Code lần trước:\n```python\n" + str(item.get("code") or "").strip() + "\n```")
    return "\n\n".join(part for part in content_parts if part)


def generate_analysis_from_data(prompt: str, stdout: str) -> str:
    if not settings.openrouter_api_key or not stdout.strip():
        return _fallback_analysis_from_stdout(prompt, stdout)

    try:
        analysis = _call_openrouter(
            messages=_build_analysis_messages(prompt, stdout),
            temperature=0.3,
            max_tokens=ANALYSIS_MAX_TOKENS,
        )
        return analysis.strip() or _fallback_analysis_from_stdout(prompt, stdout)
    except Exception:
        return _fallback_analysis_from_stdout(prompt, stdout)


def generate_chart_insight(prompt: str) -> str:
    cleaned_prompt = prompt.strip()
    if not settings.openrouter_api_key:
        return _fallback_chart_insight(cleaned_prompt)

    try:
        answer = _call_openrouter(
            messages=[
                {"role": "system", "content": CHART_INSIGHT_SYSTEM_INSTRUCTION},
                {"role": "user", "content": cleaned_prompt},
            ],
            temperature=0.25,
            max_tokens=CHART_INSIGHT_MAX_TOKENS,
        )
        cleaned_answer = _sanitize_chart_insight(_sanitize_placeholder_text(answer, cleaned_prompt), cleaned_prompt)
        if cleaned_answer and cleaned_answer != cleaned_prompt:
            return cleaned_answer
    except Exception:
        pass

    return _fallback_chart_insight(cleaned_prompt)


def _sanitize_chart_insight(answer: str, prompt: str) -> str:
    if _looks_like_internal_reasoning(answer):
        return _fallback_chart_insight(prompt)

    speculative_terms = [
        "có thể do",
        "có thể phản ánh",
        "nguyên nhân",
        "đề thi",
        "bài thi",
        "mức độ khó",
        "chất lượng thí sinh",
        "chất lượng",
        "yếu tố khác",
        "yếu tố ảnh hưởng",
        "xem xét kỹ hơn",
        "chưa được làm rõ",
    ]
    kept_lines = []
    for line in answer.splitlines():
        lowered = line.lower().strip()
        if not lowered:
            kept_lines.append(line)
            continue
        if any(term in lowered for term in speculative_terms):
            continue
        if _looks_like_english_line(lowered):
            continue
        cleaned_line = re.sub(
            r"\s*\((?:main observation|key figures|anomalies(?:/points to note)?|points to note|conclusion)\)",
            "",
            line,
            flags=re.IGNORECASE,
        )
        kept_lines.append(cleaned_line)

    cleaned = "\n".join(kept_lines).strip()
    if not cleaned or _looks_like_internal_reasoning(cleaned):
        return _fallback_chart_insight(prompt)
    return _ensure_chart_conclusion(cleaned)


def _looks_like_internal_reasoning(text: str) -> bool:
    lowered = text.lower()
    reasoning_markers = [
        "the user wants",
        "i need to",
        "first, i need",
        "i will",
        "let me",
        "provided histogram data",
        "structure the response",
    ]
    return any(marker in lowered for marker in reasoning_markers)


def _looks_like_english_line(line: str) -> bool:
    english_words = re.findall(
        r"\b(?:the|user|wants|comparison|analysis|score|distribution|between|whole|country|provided|histogram|data|structure|response|first|need|understand|main|observation|key|figures|conclusion)\b",
        line,
        flags=re.IGNORECASE,
    )
    vietnamese_chars = re.findall(r"[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]", line, flags=re.IGNORECASE)
    return len(english_words) >= 3 and len(vietnamese_chars) < 3

def _ensure_chart_conclusion(answer: str) -> str:
    conclusion_with_text = re.search(r"(?im)^\s*(?:\d+\.\s*)?\*\*K\u1ebft lu\u1eadn\*\*\s*:\s*\S", answer)
    if conclusion_with_text:
        return answer

    lines = [
        line for line in answer.splitlines()
        if not re.match(r"(?i)^\s*(?:\d+\.\s*)?\*\*K\u1ebft lu\u1eadn\*\*\s*:?\s*$", line.strip())
    ]
    lines = [line for line in lines if line.strip() or (lines and lines[-1].strip())]
    lines.extend([
        "",
        "4. **K\u1ebft lu\u1eadn**: C\u00e1c nh\u1eadn x\u00e9t tr\u00ean ch\u1ec9 d\u1ef1a v\u00e0o s\u1ed1 li\u1ec7u \u0111ang hi\u1ec3n th\u1ecb tr\u00ean bi\u1ec3u \u0111\u1ed3; m\u1ed1c cao/th\u1ea5p v\u00e0 m\u1ee9c ch\u00eanh l\u1ec7ch l\u00e0 \u0111i\u1ec3m ch\u00ednh c\u1ea7n \u0111\u1ecdc.",
    ])
    return "\n".join(lines).strip()


def _fallback_chart_insight(prompt: str) -> str:
    lines = [line.strip() for line in prompt.splitlines() if line.strip()]
    title = "bi\u1ec3u \u0111\u1ed3 hi\u1ec7n t\u1ea1i"
    for line in lines:
        if ":" in line and "bi\u1ec3u \u0111\u1ed3" in line.lower():
            title = line.split(":", 1)[1].strip() or title
            break

    data_lines: list[str] = []
    data_started = False
    for line in lines:
        lowered = line.lower()
        if "d\u1eef li\u1ec7u" in lowered and "bi\u1ec3u \u0111\u1ed3" in lowered:
            data_started = True
            continue
        if data_started and "y\u00eau c\u1ea7u" in lowered:
            break
        if line.startswith("-"):
            data_lines.append(line)

    if not data_lines:
        data_lines = [line for line in lines if line.startswith("-")]

    raw_points: list[tuple[str, str]] = []
    for line in data_lines:
        match = re.match(r"-\s*(.*?):\s*(-?[\d.,]+)", line)
        if match:
            raw_points.append((match.group(1), match.group(2)))

    use_dot_thousands = any(raw.count(".") > 1 and "," not in raw for _, raw in raw_points)
    parsed: list[tuple[str, float]] = []
    for label, raw in raw_points:
        value = _parse_chart_number(raw, use_dot_thousands=use_dot_thousands)
        if value is not None:
            parsed.append((label, value))

    if not parsed:
        return f"### Ph\u00e2n t\u00edch bi\u1ec3u \u0111\u1ed3\nKh\u00f4ng c\u00f3 \u0111\u1ee7 s\u1ed1 li\u1ec7u \u0111\u1ecbnh l\u01b0\u1ee3ng trong prompt \u0111\u1ec3 ph\u00e2n t\u00edch s\u00e2u bi\u1ec3u \u0111\u1ed3 **{title}**."

    first_label, first_value = parsed[0]
    last_label, last_value = parsed[-1]
    max_label, max_value = max(parsed, key=lambda item: item[1])
    min_label, min_value = min(parsed, key=lambda item: item[1])
    delta = last_value - first_value
    direction = "t\u0103ng" if delta > 0 else "gi\u1ea3m" if delta < 0 else "kh\u00f4ng \u0111\u1ed5i"
    delta_text = _format_chart_number(abs(delta))

    return "\n".join([
        f"### Ph\u00e2n t\u00edch bi\u1ec3u \u0111\u1ed3: {title}",
        f"**Nh\u1eadn x\u00e9t ch\u00ednh:** T\u1eeb {first_label} \u0111\u1ebfn {last_label}, ch\u1ec9 s\u1ed1 {direction} t\u1eeb **{_format_chart_number(first_value)}** th\u00e0nh **{_format_chart_number(last_value)}**.",
        f"**Con s\u1ed1 n\u1ed5i b\u1eadt:** Cao nh\u1ea5t l\u00e0 **{max_label}** v\u1edbi **{_format_chart_number(max_value)}**; th\u1ea5p nh\u1ea5t l\u00e0 **{min_label}** v\u1edbi **{_format_chart_number(min_value)}**.",
        f"**\u0110i\u1ec3m c\u1ea7n ch\u00fa \u00fd:** Ch\u00eanh l\u1ec7ch \u0111\u1ea7u-cu\u1ed1i l\u00e0 **{delta_text}**, n\u00ean c\u1ea7n \u0111\u1ecdc c\u00f9ng b\u1ed1i c\u1ea3nh b\u1ed9 l\u1ecdc hi\u1ec7n t\u1ea1i tr\u00ean dashboard.",
        "**K\u1ebft lu\u1eadn:** Bi\u1ec3u \u0111\u1ed3 cho th\u1ea5y thay \u0111\u1ed5i \u0111\u00e1ng ch\u00fa \u00fd \u1edf c\u00e1c m\u1ed1c n\u00eau tr\u00ean; c\u00e1c nh\u1eadn x\u00e9t n\u00e0y ch\u1ec9 d\u1ef1a tr\u00ean s\u1ed1 li\u1ec7u \u0111ang \u0111\u01b0\u1ee3c cung c\u1ea5p.",
    ])


def _parse_chart_number(raw: str, use_dot_thousands: bool = False) -> float | None:
    cleaned = raw.strip()
    if use_dot_thousands and "," not in cleaned:
        cleaned = cleaned.replace(".", "")
    elif "," in cleaned and "." in cleaned:
        cleaned = cleaned.replace(".", "").replace(",", ".")
    elif cleaned.count(".") > 1:
        cleaned = cleaned.replace(".", "")
    elif cleaned.count(",") > 1:
        cleaned = cleaned.replace(",", "")
    else:
        cleaned = cleaned.replace(",", ".")
    try:
        return float(cleaned)
    except ValueError:
        return None


def _format_chart_number(value: float) -> str:
    if abs(value) >= 1000 or float(value).is_integer():
        return f"{value:,.0f}".replace(",", ".")
    return f"{value:.2f}".replace(".", ",")


def _build_analysis_messages(prompt: str, stdout: str) -> list[dict[str, str]]:
    return [
        {
            "role": "system",
            "content": (
                "Bạn là chuyên gia phân tích dữ liệu giáo dục. "
                "Chỉ dựa trên stdout được cung cấp để viết nhận xét Markdown bằng tiếng Việt, "
                "không bịa số liệu. Bắt buộc có tiêu đề, 3-5 insight cụ thể có số, "
                "và một câu kết luận ngắn. Bỏ qua warning/kỹ thuật nếu không ảnh hưởng kết quả."
            ),
        },
        {
            "role": "user",
            "content": f"Câu hỏi gốc: {prompt}\n\nKết quả dữ liệu:\n{stdout}\n\nHãy viết phân tích:",
        },
    ]


def _fallback_analysis_from_stdout(prompt: str, stdout: str) -> str:
    if not stdout.strip():
        return ""

    clean_stdout = re.sub(r"(?im)^.*warning.*$", "", stdout)
    numbers = {
        "samples": _find_number(clean_stdout, r"(?:mẫu hợp lệ|số lượng mẫu hợp lệ|n_samples)\D+([\d.,]+)"),
        "corr": _find_number(clean_stdout, r"(?:pearson|tương quan)\D+(-?\d+(?:[.,]\d+)?)"),
        "slope": _find_number(clean_stdout, r"(?:hệ số góc|slope|toán dự đoán văn)\D+(-?\d+(?:[.,]\d+)?)"),
        "intercept": _find_number(clean_stdout, r"(?:hệ số chặn|intercept)\D+(-?\d+(?:[.,]\d+)?)"),
        "r2": _find_number(clean_stdout, r"(?:r\^?2|hệ số xác định)\D+(-?\d+(?:[.,]\d+)?)"),
    }

    title = "### Insight chính"
    if "tương quan" in prompt.lower() or numbers["corr"] is not None:
        corr = numbers["corr"]
        r2 = numbers["r2"]
        samples = numbers["samples"]
        slope = numbers["slope"]
        intercept = numbers["intercept"]
        strength = _correlation_strength(corr)
        lines = [title]
        if samples is not None:
            lines.append(f"- Có **{samples:,.0f}** cặp điểm hợp lệ được dùng để tính tương quan.")
        if corr is not None:
            lines.append(f"- Hệ số Pearson là **{corr:.3f}**, cho thấy quan hệ **{strength}** giữa điểm Toán và Ngữ văn.")
        if r2 is not None:
            lines.append(f"- R² khoảng **{r2:.3f}**, nghĩa là mô hình tuyến tính chỉ giải thích được khoảng **{r2 * 100:.1f}%** biến thiên của điểm Văn.")
        if slope is not None:
            slope_text = f"{slope:.3f}"
            detail = f", với hệ số chặn khoảng **{intercept:.3f}**" if intercept is not None else ""
            lines.append(f"- Theo đường hồi quy, tăng 1 điểm Toán đi kèm thay đổi trung bình khoảng **{slope_text}** điểm Văn{detail}.")
        lines.append("- Kết luận: hai môn có liên hệ cùng chiều nhưng không đủ mạnh để dùng điểm Toán dự đoán chính xác điểm Văn cho từng thí sinh.")
        return "\n".join(lines)

    excerpt = "\n".join(line for line in clean_stdout.splitlines() if line.strip())[:1200]
    return f"{title}\n\n{excerpt}"


def _find_number(text: str, pattern: str) -> float | None:
    match = re.search(pattern, text, flags=re.IGNORECASE)
    if not match:
        return None
    raw = match.group(1)
    if "," in raw and "." in raw:
        raw = raw.replace(",", "")
    elif raw.count(",") > 1:
        raw = raw.replace(",", "")
    elif raw.count(".") > 1:
        raw = raw.replace(".", "")
    else:
        raw = raw.replace(",", ".")
    try:
        return float(raw)
    except ValueError:
        return None


def _correlation_strength(value: float | None) -> str:
    if value is None:
        return "chưa xác định"
    abs_value = abs(value)
    direction = "cùng chiều" if value >= 0 else "ngược chiều"
    if abs_value < 0.3:
        level = "yếu"
    elif abs_value < 0.5:
        level = "yếu đến trung bình"
    elif abs_value < 0.7:
        level = "trung bình"
    else:
        level = "mạnh"
    return f"{level}, {direction}"


import sys

def _call_openrouter(messages: list[dict[str, Any]], temperature: float, max_tokens: int) -> str:
    models_str = settings.openrouter_models
    models = [m.strip() for m in models_str.split(",") if m.strip()] if models_str else []
    if not models:
        models = [settings.openrouter_model]
        
    last_error = None
    for model in models:
        try:
            with urllib.request.urlopen(_openrouter_request(model, messages, temperature, max_tokens), timeout=90) as response:
                data = json.loads(response.read().decode("utf-8"))
            try:
                return data["choices"][0]["message"]["content"].strip()
            except (KeyError, IndexError, TypeError) as exc:
                raise RuntimeError("OpenRouter trả về response không hợp lệ.") from exc
        except urllib.error.HTTPError as exc:
            if exc.code in (404, 429):
                print(f"Warning: Model {model} failed with HTTP {exc.code}, trying next...", file=sys.stderr)
                last_error = exc
                continue
            detail = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"OpenRouter HTTP {exc.code}: {detail}") from exc

    if last_error:
        detail = last_error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"OpenRouter HTTP {last_error.code}: {detail}") from last_error
    raise RuntimeError("No models configured.")


def _openrouter_request(
    model: str,
    messages: list[dict[str, Any]],
    temperature: float,
    max_tokens: int,
) -> urllib.request.Request:
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    return urllib.request.Request(
        settings.openrouter_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.openrouter_api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "Vietnam Highschool Exam AI Dashboard",
        },
        method="POST",
    )


def _format_openrouter_error(error: Exception) -> str:
    raw_error = str(error)

    if "429" in raw_error or "rate limit" in raw_error.lower() or "quota" in raw_error.lower():
        retry_match = re.search(r"retryDelay['\"]?:\s*['\"]?(\d+)s", raw_error)
        if not retry_match:
            retry_match = re.search(r"Please retry in\s+(\d+(?:\.\d+)?)s", raw_error)
        retry_after = f" Bạn có thể thử lại sau khoảng {retry_match.group(1)} giây." if retry_match else ""
        return "OpenRouter API đang bị giới hạn tốc độ hoặc hết quota." + retry_after
    if "401" in raw_error or "403" in raw_error or "unauthorized" in raw_error.lower():
        return "OpenRouter API key không hợp lệ hoặc không có quyền dùng model hiện tại."
    if "402" in raw_error or "more credits" in raw_error.lower() or "fewer max_tokens" in raw_error.lower():
        token_match = re.search(r"can only afford\s+(\d+)", raw_error, flags=re.IGNORECASE)
        token_detail = f" Tài khoản hiện chỉ đủ khoảng {token_match.group(1)} token output cho request này." if token_match else ""
        return "OpenRouter không đủ credit hoặc giới hạn token cho request hiện tại." + token_detail

    return "Không thể kết nối với OpenRouter API. Vui lòng kiểm tra API key, mạng, credit hoặc trạng thái model."
