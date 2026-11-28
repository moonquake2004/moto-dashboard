#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build and validate normalized JSON data files for moto-dashboard-v2.

Reads data-src/brands_*.json, logos.json, specs.js, market_monthly.js and outputs:
  - public/data/dashboard.json
  - public/data/specs.json
  - public/data/monthly.json

Improvements over original build_data.py:
  - Dynamically derives meta.updated from specs.js asOf / latest date instead of hardcoded 2026-11-10
  - Emits structured audit advisories into dashboard.json so the Data Quality UI can display them transparently
  - Outputs pure JSON files (no window.* global pollution) for clean async fetch & caching
"""
import glob
import json
import os
import re
import sys
from collections import Counter
from datetime import date
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data-src")
OUT = os.path.join(ROOT, "public", "data")
PUBLIC_ASSETS = os.path.join(ROOT, "public")

DARK_LOGO_IDS = {
    "aprilia", "cyclone", "benda", "shineray", "kymco",
    "peugeot-motocycles", "piaggio-vespa", "triumph", "zontes",
}
PARALLEL_IMPORT_IDS = {"royal-enfield"}
GROUP_TO_CATEGORY = {
    "国产头部": "国产自主",
    "国产新锐及其他": "国产自主",
    "合资及台系": "合资及台系",
    "进口大贸": "进口大贸",
}
CATEGORY_ORDER = {"国产自主": 0, "合资及台系": 1, "进口大贸": 2}
LOGO_NOTES = {
    "daye": "展示的是旗下启典 KIDEN 品牌标识；广东大冶为企业主体，无独立消费品牌图形标。",
    "loncin": "隆鑫通用 LONCIN 企业标识；其中大排量两轮整车业务在 VOGE 无极品牌下。",
}
CC_MIN, CC_MAX = 245, 3000
PRICE_MIN_YUAN, PRICE_MAX_YUAN = 8000, 1000000


def bucket(cc):
    if not isinstance(cc, int):
        return "未标注"
    if cc < 400:
        return "250-399cc"
    if cc < 700:
        return "400-699cc"
    if cc < 1000:
        return "700-999cc"
    return "1000cc以上"


def parse_price(text):
    if not text:
        return None
    s = str(text).strip()
    for ch in ("￥", "¥", ",", "，", " "):
        s = s.replace(ch, "")
    for ch in ("～", "－", "–", "—"):
        s = s.replace(ch, "~")
    mult = 10000 if "万" in s else 1
    nums = re.findall(r"\d+(?:\.\d+)?", s)
    if not nums:
        return None
    vals = [int(round(float(n) * mult)) for n in nums]
    return {
        "min": min(vals),
        "max": max(vals),
        "from": "起" in s,
        "unit": "万元" if mult > 1 else "元",
    }


def load_js_object(path):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    body = text.split("=", 1)[1].strip().rstrip(";")
    try:
        return json.loads(body)
    except ValueError:
        body = re.sub(r'([{,]\s*)([A-Za-z_]\w*)\s*:', r'\1"\2":', body)
        body = re.sub(r",(\s*[}\]])", r"\1", body)
        return json.loads(body)


def _num(v):
    m = re.search(r"\d+(?:\.\d+)?", str(v).replace(",", "")) if v not in (None, "") else None
    return float(m.group()) if m else None


def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(SRC, "logos.json"), encoding="utf-8") as f:
        logos = json.load(f)

    specs_doc = load_js_object(os.path.join(SRC, "specs.js"))
    specs_models = specs_doc.get("models", {})
    monthly_doc = load_js_object(os.path.join(SRC, "market_monthly.js"))

    brands = []
    errors = []
    advisories = []

    for path in sorted(glob.glob(os.path.join(SRC, "brands_*.json"))):
        with open(path, encoding="utf-8") as f:
            doc = json.load(f)
        group = doc.get("group", "")
        if group not in GROUP_TO_CATEGORY:
            errors.append(f"{os.path.basename(path)}: 未知分组 {group!r}")
        for b in doc["brands"]:
            bid = b.get("id")
            if not bid:
                errors.append(f"{os.path.basename(path)}: 品牌缺少 id")
                continue
            models = []
            seen_names = set()
            for m in b.get("models", []):
                name = (m.get("name") or "").strip()
                if not name:
                    errors.append(f"{bid}: 型号缺 name")
                    continue
                if name.lower() in seen_names:
                    errors.append(f"{bid}: 型号重复 {name!r}")
                seen_names.add(name.lower())

                cc = m.get("cc")
                if cc is not None and (not isinstance(cc, int) or not (CC_MIN <= cc <= CC_MAX)):
                    errors.append(f"{bid}: {name!r} cc 异常 {cc!r}")
                    cc = None

                price_text = m.get("price") or None
                price = parse_price(price_text)
                if price_text and not price:
                    errors.append(f"{bid}: {name!r} 价格无法解析 {price_text!r}")
                elif price and not (PRICE_MIN_YUAN <= price["min"] <= PRICE_MAX_YUAN):
                    errors.append(f"{bid}: {name!r} 价格超界 {price_text!r}")

                src = m.get("source") or None
                if src:
                    u = urlparse(src)
                    if u.scheme != "https":
                        advisories.append({"type": "http_source", "brand": b.get("name"), "model": name, "detail": f"来源非 HTTPS: {src}"})
                    if u.path in ("", "/") and not u.query:
                        advisories.append({"type": "homepage_source", "brand": b.get("name"), "model": name, "detail": f"来源为官网首页: {src}"})

                # Cross-check specs
                s = specs_models.get(f"{b.get('name')}|{name}")
                if s:
                    scc = _num(s.get("cc"))
                    if scc and cc and abs(scc - cc) > 15 and abs(scc - cc) / cc > 0.05:
                        advisories.append({"type": "cc_diff", "brand": b.get("name"), "model": name, "detail": f"参数排量 {int(scc)}cc ≠ 型号表 {cc}cc"})
                    sp = _num(s.get("price"))
                    if sp and price:
                        lo = price["min"] * 0.8
                        hi = (price["max"] or price["min"]) * 1.2
                        if not (lo <= sp <= hi):
                            advisories.append({"type": "price_diff", "brand": b.get("name"), "model": name, "detail": f"参数版本价 {s.get('price')} 偏离指导价 {price_text}"})

                models.append({
                    "name": name,
                    "cc": cc,
                    "type": (m.get("type") or "未分类").strip(),
                    "price": price_text,
                    "priceMin": price["min"] if price else None,
                    "priceMax": price["max"] if price else None,
                    "priceFrom": bool(price["from"]) if price else False,
                    "priceUnit": price["unit"] if price else None,
                    "source": src,
                    "bucket": bucket(cc),
                    "note": (m.get("note") or "").strip() or None,
                })

            lg = logos.get(bid, {})
            logo_file = lg.get("file") if lg.get("status") == "ok" else None
            if logo_file and not os.path.exists(os.path.join(PUBLIC_ASSETS, logo_file)):
                errors.append(f"{bid}: logo 文件不存在 {logo_file}")
                logo_file = None

            brands.append({
                "id": bid,
                "name": b.get("name") or bid,
                "nameEn": b.get("nameEn") or "",
                "company": b.get("company") or "",
                "category": GROUP_TO_CATEGORY.get(group, group),
                "subCategory": b.get("category") or GROUP_TO_CATEGORY.get(group, ""),
                "group": group,
                "marketStatus": "parallel" if bid in PARALLEL_IMPORT_IDS else "official",
                "website": b.get("website") or None,
                "logo": {
                    "file": logo_file,
                    "status": lg.get("status", "missing"),
                    "source": lg.get("source") or None,
                    "note": LOGO_NOTES.get(bid),
                },
                "logoDark": bid in DARK_LOGO_IDS and bool(logo_file),
                "models": models,
                "modelCount": len(models),
                "uncertain": b.get("uncertain", []),
                "sources": b.get("sources", []),
                "note": b.get("note") or "",
            })

    if errors:
        print("数据校验失败：", file=sys.stderr)
        for e in errors:
            print("  ✗", e, file=sys.stderr)
        return 1

    brands.sort(key=lambda x: (CATEGORY_ORDER.get(x["category"], 9), -x["modelCount"], x["name"]))
    official = [b for b in brands if b["marketStatus"] == "official"]
    all_models = [m for b in official for m in b["models"]]
    parallel_models = [m for b in brands if b["marketStatus"] == "parallel" for m in b["models"]]

    by_cat = Counter(b["category"] for b in brands)
    by_cat_models = Counter()
    for b in official:
        by_cat_models[b["category"]] += b["modelCount"]
    by_bucket = Counter(m["bucket"] for m in all_models)
    by_type = Counter(m["type"] for m in all_models)

    updated_date = (specs_doc.get("meta") or {}).get("asOf") or date.today().isoformat()

    dashboard = {
        "meta": {
            "title": "国内 250cc+ 摩托车厂商品牌全景看板",
            "updated": updated_date,
            "scope": "中国市场在售 · 排量 ≥250cc · 各品牌官网/官方渠道当前在售车型",
            "principles": [
                "只收录可在品牌中国官网、官方商城或权威车型库（摩托范/懂车帝）核实的在售车型，不虚构型号",
                "同系列不同版本合并为一条主型号，年款（2026款/2027款）不单列",
                "250cc 整（实际 246–249cc）按 ≥250cc 口径收录",
                "官方指导价未公布或未能核实的记「—」，不做估算",
                "Logo 均为品牌官方图片，未获取到的品牌以品牌标准字兜底并明确标注",
            ],
            "sources": [
                "各品牌中国官网车型页 / 官方价目表",
                "摩托范 58moto.com 品牌在售车型库",
                "懂车帝摩托车型参数页",
                "中国摩托车商会《产销快讯》",
                "中国证券报、广发证券摩托车行业研究报告",
            ],
        },
        "stats": {
            "brandCount": len(brands),
            "brandCountWithModels": sum(1 for b in official if b["modelCount"] > 0),
            "modelCount": len(all_models),
            "modelCountAll": len(all_models) + len(parallel_models),
            "parallelBrandCount": sum(1 for b in brands if b["marketStatus"] == "parallel"),
            "parallelModelCount": len(parallel_models),
            "logoCount": sum(1 for b in brands if b["logo"]["file"]),
            "logoMissing": sum(1 for b in brands if not b["logo"]["file"]),
            "byCategory": dict(by_cat),
            "byCategoryModels": dict(by_cat_models),
            "byBucket": dict(by_bucket),
            "byType": dict(by_type),
        },
        "advisories": advisories,
        "market": {
            "year": 2025,
            "source": "中国摩托车商会《产销快讯》、中国证券报 2026-04-18 隆鑫通用年报摘要、广发证券摩托车行业报告",
            "items": [
                {"label": "250cc以上销量", "value": "95.23", "unit": "万辆", "delta": "+25.87%", "note": "2025年全年"},
                {"label": "500cc以上销量", "value": "20.91", "unit": "万辆", "delta": "+107.56%", "note": "增长最快细分"},
                {"label": "250cc+出口增速", "value": "48.47", "unit": "%", "delta": "", "note": "出口为主要驱动"},
                {"label": "大排量内销CR3", "value": "50.5", "unit": "%", "delta": "", "note": "春风22.8%/钱江15.5%/隆鑫12.2%"},
            ],
            "leaders250": ["春风动力", "隆鑫通用", "钱江摩托", "土星动力", "宗申集团"],
            "leaders500": ["隆鑫通用", "春风动力", "钱江摩托", "广东大冶", "土星动力"],
            "leadersSource": "中国摩托车商会，2025年250cc以上/500cc以上摩托车销量前五企业",
        },
        "brands": brands,
    }

    with open(os.path.join(OUT, "dashboard.json"), "w", encoding="utf-8") as f:
        json.dump(dashboard, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "specs.json"), "w", encoding="utf-8") as f:
        json.dump(specs_doc, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "monthly.json"), "w", encoding="utf-8") as f:
        json.dump(monthly_doc, f, ensure_ascii=False, separators=(",", ":"))

    print(
        f"Prepared data: {len(brands)} brands, {len(all_models)} official models "
        f"(+{len(parallel_models)} parallel), {len(specs_models)} specs, "
        f"{len(advisories)} advisories, updated={updated_date}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
