#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
将子代理提取的 JSON 规则/案例转换为前端 JS 全局变量。
输入（默认）：风水资料/extracted/rules/
  combos.json  -> js/data/combos.js  window.FS_COMBOS
  rules.json   -> js/data/rules.js   window.FS_RULES
  cases.json   -> js/data/cases.js   window.FS_CASES
用法：python3 tools/build_data.py [rules_dir] [out_dir]
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_RULES = os.path.normpath(os.path.join(ROOT, "..", "风水资料", "extracted", "rules"))
OUT = os.path.join(ROOT, "js", "data")

def load(path):
    if not os.path.exists(path):
        return None
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def emit(var, obj, outpath):
    body = json.dumps(obj, ensure_ascii=False, indent=1)
    with open(outpath, "w", encoding="utf-8") as f:
        f.write(f"/* 自动生成，请勿手改；来源：{os.path.basename(outpath)} */\n")
        f.write(f"window.{var} = {body};\n")
    print(f"[OK] {outpath}  ({len(body)} bytes)")

def main():
    rules_dir = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_RULES
    out_dir = sys.argv[2] if len(sys.argv) > 2 else OUT
    os.makedirs(out_dir, exist_ok=True)

    combos = load(os.path.join(rules_dir, "combos.json"))
    if combos is None:
        combos = []
        print("[WARN] combos.json 不存在，使用空数组")
    emit("FS_COMBOS", combos, os.path.join(out_dir, "combos.js"))

    rules = load(os.path.join(rules_dir, "rules.json"))
    if rules is None:
        rules = {}
        print("[WARN] rules.json 不存在，使用空对象")
    # 兼容：若 rules.json 是数组，按 category 归组
    if isinstance(rules, list):
        grouped = {}
        for item in rules:
            cat = item.get("category") or item.get("type") or "other"
            grouped.setdefault(cat, []).append(item)
        rules = grouped
    emit("FS_RULES", rules, os.path.join(out_dir, "rules.js"))

    cases = load(os.path.join(rules_dir, "cases.json"))
    if cases is None:
        cases = []
        print("[WARN] cases.json 不存在，使用空数组")
    emit("FS_CASES", cases, os.path.join(out_dir, "cases.js"))

    # 统计
    n_combo = len(combos) if isinstance(combos, list) else 0
    n_case = len(cases) if isinstance(cases, list) else 0
    n_rule = sum(len(v) for v in rules.values()) if isinstance(rules, dict) else 0
    print(f"[DONE] 双星 {n_combo} 条，规则 {n_rule} 条，案例 {n_case} 条")

if __name__ == "__main__":
    main()
