#!/usr/bin/env python3
"""把技藝競賽學科題庫 PDF 轉成遊戲用題庫檔（banks/bank-<id>.js）。

題庫 PDF 格式（新北市國中技藝競賽）：
    （答案） 題號. 題幹（1）選項一（2）選項二（3）選項三（4）選項四。

用法：
    python3 tools/parse_bank.py 題庫.pdf --id 01114 [--force-image 178,200]

產出：
    banks/bank-<id>.js          題庫資料（window.QUESTION_BANKS 註冊）
    banks/img/<id>-<題號>.png   圖片題整題截圖
    docs/review/<id>.md         校對清單（需人工確認的題目）
並更新 banks/manifest.js。

原則：題目與答案只取自 PDF，不自行補寫。無法可靠轉成文字的題目（含圖片、
特殊排版）一律以 PDF 原圖截圖呈現，並列入校對清單。
"""
import argparse
import json
import re
import sys
from pathlib import Path

import pdfplumber
import pypdfium2 as pdfium

# Word 以 Symbol 字型輸出的字元會落在私用區（U+F0xx），依 Symbol 編碼表還原。
SYMBOL_MAP = {
    0xF06D: "μ", 0xF0B0: "°", 0xF02B: "+", 0xF02D: "−", 0xF0B4: "×",
    0xF0B1: "±", 0xF0A3: "≤", 0xF0B3: "≥", 0xF0B9: "≠", 0xF0C6: "∅",
    0xF0D6: "√", 0xF0A5: "∞", 0xF0D7: "·", 0xF0BB: "≈", 0xF070: "π",
    0xF061: "α", 0xF062: "β", 0xF071: "θ", 0xF066: "φ", 0xF044: "Δ",
}
Q_START = re.compile(r"^（\s*([1-4])\s*）?\s*(\d+)\s*\.(?!\d)\s*")
OPT = ["（1）", "（2）", "（3）", "（4）"]
ASCII_WORD = re.compile(r"[A-Za-z0-9.%)]")
TOL = dict(x_tolerance=8, y_tolerance=3, keep_blank_chars=True)
ROOT = Path(__file__).resolve().parent.parent


def map_symbols(text):
    out = []
    unknown = []
    for ch in text:
        cp = ord(ch)
        if cp in SYMBOL_MAP:
            out.append(SYMBOL_MAP[cp])
        elif 0xE000 <= cp <= 0xF8FF:
            out.append("�")
            unknown.append(hex(cp))
        else:
            out.append(ch)
    return "".join(out), unknown


def read_lines(pdf):
    """逐行讀出 (頁索引, top, bottom, 文字)，去掉頁碼。"""
    lines = []
    for pi, page in enumerate(pdf.pages):
        for ln in page.extract_text_lines(**TOL):
            text = ln["text"].strip()
            if not text:
                continue
            if re.fullmatch(r"\d{1,3}", text) and ln["top"] > page.height * 0.85:
                continue  # 頁碼
            ans_x1 = None
            if Q_START.match(text):
                for c in ln["chars"]:
                    if c["text"] in "）)":
                        ans_x1 = c["x1"]
                        break
            lines.append((pi, ln["top"], ln["bottom"], text, ans_x1))
    return lines


def join_text(parts):
    s = ""
    for p in parts:
        if s and ASCII_WORD.match(s[-1]) and ASCII_WORD.match(p[0]) and re.match(r"[A-Za-z]", p[0]) and re.search(r"[A-Za-z]$", s):
            s += " "
        s += p
    return re.sub(r"[ \u3000]{2,}", " ", s).strip()


def split_options(body):
    """從句尾往前找（4）（3）（2）（1），回傳 (題幹, [選項...], 句尾)。"""
    pos = []
    end = len(body)
    for marker in reversed(OPT):
        i = body.rfind(marker, 0, end)
        if i < 0:
            return None
        pos.append(i)
        end = i
    pos.reverse()
    stem = body[: pos[0]].strip()
    opts = []
    for k in range(4):
        start = pos[k] + len(OPT[k])
        stop = pos[k + 1] if k < 3 else len(body)
        opts.append(body[start:stop].strip())
    tail = ""
    last = opts[3]
    # 選項四後以空白隔開的共用尾詞（如「（4）梅花 鉸刀。」「（4）0.05 公厘。」）
    m = re.match(r"^(.*\S)\s+([^\s（）]{1,6}[。？?]?)$", last)
    numeric = m and all(re.fullmatch(r"[\d./]+", o) for o in opts[:3] + [m.group(1)])
    if m and (numeric or not re.search(r"[A-Za-z]", m.group(2))):
        cand = m.group(2).rstrip("。")
        if cand and not any(o.rstrip("。").endswith(cand) for o in opts[:3]):
            opts[3] = m.group(1)
            tail = m.group(2)
    opts = [re.sub(r"[。．.]$", "", o).strip() if not re.search(r"\d\.$", o) else o for o in opts]
    opts[3] = opts[3].rstrip("。")
    return stem, opts, tail


def crop_question(pdf_path, regions, out_png, x_start, scale=3):
    """把題目所在區域（可能跨頁）截圖，上下串接成一張 PNG。"""
    from PIL import Image
    doc = pdfium.PdfDocument(str(pdf_path))
    tiles = []
    for pi, top, bottom in regions:
        page = doc[pi]
        w, h = page.get_size()
        img = page.render(scale=scale).to_pil()
        x0, x1 = x_start, w - 40
        box = [int(x0 * scale), int(max(0, top - 4) * scale), int(x1 * scale), int(min(h, bottom) * scale)]
        tiles.append(img.crop(box))
    width = max(t.width for t in tiles)
    total = sum(t.height for t in tiles)
    canvas = Image.new("RGB", (width, total), "white")
    y = 0
    for t in tiles:
        canvas.paste(t, (0, y))
        y += t.height
    # 去掉左右空白
    gray = canvas.convert("L").point(lambda v: 0 if v > 245 else 255)
    bbox = gray.getbbox()
    if bbox:
        canvas = canvas.crop((max(0, bbox[0] - 12), 0, min(width, bbox[2] + 12), total))
    canvas.save(out_png)


def adj_top(line, pages_images):
    """題目起始行的實際頂端：行內圖片可能比文字高。"""
    pi, top, bottom = line[0], line[1], line[2]
    tops = [im[0] for im in pages_images.get(pi, []) if im[0] < bottom and im[1] > top]
    return min([top] + tops)


def question_regions(gi, groups, pages_images, page_heights):
    """回傳 {頁索引: [top, bottom]}，涵蓋本題文字與夾在本題範圍內的圖片。"""
    g = groups[gi]
    regions = {}
    for k, (pi, top, bottom, *_) in enumerate(g["lines"]):
        if k == 0:
            top = adj_top(g["lines"][0], pages_images)
        r = regions.setdefault(pi, [top, bottom])
        r[0], r[1] = min(r[0], top), max(r[1], bottom)
    last_pi = max(regions)
    nxt = groups[gi + 1]["lines"][0] if gi + 1 < len(groups) else None
    if nxt and nxt[0] == last_pi:
        regions[last_pi][1] = max(regions[last_pi][1], adj_top(nxt, pages_images) - 1)
    else:
        # 本題是該頁最後一題：延伸到頁尾前，涵蓋題後的圖
        below = [im[1] for im in pages_images.get(last_pi, []) if im[0] >= regions[last_pi][0]]
        regions[last_pi][1] = max([regions[last_pi][1]] + below)
        if nxt:
            imgs_next = [im for im in pages_images.get(nxt[0], []) if im[1] <= nxt[1]]
            if imgs_next:
                regions[nxt[0]] = [min(im[0] for im in imgs_next), adj_top(nxt, pages_images) - 1]
    return regions


def parse(pdf_path, bank_id, force_image, fixes):
    with pdfplumber.open(pdf_path) as pdf:
        lines = read_lines(pdf)
        pages_images = {pi: [(im["top"], im["bottom"]) for im in p.images] for pi, p in enumerate(pdf.pages)}
        page_heights = {pi: p.height for pi, p in enumerate(pdf.pages)}
        title_lines = []
        for ln in lines:
            if Q_START.match(ln[3]):
                break
            title_lines.append(ln[3])

    # 依題目起始行分組
    groups = []
    for ln in lines:
        m = Q_START.match(ln[3])
        # 題號必須接續上一題，避免把「（4）39.98」這類選項行誤判成新題
        if m and int(m.group(2)) == (groups[-1]["num"] + 1 if groups else 1):
            groups.append({"answer": int(m.group(1)), "num": int(m.group(2)), "lines": [ln]})
        elif groups:
            g = groups[-1]
            if re.fullmatch(r"[\d\s:：.）)]+", ln[3]) and any("（4）" in l[3] for l in g["lines"]):
                g.setdefault("dropped", []).append(ln[3])  # 頁面上的殘留隱藏文字
                continue
            g["lines"].append(ln)

    questions, review = [], []
    for gi, g in enumerate(groups):
        regions = question_regions(gi, groups, pages_images, page_heights)
        has_img = any(
            r[0] - 1 <= (im[0] + im[1]) / 2 <= r[1] + 1
            for pi, r in regions.items() for im in pages_images.get(pi, [])
        )

        raw_text = join_text([ln[3] for ln in g["lines"]])
        text, unknown = map_symbols(raw_text)
        applied = []
        for old, new in fixes.get(str(g["num"]), []):
            if old not in text:
                raise SystemExit(f"overrides：第 {g['num']} 題找不到「{old}」")
            text = text.replace(old, new)
            applied.append(f"「{old}」→「{new}」")
        body = Q_START.sub("", text, count=1)
        parsed = split_options(body)
        q = {"id": f"{bank_id}-{g['num']:03d}", "num": g["num"], "answer": g["answer"], "source": body}
        notes = []
        image_mode = has_img or g["num"] in force_image or parsed is None or unknown
        if parsed:
            stem, opts, tail = parsed
            q.update(stem=stem, options=opts, tail=tail)
            if any(not o for o in opts):
                image_mode = True
                notes.append("選項為圖片或空白")
            if tail:
                notes.append(f"偵測到選項後共用尾詞「{tail}」，題幹顯示為「…＿＿{tail}」")
        else:
            notes.append("無法切出四個選項")
        if applied:
            notes.append("依 PDF 原圖修正：" + "、".join(applied))
        if g.get("dropped"):
            notes.append(f"已忽略頁面殘留文字 {g['dropped']}")
        if unknown:
            notes.append(f"有無法辨識的特殊字元 {unknown}")
        if raw_text != map_symbols(raw_text)[0] or any(0xF000 <= ord(c) <= 0xF0FF for c in raw_text):
            notes.append("含 Symbol 字型符號，已依字型編碼還原")
        if image_mode:
            fname = f"{bank_id}-{g['num']:03d}.png"
            x_start = (g["lines"][0][4] or 60) + 3  # 從答案括號右側開始截，避免截圖洩漏答案
            crop_question(pdf_path, [(pi, r[0], r[1]) for pi, r in sorted(regions.items())], ROOT / "banks" / "img" / fname, x_start)
            q["image"] = f"banks/img/{fname}"
            if has_img:
                notes.append("題目含圖片，以 PDF 原圖截圖呈現")
            if g["num"] in force_image:
                notes.append("特殊排版（指定以原圖呈現）")
        if notes:
            review.append((q, notes))
        questions.append(q)
    return title_lines, questions, review


def check(questions):
    errs = []
    nums = [q["num"] for q in questions]
    if nums != list(range(1, len(nums) + 1)):
        seen = set()
        for n in nums:
            if n in seen:
                errs.append(f"題號重複：{n}")
            seen.add(n)
        missing = sorted(set(range(1, max(nums) + 1)) - seen)
        if missing:
            errs.append(f"缺題號：{missing}")
    for q in questions:
        if q["answer"] not in (1, 2, 3, 4):
            errs.append(f"{q['num']} 答案不在 1–4")
        if "options" not in q and "image" not in q:
            errs.append(f"{q['num']} 沒有選項也沒有截圖")
    return errs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--id", required=True, help="題庫代碼，例如 01114")
    ap.add_argument("--name", help="顯示名稱，預設取 PDF 標題（如「機械職群」）")
    ap.add_argument("--force-image", default="", help="以原圖呈現的題號，逗號分隔")
    ap.add_argument("--source", help="來源檔名（顯示用），預設為 PDF 檔名")
    args = ap.parse_args()
    force = {int(x) for x in args.force_image.split(",") if x.strip()}
    ov_path = ROOT / "tools" / "overrides.json"
    ov = json.loads(ov_path.read_text(encoding="utf-8")).get(args.id, {}) if ov_path.exists() else {}
    force |= set(ov.get("force_image", []))
    fixes = ov.get("fix", {})

    (ROOT / "banks" / "img").mkdir(parents=True, exist_ok=True)
    (ROOT / "docs" / "review").mkdir(parents=True, exist_ok=True)
    titles, questions, review = parse(args.pdf, args.id, force, fixes)
    name = args.name
    if not name:
        for t in titles:
            m = re.search(r"(\S+?)學科題庫", t)
            if m:
                name = m.group(1)
    name = name or args.id
    title = titles[0] if titles else ""

    src = args.source or Path(args.pdf).name
    errs = check(questions)
    bank = {"id": args.id, "name": name, "title": title, "count": len(questions),
            "source": src, "questions": questions}
    js = ("window.QUESTION_BANKS = window.QUESTION_BANKS || {};\n"
          f"window.QUESTION_BANKS[{json.dumps(args.id)}] = "
          + json.dumps(bank, ensure_ascii=False, indent=1) + ";\n")
    (ROOT / "banks" / f"bank-{args.id}.js").write_text(js, encoding="utf-8")

    # 更新清單
    manifest_path = ROOT / "banks" / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else []
    manifest = [m for m in manifest if m["id"] != args.id]
    manifest.append({"id": args.id, "name": name, "count": len(questions), "file": f"banks/bank-{args.id}.js"})
    manifest.sort(key=lambda m: m["id"])
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    (ROOT / "banks" / "manifest.js").write_text(
        "// 由 tools/parse_bank.py 自動產生；新增題庫後重新執行即可\nwindow.BANK_MANIFEST = "
        + json.dumps(manifest, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")

    # 校對清單
    md = [f"# 校對清單：{name}（{args.id}）", "",
          f"來源：{src}　共 {len(questions)} 題，需確認 {len(review)} 題。", ""]
    if errs:
        md += ["## 自動檢核錯誤", ""] + [f"- {e}" for e in errs] + [""]
    else:
        md += ["自動檢核：題號 1–%d 連續、答案皆為 1–4、每題皆有選項或截圖。" % len(questions), ""]
    md += ["## 需確認題目", "", "| 題號 | 答案 | 狀況 | 解析結果 |", "|---|---|---|---|"]
    for q, notes in review:
        shown = q.get("stem", "") + (f"<br>![第{q['num']}題](../../{q['image']})" if "image" in q else "")
        if "options" in q and "image" not in q:
            shown += " / " + " / ".join(f"({i+1}){o}" for i, o in enumerate(q["options"]))
            if q.get("tail"):
                shown += f" / 尾詞：{q['tail']}"
        md.append(f"| {q['num']} | {q['answer']} | {'；'.join(notes)} | {shown.replace('|', '｜')} |")
    (ROOT / "docs" / "review" / f"{args.id}.md").write_text("\n".join(md) + "\n", encoding="utf-8")

    print(f"{name}：{len(questions)} 題，校對 {len(review)} 題，檢核錯誤 {len(errs)}")
    for e in errs:
        print("  !", e)
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
