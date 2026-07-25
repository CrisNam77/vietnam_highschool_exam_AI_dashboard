import json
import logging
import math
import re
from pathlib import Path

import numpy as np
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

# Fixed metadata
YEARS = [2022, 2023, 2024, 2025, 2026]
SUBJECTS = [
    {"id": "toan", "name": "Toán", "column": "toan", "programs": ["CT2006", "CT2018"]},
    {"id": "ngu_van", "name": "Ngữ văn", "column": "ngu_van", "programs": ["CT2006", "CT2018"]},
    {"id": "tieng_anh", "name": "Tiếng Anh", "column": "diem_anh", "programs": ["CT2006", "CT2018"]},
    {"id": "vat_li", "name": "Vật lý", "column": "vat_li", "programs": ["CT2006", "CT2018"]},
    {"id": "hoa_hoc", "name": "Hóa học", "column": "hoa_hoc", "programs": ["CT2006", "CT2018"]},
    {"id": "sinh_hoc", "name": "Sinh học", "column": "sinh_hoc", "programs": ["CT2006", "CT2018"]},
    {"id": "lich_su", "name": "Lịch sử", "column": "lich_su", "programs": ["CT2006", "CT2018"]},
    {"id": "dia_li", "name": "Địa lý", "column": "dia_li", "programs": ["CT2006", "CT2018"]},
    {"id": "gdcd", "name": "GDCD", "column": "gdcd", "programs": ["CT2006"]},
    {"id": "tin_hoc", "name": "Tin học", "column": "tin_hoc", "programs": ["CT2018"]},
    {"id": "cong_nghe_cn", "name": "Công nghệ CN", "column": "cong_nghe_cn", "programs": ["CT2018"]},
    {"id": "cong_nghe_nn", "name": "Công nghệ NN", "column": "cong_nghe_nn", "programs": ["CT2018"]},
    {"id": "gd_ktpl", "name": "GDKTPL", "column": "gd_ktpl", "programs": ["CT2018"]},
]
REGIONS = [
    {"id": "dbsh", "name": "Đồng bằng sông Hồng"},
    {"id": "dnb", "name": "Đông Nam Bộ"},
    {"id": "btbtb", "name": "Bắc Trung Bộ & Duyên hải miền Trung"},
    {"id": "dbscl", "name": "Đồng bằng sông Cửu Long"},
    {"id": "tn", "name": "Tây Nguyên"},
    {"id": "tdmnpb", "name": "Trung du & Miền núi phía Bắc"},
]
# Maps exact vung_mien values in CSV -> region ID
CSV_REGION_TO_ID = {
    "Đồng bằng sông Hồng": "dbsh",
    "Đông Nam Bộ": "dnb",
    "Bắc Trung Bộ và Duyên hải miền Trung": "btbtb",
    "Đồng bằng sông Cửu Long": "dbscl",
    "Tây Nguyên": "tn",
    "Trung du và miền núi phía Bắc": "tdmnpb",
}
PROGRAMS = ["CT2006", "CT2018"]
COMBINATIONS = [
    {"id": "a00", "name": "A00", "subjects": "Toán, Vật lý, Hóa học"},
    {"id": "a01", "name": "A01", "subjects": "Toán, Vật lý, Tiếng Anh"},
    {"id": "a02", "name": "A02", "subjects": "Toán, Vật lý, Sinh học"},
    {"id": "b00", "name": "B00", "subjects": "Toán, Hóa học, Sinh học"},
    {"id": "b08", "name": "B08", "subjects": "Toán, Sinh học, Tiếng Anh"},
    {"id": "c00", "name": "C00", "subjects": "Ngữ văn, Lịch sử, Địa lý"},
    {"id": "c03", "name": "C03", "subjects": "Ngữ văn, Toán, Lịch sử"},
    {"id": "c04", "name": "C04", "subjects": "Ngữ văn, Toán, Địa lý"},
    {"id": "d01", "name": "D01", "subjects": "Toán, Ngữ văn, Tiếng Anh"},
    {"id": "d07", "name": "D07", "subjects": "Toán, Hóa học, Tiếng Anh"},
    {"id": "d14", "name": "D14", "subjects": "Ngữ văn, Lịch sử, Tiếng Anh"},
    {"id": "d15", "name": "D15", "subjects": "Ngữ văn, Địa lý, Tiếng Anh"},
]
COMBO_IDS = [c["id"] for c in COMBINATIONS]

TRACK_SUBJECT_COLUMNS = {
    "KHTN": ["toan", "ngu_van", "ngoai_ngu", "vat_li", "hoa_hoc", "sinh_hoc"],
    "KHXH": ["toan", "ngu_van", "ngoai_ngu", "lich_su", "dia_li", "gdcd"],
}
TRACK_COMPARISON_SUBJECT_COLUMNS = {
    "KHTN": ["toan", "ngu_van", "ngoai_ngu", "vat_li", "hoa_hoc", "sinh_hoc"],
    "KHXH": ["toan", "ngu_van", "ngoai_ngu", "lich_su", "dia_li", "gdcd"],
}

def clean_float(val):
    if pd.isna(val) or math.isnan(val) or math.isinf(val):
        return None
    return float(val)

def subject_applies_to_program(subject, program):
    return program == "all" or program in subject["programs"]

def normalize_program(value):
    value = str(value).strip().upper()
    if value in {"2006", "CT2006"}:
        return "CT2006"
    if value in {"2018", "CT2018"}:
        return "CT2018"
    return value

def valid_mean(series):
    value = series.mean()
    return None if pd.isna(value) else float(value)


def build_track_region_analysis(df: pd.DataFrame) -> list[dict]:
    """Build a program-aware region comparison for the Simpson analysis."""
    target = df[(df["nam"] == 2023) & (df["chuong_trinh"] == "CT2006")].copy()
    if "ban" not in target.columns or target.empty:
        return []

    english_column = "diem_anh" if "diem_anh" in target.columns else "ngoai_ngu"
    track_columns = {
        track: [english_column if column == "ngoai_ngu" else column for column in columns]
        for track, columns in TRACK_SUBJECT_COLUMNS.items()
    }
    rows: list[dict] = []

    for region_name, region_df in target.groupby("vung_mien"):
        region_id = CSV_REGION_TO_ID.get(str(region_name), "other")
        track_frames: dict[str, pd.DataFrame] = {}
        for track, columns in track_columns.items():
            track_df = region_df[region_df["ban"] == track].copy()
            if track_df.empty:
                continue
            row_scores = track_df[columns].mean(axis=1, skipna=True).dropna()
            if row_scores.empty:
                continue
            track_frames[track] = row_scores.to_frame("score")

        total_candidates = sum(len(frame) for frame in track_frames.values())
        if total_candidates == 0:
            continue

        for track, frame in track_frames.items():
            candidate_count = len(frame)
            rows.append({
                "year": 2023,
                "program": "CT2006",
                "regionId": region_id,
                "regionName": str(region_name),
                "track": track,
                "average": round(float(frame["score"].mean()), 3),
                "candidateCount": int(candidate_count),
                "share": round(float(candidate_count / total_candidates * 100), 1),
            })

        weighted_sum = sum(float(frame["score"].sum()) for frame in track_frames.values())
        rows.append({
            "year": 2023,
            "program": "CT2006",
            "regionId": region_id,
            "regionName": str(region_name),
            "track": "all",
            "average": round(weighted_sum / total_candidates, 3),
            "candidateCount": int(total_candidates),
            "share": 100,
        })

    return rows


def build_track_national_comparison(df: pd.DataFrame) -> list[dict]:
    """Compare raw five-subject means with within-subject standardized means."""
    target = df[
        (df["chuong_trinh"] == "CT2006")
        & (df["nam"].isin([2022, 2023, 2024]))
        & (df["ban"].isin(TRACK_COMPARISON_SUBJECT_COLUMNS))
    ].copy()
    rows: list[dict] = []

    for year, year_df in target.groupby("nam"):
        national = df[(df["chuong_trinh"] == "CT2006") & (df["nam"] == year)]
        means = national[list({column for columns in TRACK_COMPARISON_SUBJECT_COLUMNS.values() for column in columns})].mean()
        stds = national[list({column for columns in TRACK_COMPARISON_SUBJECT_COLUMNS.values() for column in columns})].std(ddof=0)

        for track, columns in TRACK_COMPARISON_SUBJECT_COLUMNS.items():
            complete = year_df[year_df["ban"] == track].dropna(subset=columns).copy()
            if complete.empty:
                continue
            raw = complete[columns].mean(axis=1)
            z_scores = (complete[columns] - means[columns]) / stds[columns]
            relative = z_scores.mean(axis=1)
            rows.append({
                "year": int(year),
                "program": "CT2006",
                "track": track,
                "candidateCount": int(len(complete)),
                "rawMean": round(float(raw.mean()), 3),
                "relativeMean": round(float(relative.mean()), 3),
            })

    return rows

def generate_bins(score_series, min_score, max_score, step):
    counts, edges = np.histogram(score_series.dropna(), bins=np.arange(min_score, max_score + step + step/2, step))
    total = counts.sum()
    bins = []
    for i in range(len(counts)):
        start = float(edges[i])
        end = float(edges[i+1])
        c = int(counts[i])
        bins.append({
            "start": round(start, 2),
            "end": round(end, 2),
            "label": f"{start:.2f}-{end:.2f}",
            "percentage": round(c / total * 100, 2) if total > 0 else 0,
            "count": c
        })
    return bins

def mad(series):
    median = series.median()
    return (series - median).abs().mean()

def build_subject_distribution(year, subject, series, province=None):
    clean_series = series.dropna()
    if len(clean_series) == 0:
        return None, None

    record = {
        "year": year,
        "type": "subject",
        "key": subject["id"],
        "name": subject["name"],
        "scoreMin": 0,
        "scoreMax": 10,
        "binSize": 0.25,
        "bins": generate_bins(clean_series, 0, 10, 0.25)
    }
    stats = {
        "year": year,
        "type": "subject",
        "key": subject["id"],
        "name": subject["name"],
        "candidateCount": int(len(clean_series)),
        "mean": clean_float(clean_series.mean()) or 0,
        "median": clean_float(clean_series.median()) or 0,
        "std": clean_float(clean_series.std()) or 0,
        "mad": clean_float(mad(clean_series)) or 0,
        "mode": clean_float(clean_series.mode().iloc[0] if not clean_series.mode().empty else 0) or 0,
        "underFiveCount": int((clean_series < 5).sum()),
        "underFiveRate": round(float((clean_series < 5).mean() * 100), 1),
        "eightPlusCount": int((clean_series >= 8).sum()),
        "eightPlusRate": round(float((clean_series >= 8).mean() * 100), 1),
        "perfectCount": int((clean_series == 10).sum()),
        "zeroCount": int((clean_series == 0).sum()),
        "belowOneCount": int((clean_series <= 1).sum()),
        "belowOneRate": round(float((clean_series <= 1).mean() * 100), 2)
    }
    if province is not None:
        record["province"] = province
        stats["province"] = province
    return record, stats

def build_combination_distribution(year, combination, series, province=None):
    clean_series = series.dropna()
    if len(clean_series) == 0:
        return None, None

    record = {
        "year": year,
        "type": "combination",
        "key": combination["id"],
        "name": combination["name"],
        "scoreMin": 0,
        "scoreMax": 30,
        "binSize": 0.25,
        "bins": generate_bins(clean_series, 0, 30, 0.25)
    }
    stats = {
        "year": year,
        "type": "combination",
        "key": combination["id"],
        "name": combination["name"],
        "candidateCount": int(len(clean_series)),
        "mean": clean_float(clean_series.mean()) or 0,
        "median": clean_float(clean_series.median()) or 0,
        "std": clean_float(clean_series.std()) or 0,
        "mad": clean_float(mad(clean_series)) or 0,
        "mode": clean_float(clean_series.mode().iloc[0] if not clean_series.mode().empty else 0) or 0,
        "underFifteenCount": int((clean_series < 15).sum()),
        "underFifteenRate": round(float((clean_series < 15).mean() * 100), 1),
        "aboveTwentyFourCount": int((clean_series >= 24).sum()),
        "aboveTwentyFourRate": round(float((clean_series >= 24).mean() * 100), 1),
        "aboveTwentySevenCount": int((clean_series >= 27).sum()),
        "aboveTwentySevenRate": round(float((clean_series >= 27).mean() * 100), 1),
        "maxScoreCount": int((clean_series == 30).sum()),
    }
    if province is not None:
        record["province"] = province
        stats["province"] = province
    return record, stats

def compact_distribution_record(record):
    return {
        "year": record["year"],
        "type": record["type"],
        "key": record["key"],
        "name": record["name"],
        "province": record["province"],
        "candidateCount": int(sum(bin_item["count"] for bin_item in record["bins"])),
        "counts": [int(bin_item["count"]) for bin_item in record["bins"]],
    }

def main():
    data_path = Path("data/processed/final_data.csv")
    if not data_path.exists():
        logging.error(f"Cannot find {data_path}. Please run scripts/build_final_data.py first.")
        return

    logging.info(f"Loading data from {data_path}...")
    df = pd.read_csv(data_path)
    df["chuong_trinh"] = df["chuong_trinh"].map(normalize_program)

    logging.info("Calculating KPIs...")
    total_candidates = len(df)
    total_provinces = df["ten_tinh"].nunique()

    # candidatesByYear and nationalAverageByYear
    nat_avg_yr = []
    candidates_yr = []
    
    for y in YEARS:
        df_y = df[df["nam"] == y]
        for p in PROGRAMS + ["all"]:
            if p == "all":
                df_yp = df_y
            else:
                df_yp = df_y[df_y["chuong_trinh"] == p]
                
            if len(df_yp) > 0:
                candidates_yr.append({"year": y, "program": p, "value": int(len(df_yp))})
                subj_means = [
                    mean_value
                    for s in SUBJECTS
                    if subject_applies_to_program(s, p) and s["column"] in df_yp.columns
                    for mean_value in [valid_mean(df_yp[s["column"]])]
                    if mean_value is not None
                ]
                if subj_means:
                    val = np.nanmean(subj_means)
                    nat_avg_yr.append({"year": y, "program": p, "value": round(float(val), 2)})
        
    overall_values = [item["value"] for item in nat_avg_yr if item.get("program") == "all"]
    overall_avg = np.mean(overall_values) if overall_values else None

    overviewKpis = [
        {"label": "Tổng số thí sinh", "value": f"{total_candidates/1000000:.2f} triệu"},
        {"label": "Số tỉnh/thành", "value": str(total_provinces)},
        {"label": "Giai đoạn", "value": f"{min(YEARS)}-{max(YEARS)}"},
        {"label": "Điểm TB toàn quốc", "value": f"{overall_avg:.2f}" if overall_avg is not None else "—"},
    ]

    logging.info("Calculating subject stats...")
    subjectAverages = []
    for p in PROGRAMS + ["all"]:
        if p == "all":
            df_p = df
        else:
            df_p = df[df["chuong_trinh"] == p]
            
        if len(df_p) > 0:
            for s in SUBJECTS:
                sid = s["id"]
                col = s["column"]
                if subject_applies_to_program(s, p) and col in df_p.columns:
                    val = df_p[col].mean()
                    if pd.isna(val):
                        continue
                    subjectAverages.append({
                        "subjectId": sid, 
                        "subjectName": s["name"], 
                        "program": p,
                        "value": round(float(val), 2)
                    })

    subjectYearMatrix = []
    for y in YEARS:
        df_y = df[df["nam"] == y]
        for p in PROGRAMS + ["all"]:
            if p == "all":
                df_yp = df_y
            else:
                df_yp = df_y[df_y["chuong_trinh"] == p]
            
            if len(df_yp) == 0:
                continue

            for s in SUBJECTS:
                sid = s["id"]
                col = s["column"]
                if subject_applies_to_program(s, p) and col in df_yp.columns:
                    series = df_yp[col].dropna()
                    if len(series) == 0:
                        continue
                    avg = series.mean()
                    under5 = (series < 5).mean() * 100
                    eight_plus = (series >= 8).mean() * 100
                    perfect10 = int((series == 10).sum())
                    subjectYearMatrix.append({
                        "subjectId": sid,
                        "subjectName": s["name"],
                        "year": y,
                        "program": p,
                        "average": round(float(avg), 2),
                        "underFive": round(float(under5), 1),
                        "eightPlus": round(float(eight_plus), 1),
                        "perfect10": perfect10
                    })

    underFiveRates = []
    eightPlusRates = []
    latest_year = max(YEARS)
    for p in PROGRAMS + ["all"]:
        for s in SUBJECTS:
            sid = s["id"]
            latest = [row for row in subjectYearMatrix if row["subjectId"] == sid and row["year"] == latest_year and row["program"] == p]
            if latest:
                underFiveRates.append({"subjectId": sid, "subjectName": s["name"], "program": p, "value": latest[0]["underFive"]})
                eightPlusRates.append({"subjectId": sid, "subjectName": s["name"], "program": p, "value": latest[0]["eightPlus"]})

    logging.info("Calculating province and region stats...")
    provinceRankings = []
    regionAverages = []
    
    for y in YEARS:
        df_y = df[df["nam"] == y]
        for s in SUBJECTS:
            sid = s["id"]
            col = s["column"]
            if col in df_y.columns:
                # Province
                grp = df_y.groupby(["ten_tinh", "vung_mien"])[col].agg(["mean", "count"]).reset_index()
                for _, row in grp.iterrows():
                    if pd.notna(row["mean"]):
                        provinceRankings.append({
                            "province": str(row["ten_tinh"]),
                            "regionId": "unknown", # Will map below
                            "regionName": str(row["vung_mien"]),
                            "year": y,
                            "subjectId": sid,
                            "subjectName": s["name"],
                            "average": round(float(row["mean"]), 2),
                            "candidates": int(row["count"])
                        })
                
                # Region
                grp_reg = df_y.groupby("vung_mien")[col].mean().reset_index()
                for _, row in grp_reg.iterrows():
                    if pd.notna(row[col]):
                        regionAverages.append({
                            "regionId": "unknown",
                            "regionName": str(row["vung_mien"]),
                            "year": y,
                            "subjectId": sid,
                            "subjectName": s["name"],
                            "average": round(float(row[col]), 2)
                        })

    # Map CSV vung_mien names (full) to region IDs
    for item in provinceRankings:
        item["regionId"] = CSV_REGION_TO_ID.get(item["regionName"], "other")
    for item in regionAverages:
        item["regionId"] = CSV_REGION_TO_ID.get(item["regionName"], "other")

    regionSubjectMatrix = [item for item in regionAverages if item["year"] == max(YEARS)]
    trackRegionAnalysis = build_track_region_analysis(df)
    trackNationalComparison = build_track_national_comparison(df)

    logging.info("Calculating distributions and detailed stats...")
    subjectDistributions = []
    subjectProvinceDistributionCounts = []
    combinationDistributions = []
    combinationProvinceDistributionCounts = []
    distributionStats = []
    provinceDistributionStats = []
    combinationProvinceThresholds = []

    for y in YEARS:
        df_y = df[df["nam"] == y]
        
        # Subjects
        for s in SUBJECTS:
            sid = s["id"]
            col = s["column"]
            if col in df_y.columns:
                record, stats = build_subject_distribution(y, s, df_y[col])
                if record is None or stats is None:
                    continue
                subjectDistributions.append(record)
                distributionStats.append(stats)

                for province, province_series in df_y.groupby("ten_tinh")[col]:
                    province_record, province_stats = build_subject_distribution(y, s, province_series, str(province))
                    if province_record is None or province_stats is None:
                        continue
                    subjectProvinceDistributionCounts.append(compact_distribution_record(province_record))
                    provinceDistributionStats.append(province_stats)

        # Combinations
        for c in COMBINATIONS:
            cid = c["id"]
            col_name = f"diem_khoi_{cid}"
            if col_name in df_y.columns:
                record, stats = build_combination_distribution(y, c, df_y[col_name])
                if record is None or stats is None:
                    continue
                combinationDistributions.append(record)
                distributionStats.append(stats)

                thresholds = np.arange(0, 30.25, 0.25)
                for province, province_series in df_y.groupby("ten_tinh")[col_name]:
                    province_name = str(province)
                    province_record, province_stats = build_combination_distribution(y, c, province_series, province_name)
                    if province_record is None or province_stats is None:
                        continue
                    combinationProvinceDistributionCounts.append(compact_distribution_record(province_record))
                    provinceDistributionStats.append(province_stats)

                    scores = province_series.dropna().to_numpy(dtype=float)
                    scores.sort()
                    counts = len(scores) - np.searchsorted(scores, thresholds, side="left")
                    combinationProvinceThresholds.append({
                        "year": y,
                        "province": province_name,
                        "key": cid,
                        "name": c["name"],
                        "candidateCount": int(len(scores)),
                        "counts": [int(count) for count in counts],
                    })

    logging.info("Writing TS file...")
    
    out_path = Path("frontend/src/data/data.ts")
    
    final_data = {
        "YEARS": YEARS,
        "SUBJECTS": SUBJECTS,
        "REGIONS": REGIONS,
        "PROGRAMS": PROGRAMS,
        "COMBINATIONS": COMBINATIONS,
        "overviewKpis": overviewKpis,
        "nationalAverageByYear": nat_avg_yr,
        "candidatesByYear": candidates_yr,
        "subjectAverages": subjectAverages,
        "subjectYearMatrix": subjectYearMatrix,
        "underFiveRates": underFiveRates,
        "eightPlusRates": eightPlusRates,
        "provinceRankings": provinceRankings,
        "regionAverages": regionAverages,
        "regionSubjectMatrix": regionSubjectMatrix,
        "trackRegionAnalysis": trackRegionAnalysis,
        "trackNationalComparison": trackNationalComparison,
        "subjectDistributions": subjectDistributions,
        "subjectProvinceDistributionCounts": subjectProvinceDistributionCounts,
        "combinationDistributions": combinationDistributions,
        "combinationProvinceDistributionCounts": combinationProvinceDistributionCounts,
        "combinationProvinceThresholds": combinationProvinceThresholds,
        "distributionStats": distributionStats,
        "provinceDistributionStats": provinceDistributionStats
    }
    
    data_json = json.dumps(final_data, ensure_ascii=False, indent=2)
    data_json = re.sub(
        r'"counts": \[\n([\s\d,]+?)\n\s+\]',
        lambda match: '"counts": [' + ', '.join(re.findall(r"\d+", match.group(1))) + ']',
        data_json,
    )
    ts_content = (
        "/**\n"
        " * AUTO-GENERATED FILE - DO NOT EDIT MANUALLY.\n"
        " *\n"
        " * Generated by: scripts/generate_dashboard_json.py\n"
        " * This file is committed so the dashboard can run immediately after cloning.\n"
        " */\n"
        "/* eslint-disable */\n"
        "// @ts-nocheck\n"
        f"const data = {data_json};\n"
        "export default data;"
    )
    out_path.write_text(ts_content, encoding="utf-8")

    logging.info(f"Successfully generated {out_path}")

if __name__ == "__main__":
    main()

