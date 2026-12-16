# -*- coding: utf-8 -*-
"""F8 自检：解析 data.js（const 数组 + 全部 push 块，经 node 求值），输出收敛报告。
用法：python check.py"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data.js")
HTML = os.path.join(ROOT, "index.html")

dump = subprocess.run(
    ["node", "-e",
     "const fs=require('fs');const d=fs.readFileSync(process.argv[1],'utf8');"
     "const {ENTITIES,RELATIONS,DYNASTIES}=new Function(d+';return {ENTITIES,RELATIONS,DYNASTIES};')();"
     "console.log(JSON.stringify({ENTITIES,RELATIONS,DYNASTIES}));", DATA],
    capture_output=True, text=True, encoding="utf-8")
if dump.returncode != 0:
    print("data.js 解析失败:", dump.stderr)
    sys.exit(1)
D = json.loads(dump.stdout)
E, R, DY = D["ENTITIES"], D["RELATIONS"], D["DYNASTIES"]

ids = [e["id"] for e in E]
idset = set(ids)
dup = len(ids) - len(idset)
dangling = [r for r in R if r["s"] not in idset or r["t"] not in idset]
oob = [e["id"] for e in E if "lat" in e and "lng" in e and not (15 <= e["lat"] <= 55 and 70 <= e["lng"] <= 140)]
src = sum(1 for e in E if e.get("source"))
pew = [e for e in E if e["type"] in ("person", "event", "work")]
pew_src = sum(1 for e in pew if e.get("source"))

raw = open(DATA, encoding="utf-8").read()
banned = ["仕吴活动于江南", "邻近会稽", "活动于汴京", "融合促统一"]
banned_hit = {b: raw.count(b) for b in banned}
capital_beijing = [r for r in R if r.get("kind") == "capital" and r["r"] == "定都北京"]

han = next(d for d in DY if d["name"] == "汉")
chuhan = next(e for e in E if e["name"] == "楚汉之争")
belong = [d["name"] for d in DY if d["start"] <= chuhan["year"] <= d["end"]]

html = open(HTML, encoding="utf-8").read()
og = re.search(r'og:description" content="([^"]+)"', html).group(1)
og_ok = (str(len(E)) in og) and (str(len(R)) in og)

print(f"实体数 {len(E)} / 关系数 {len(R)}")
print(f"悬空关系 {len(dangling)} / 重复 id {dup} / 坐标越界 {len(oob)}")
print(f"出典覆盖 {src}/{len(E)}（人物+事件+典籍 {pew_src}/{len(pew)} 全有）" if pew_src == len(pew)
      else f"出典覆盖 {src}/{len(E)}（人物+事件+典籍 {pew_src}/{len(pew)}，未全覆盖！）")
print("禁用串检查：" + " / ".join(f"{b}={banned_hit[b]}" for b in banned) + f" / 定都北京(capital)={len(capital_beijing)} → 均应为 0")
print(f"朝代连续性：汉 start={han['start']}，楚汉之争({chuhan['year']}) 归属={'、'.join(belong)}")
print(f"index.html 中的计数与数据{'一致' if og_ok else '不一致'}（og: {og}）")

ok = (len(E) == 199 and len(R) == 259 and not dangling and dup == 0 and not oob
      and pew_src == len(pew) and all(v == 0 for v in banned_hit.values())
      and not capital_beijing and han["start"] == -206 and belong == ["汉"] and og_ok)
print("\n结论:", "PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)