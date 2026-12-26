# -*- coding: utf-8 -*-
"""把子代理 B 生成的 rules.md 回解析为 rules.json（按 category 归组的 dict）。
仅做结构化还原，不改动任何原文/备注文字。
"""
import re, json, os

SRC = "/home/user/Doubao/chats/38461982917829890/风水资料/extracted/rules/rules.md"
OUT = "/home/user/Doubao/chats/38461982917829890/风水资料/extracted/rules/rules.json"

CONF = {
    "原文明确": "原文明确",
    "原文零散": "原文零散",
    "缺失待确认": "待确认",
}

def main():
    text = open(SRC, encoding="utf-8").read()
    # 按二级标题切分类
    sec_re = re.compile(r"^##\s+(.+?)（([a-zA-Z]+)）[—-]\s*\d+\s*条\s*$", re.M)
    matches = list(sec_re.finditer(text))
    grouped = {}
    total = 0
    for i, m in enumerate(matches):
        label, cat = m.group(1).strip(), m.group(2).strip()
        body = text[m.end(): matches[i+1].start() if i+1 < len(matches) else len(text)]
        items = []
        # 每条以 ### cat-N [置信] 开头
        for hm in re.finditer(r"^###\s+([\w\-]+)\s*\[([^\]]+)\]\s*$", body, re.M):
            start = hm.end()
            nxt = body.find("\n### ", start)
            block = body[start: nxt if nxt != -1 else len(body)]
            def field(name):
                mm = re.search(rf"-\s*\*\*{name}\*\*[：:]\s*(.*?)(?=\n-\s*\*\*|\Z)", block, re.S)
                return re.sub(r"\s+", " ", mm.group(1)).strip() if mm else ""
            rule = field("规则")
            quote = field("原文摘录")
            src = field("来源")
            note = field("备注")
            conf_raw = hm.group(2).strip()
            conf = CONF.get(conf_raw, conf_raw)
            items.append({
                "id": hm.group(1),
                "category": cat,
                "topic": label,
                "rule": rule,
                "source_quote": quote,
                "source_file": src,
                "confidence": conf,
                "notes": note,
            })
        grouped[cat] = items
        total += len(items)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(grouped, f, ensure_ascii=False, indent=2)
    print("categories:", {k: len(v) for k, v in grouped.items()})
    print("total:", total)

if __name__ == "__main__":
    main()
