# -*- coding: utf-8 -*-
"""从龙老师原文（extracted/*.md|*.txt）按关键词抽取规则与案例。
只做原文切分与去重，不生成任何原文没有的断语；命中不足的分类显式标注待确认。
输出 extracted/rules/rules.json 与 cases.json（供 build_data.py 打包）。
"""
import os, re, json, hashlib

ROOT = "/home/user/Doubao/chats/38461982917829890/风水资料/extracted"
OUT = os.path.join(ROOT, "rules")
os.makedirs(OUT, exist_ok=True)

FILES = {
    "双星断事.md": "双星断事.md",
    "玄空风水实例判断.txt": "玄空风水实例判断.txt",
    "风水课6月7月.txt": "风水课6月7月.txt",
}

def read_segments():
    segs = []
    for fn in FILES:
        p = os.path.join(ROOT, fn)
        if not os.path.exists(p):
            continue
        text = open(p, encoding="utf-8", errors="ignore").read()
        # 按空行切大块，再按编号/换行切小句，保留可回溯原文
        for block in re.split(r"\n\s*\n", text):
            block = block.strip()
            if not block:
                continue
            # 块内按换行/编号再切
            parts = re.split(r"(?:\n|(?<=[。！？；;])\s*(?=\d+[、.）)]|[（(]?[一二三四五六七八九十]+[、.）)]))", block)
            for s in parts:
                s = re.sub(r"\s+", " ", s).strip()
                if 12 <= len(s) <= 420:
                    segs.append({"file": fn, "text": s})
    return segs

CATS = [
    ("yuanYun", "三元九运/旺山旺向", ["元运", "旺山旺向", "当运", "退运", "三元九运", "运盘"]),
    ("paiPan", "排盘/顺逆/替卦", ["入中", "顺飞", "逆飞", "三元龙", "替卦", "兼向", "山星", "向星", "挨星", "飞星"]),
    ("liuNian", "流年飞星", ["流年", "年星", "紫白", "年飞星"]),
    ("liuYue", "流月飞星", ["流月", "月飞星", "月星"]),
    ("taiSui", "太岁", ["太岁", "值太岁", "冲太岁", "害太岁", "刑太岁"]),
    ("sanSha", "三煞", ["三煞", "三杀"]),
    ("wuHuang", "五黄", ["五黄"]),
    ("luanTou", "峦头/形煞", ["峦头", "形煞", "尖角", "路冲", "天斩", "反弓", "缺角", "缺宫", "三角煞", "官非煞"]),
    ("shuiFa", "水法", ["水法", "城门", "水局", "明堂", "聚水", "放水", "零神", "正神"]),
    ("riKe", "日课择吉", ["日课", "择日", "进宅", "动土", "择时", "时辰"]),
    ("tongQi", "通气/相见/组合", ["通气", "相见", "伏吟", "反吟", "合十", "双星"]),
]

# 已知原文不足 / 口径冲突，无论命中多少都显式保留为“待确认”，禁止用外部知识补全
PENDING = [
    ("paiPan", "兼向/替卦起星完整算法", "原文仅零星提及“替卦/兼向”，未给出完整的兼向替卦起星与顺逆判定流程；本版排盘先按正向试排并标注，需龙老师确认。"),
    ("paiPan", "顺逆判定口径分歧（二黑等）", "示意图口径（入中星所在卦宫天元龙）、坐向元龙口径、Excel 九星自身阴阳口径三者对个别星（如二黑）顺逆不一致，需确认以哪套为准。"),
    ("liuYue", "流月飞星完整排法", "原文仅 2 处提及流月，未给逐月入中/顺逆的完整算法，本版不自动推算，待确认。"),
    ("sanSha", "三煞完整起法", "原文仅 5 处提及三煞/三杀，多为实例，未给按年支/坐向的完整起煞与化解规则，待确认。"),
    ("riKe", "日课校验完整算法", "原文有日课/进宅/动土实例，但缺系统的择日校验规则（年月日时四柱、冲煞、太岁五黄等），待确认。"),
    ("yuanYun", "九运是否无旺山旺向", "速记卡等资料提及九运“无旺山旺向”的通说，需龙老师确认是否作为定论。"),
]

def main():
    segs = read_segments()
    rules = []
    seen = set()
    for cat, label, kws in CATS:
        hits = []
        for sg in segs:
            t = sg["text"]
            if any(k in t for k in kws):
                key = hashlib.md5(t.encode("utf-8")).hexdigest()
                if key in seen:
                    continue
                seen.add(key)
                hits.append({
                    "topic": label,
                    "rule": t,
                    "source_quote": t,
                    "source_file": sg["file"],
                    "confidence": "原文",
                    "notes": "",
                })
        # 每类最多 28 条，避免噪声淹没
        hits = hits[:28]
        if len(hits) < 3:
            hits.append({
                "topic": label,
                "rule": f"原文中关于「{label}」的可直接引用内容不足（仅命中 {len(hits)} 条），完整算法/断语待龙老师确认，本系统不自行补全。",
                "source_quote": "",
                "source_file": "",
                "confidence": "待确认",
                "notes": "缺失规则，禁止用外部通用说法替代；请用户补充资料后更新。",
            })
        rules.extend(hits)

    # 案例：从实例文件按“案例N”或编号大块切
    cases = []
    p = os.path.join(ROOT, "玄空风水实例判断.txt")
    if os.path.exists(p):
        text = open(p, encoding="utf-8", errors="ignore").read()
        # 以“案例X”为界
        chunks = re.split(r"(?=案例[一二三四五六七八九十0-9]+)", text)
        cid = 0
        for ch in chunks:
            ch = ch.strip()
            if len(ch) < 40:
                continue
            title_m = re.match(r"案例[一二三四五六七八九十0-9]+[^\n]{0,30}", ch)
            title = title_m.group(0).strip() if title_m else f"实例片段{cid+1}"
            body = re.sub(r"\s+", " ", ch)[:1200]
            cid += 1
            cases.append({
                "id": f"case-{cid:02d}",
                "title": title,
                "year": "",
                "zuo": "",
                "xiang": "",
                "yun": "",
                "summary": body[:120],
                "analysis": body,
                "source_quote": body,
                "raw": ch[:4000],
                "notes": "由原文自动切分，未规范命名；坐向/年份/元运等字段需人工核对补全。",
            })
        # 若没有“案例”标题，退化为按编号条目抽取前 12 条
        if len(cases) < 3:
            cases = []
            for m in re.finditer(r"(?m)^\s*(\d+)[、.）)]\s*(.{40,600})", text):
                body = re.sub(r"\s+", " ", m.group(2)).strip()
                if len(body) < 40:
                    continue
                cases.append({
                    "id": f"case-{len(cases)+1:02d}",
                    "title": f"实例条目 {m.group(1)}",
                    "year": "", "zuo": "", "xiang": "", "yun": "",
                    "summary": body[:120], "analysis": body,
                    "source_quote": body, "raw": body,
                    "notes": "由原文编号条目自动切分，未规范命名；坐向/年份/元运需人工核对。",
                })
                if len(cases) >= 12:
                    break

    with open(os.path.join(OUT, "rules.json"), "w", encoding="utf-8") as f:
        json.dump(rules, f, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT, "cases.json"), "w", encoding="utf-8") as f:
        json.dump(cases, f, ensure_ascii=False, indent=2)

    from collections import Counter
    c = Counter(r["topic"] for r in rules)
    print("rules:", len(rules), dict(c))
    print("cases:", len(cases))

if __name__ == "__main__":
    main()
