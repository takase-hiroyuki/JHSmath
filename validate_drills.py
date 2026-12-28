import json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent
drills_dir = root / "drills"
errors = []

for path in sorted(drills_dir.glob("svg-*.json")):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        errors.append(f"{path.name}: JSON構文エラー ({e})")
        continue

    lessons = data.get("lessons", [])
    if len(lessons) != data.get("total_hours"):
        errors.append(f"{path.name}: total_hours({data.get('total_hours')})とlessons数({len(lessons)})が不一致")

    for l in lessons:
        h = l.get("hour")
        if not l.get("pages"):
            errors.append(f"{path.name} 第{h}時: pages（教科書ページ）が未設定")
        if not l.get("topic"):
            errors.append(f"{path.name} 第{h}時: topicが未設定")
        scenes = l.get("scenes", {})
        if "scene-point" not in scenes:
            errors.append(f"{path.name} 第{h}時: 必須の scene-point が欠落")

        for sc_name, sc_body in scenes.items():
            for field, html in sc_body.items():
                if not isinstance(html, str):
                    continue
                if ">めあて<" in html:
                    errors.append(f"{path.name} 第{h}時 ({sc_name}): ラベルが【めあて】ではなく「めあて」になっています")
                # $$...$$ を一時除去してからインライン $...$ の中身だけを検査
                stripped = re.sub(r"\$\$[\s\S]*?\$\$", "", html)
                for m in re.findall(r"\$([^$\n]+?)\$", stripped):
                    if "<" in m or ">" in m:
                        errors.append(f"{path.name} 第{h}時 ({sc_name}): 数式内にHTMLタグが混入 (${m}$)")

if errors:
    print("❌ 検証エラーが見つかりました:")
    for err in errors:
        print(" -", err)
    sys.exit(1)
else:
    files = list(drills_dir.glob("svg-*.json"))
    print(f"✅ 全 {len(files)} ファイルの仕様チェックをパスしました（エラー 0 件）")
