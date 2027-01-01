# 問題シート PDF 一括生成手順（344時間分）

`drill.html` の問題シート（`scene=scene-problem`）を、ブラウザの手動印刷ではなく Chromium のヘッドレス実行で一括 PDF 化する手順と確認結果の記録です。

## 1. 前提・確認済みの仕様

- 対象ファイル：`/home/hiro/JHSmath/worksheets/<unit_id>/<unit_id>-Q<NN>.md`（計 344 件）
- 印刷ボタンの定義：`/home/hiro/JHSmath/common.js`（66〜86 行目 `renderSceneButtons`、`btnClass === 'scene-chip'` のとき末尾に追加）
  - 印刷対象：`printableIds = ['scene-point', 'scene-problem', 'scene-answer']`
  - 実行処理：`window.print()`
- `drill.html` の URL パラメータ（`common.js` 249〜252 行目）：
  - `id`：単元ID（例：`svg-3-19`）
  - `scene`：場面ID（問題シートは `scene-problem`）
  - `hour`：時限番号（1始まりの整数。`Q01` → `1`）
- 使用ブラウザ：`/usr/bin/chromium-browser`
- 出力先：`/home/hiro/JHSmath/pdfs/<unit_id>-<NN>.pdf`

## 2. つまずいた点と対策

- `--virtual-time-budget=5000` を付けずに `chromium-browser --headless --print-to-pdf` を実行すると、`svg-3-19-Q01.md` の非同期読み込みや KaTeX の描画完了前に PDF 出力が終了し、見出し（「■ テーマ・課題」）のみになる（11KB）。
- `--virtual-time-budget=5000` を追加することで、手動印刷の PDF（`3-19-01.pdf`）と同等の内容が 1 ページで出力された（91KB）。
- 実行時に以下のエラーがときどき表示されるが、直後に PDF の書き込み（`... bytes written to file ...`）は完了している。
  `ERROR:dbus/object_proxy.cc:572] Failed to call method: org.freedesktop.systemd1.Manager.AttachProcessesToUnit: ... No such process`

## 3. 実行手順

### 3-1. ローカル HTTP サーバーを起動する

```bash
cd /home/hiro/JHSmath
python3 -m http.server 8765 --bind 127.0.0.1 >/tmp/jhs_http.log 2>&1 &
```

### 3-2. 一括生成スクリプトを作成・実行する

```bash
cat <<'SCRIPT' > /tmp/export_pdfs.py
import re
import subprocess
from pathlib import Path

WORKSHEETS_DIR = Path("/home/hiro/JHSmath/worksheets")
OUT_DIR = Path("/home/hiro/JHSmath/pdfs")
BASE_URL = "[http://127.0.0.1:8765/drill.html](http://127.0.0.1:8765/drill.html)"

OUT_DIR.mkdir(parents=True, exist_ok=True)
files = sorted(WORKSHEETS_DIR.glob("*/*-Q*.md"))
print(f"対象ファイル数: {len(files)}")

pattern = re.compile(r"^(svg-\d+-\d+)-Q(\d+)\.md$")

for idx, md in enumerate(files, 1):
    m = pattern.match(md.name)
    if not m:
        print(f"[SKIP] パターン不一致: {md}")
        continue
    unit_id, hour_str = m.group(1), m.group(2)
    hour = int(hour_str)
    out_pdf = OUT_DIR / f"{unit_id}-{hour_str}.pdf"
    if out_pdf.exists() and out_pdf.stat().st_size > 20000:
        print(f"[{idx}/{len(files)}] スキップ（既存）: {out_pdf.name}")
        continue

    url = f"{BASE_URL}?id={unit_id}&scene=scene-problem&hour={hour}"
    print(f"[{idx}/{len(files)}] 生成中: {out_pdf.name} <- {url}", flush=True)
    subprocess.run(
        [
            "chromium-browser",
            "--headless",
            "--disable-gpu",
            "--no-pdf-header-footer",
            "--virtual-time-budget=5000",
            f"--print-to-pdf={out_pdf}",
            url,
        ],
        check=False,
    )
SCRIPT
python3 /tmp/export_pdfs.py
```

### 3-3. 生成件数と最小サイズの確認

```bash
ls /home/hiro/JHSmath/pdfs/*.pdf | wc -l
ls -lhS /home/hiro/JHSmath/pdfs/*.pdf | tail -n 5
```

- 2027-01-01 実行結果：344 件生成完了、最小ファイルは `svg-3-05-02.pdf`（72KB）。

### 3-4. 後片付け

```bash
pkill -f "http.server 8765"
rm -f /tmp/export_pdfs.py /tmp/test_svg-3-19-01.pdf /tmp/test_3-19-01_v2.pdf /tmp/jhs_http.log
```
