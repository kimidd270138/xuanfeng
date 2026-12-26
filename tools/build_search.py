#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
将 原文/ 下的 md/txt 构建为浏览器端全文检索数据 js/data/search.js。
- 保留原文（仅压缩连续空白），用于命中片段高亮。
- 同时生成中文二元词频倒排，便于多词打分（客户端也可直接子串匹配）。
用法：python3 tools/build_search.py
"""
import os, re, json, glob, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "原文")
OUT = os.path.join(ROOT, "js", "data", "search.js")

# 文档标题与来源说明
META = {
    "双星断事.md": ("双星断事（龙老师资料）", "extracted/双星断事.md"),
    "玄空风水实例判断.txt": ("玄空风水实例判断（龙老师资料）", "extracted/玄空风水实例判断.txt"),
    "风水课6月7月.txt": ("风水课 6 月 7 月（龙老师资料）", "extracted/风水课6月7月.txt"),
    "坐向速记卡.txt": ("坐向速记卡（新增资料）", "新增资料/坐向速记卡.pdf"),
    "24山坐向详解.txt": ("24山坐向详解（新增资料）", "新增资料/24山坐向详解.pdf"),
}

def clean(t):
    # 统一换行、压缩空白；保留中文标点
    t = t.replace("\r\n", "\n").replace("\r", "\n")
    t = re.sub(r"[ \t\u3000]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()

def bigrams(s):
    # 仅对中日韩字符做二元；英文/数字按词
    out = []
    for m in re.finditer(r"[\u4e00-\u9fff]{2,}|[A-Za-z0-9]+", s):
        w = m.group(0)
        if re.fullmatch(r"[A-Za-z0-9]+", w):
            out.append(w.lower())
        else:
            for i in range(len(w) - 1):
                out.append(w[i:i+2])
    return out

def main():
    docs = []
    inv = {}  # bigram -> {docId: count}
    for path in sorted(glob.glob(os.path.join(SRC, "*.md")) + glob.glob(os.path.join(SRC, "*.txt"))):
        fn = os.path.basename(path)
        raw = open(path, encoding="utf-8", errors="ignore").read()
        text = clean(raw)
        did = "d" + str(len(docs))
        title, src = META.get(fn, (fn, fn))
        docs.append({"id": did, "title": title, "file": fn, "source": src, "text": text})
        for bg in bigrams(text):
            inv.setdefault(bg, {})
            inv[bg][did] = inv[bg].get(did, 0) + 1

    total = sum(len(d["text"]) for d in docs)
    payload = {"docs": docs, "index": {"bigram": inv, "totalChars": total}}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* 自动生成，请勿手改。来源：原文/ 下 md/txt。 */\n")
        f.write("window.FS_SEARCH = ")
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print(f"docs={len(docs)} chars={total} bigrams={len(inv)} -> {OUT}")

if __name__ == "__main__":
    main()
