# drill.html 印刷レイアウトによる【問題】PDF一括出力・結合ノウハウ

`drill.html` の「印刷ボタン」（`common.js` の `window.print()`）と同じ印刷レイアウトを使い、指定した複数の単元・時間の「問題」（`scene-problem`）画面をヘッドレスブラウザで個別 PDF 化し、1 つの PDF に結合する手順。

## 前提ツール（Fedora 環境で確認済み）

* `/usr/bin/chromium-browser`
* `/usr/bin/pdfunite`
* `python3`（標準ライブラリ `http.server` / `subprocess` を使用）

## URL パラメータ仕様（`common.js`）

`drill.html` は以下のクエリパラメータで表示対象を指定する。

* `id`: 単元 ID（例: `svg-1-16`）
* `scene`: 画面 ID（問題は `scene-problem`）
* `hour`: 時間番号（例: `1`）

    http://localhost:8000/drill.html?id=svg-1-16&scene=scene-problem&hour=1

なお、`common.js` 上で印刷可能な画面は以下の 3 つ。

    const printableIds = ['scene-point', 'scene-problem', 'scene-answer'];

## 一括 PDF 生成・結合スクリプト

ローカルサーバー（`python3 -m http.server 8000`）の起動・停止もスクリプト内で自動で行うため、`net::ERR_CONNECTION_REFUSED` を防げる。

    python3 - <<'EOF'
    import os, subprocess, time

    targets = [
        ("svg-1-16", 1), ("svg-1-17", 1), ("svg-1-18", 1), ("svg-1-18", 6),
        ("svg-1-19", 1), ("svg-1-36", 1), ("svg-1-36", 5), ("svg-1-36", 6),
        ("svg-2-06", 7), ("svg-3-08", 2), ("svg-3-08", 4), ("svg-3-09", 7),
    ]

    tmp_dir = "/tmp/jhsmath_table_pdfs"
    merged = "/home/hiro/JHSmath/12_table_problems.pdf"

    server = subprocess.Popen(
        ["python3", "-m", "http.server", "8000"],
        cwd="/home/hiro/JHSmath",
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        time.sleep(1.5)
        os.makedirs(tmp_dir, exist_ok=True)
        pdfs = []
        for uid, hr in targets:
            url = f"http://localhost:8000/drill.html?id={uid}&scene=scene-problem&hour={hr}"
            out_pdf = f"{tmp_dir}/{uid}-{hr:02d}.pdf"
            print(f"Rendering {url} -> {out_pdf}")
            subprocess.run([
                "chromium-browser", "--headless", "--disable-gpu", "--no-sandbox",
                "--virtual-time-budget=5000", "--no-pdf-header-footer",
                f"--print-to-pdf={out_pdf}", url,
            ], check=True)
            pdfs.append(out_pdf)
        subprocess.run(["pdfunite", *pdfs, merged], check=True)
        print(f"Done: {merged}")
    finally:
        server.terminate()
        server.wait()
    EOF

## 確認と後処理

* PDF の目視確認: `xdg-open /home/hiro/JHSmath/12_table_problems.pdf`
* 一時ファイルの削除: `rm -rf /tmp/jhsmath_table_pdfs`

## つまずきやすい点・知見

1. **ローカルサーバー未起動エラー (`net::ERR_CONNECTION_REFUSED`)**
   * 事前に `localhost:8000` を立ち上げていないと Chromium が失敗する。上記スクリプトのように `subprocess.Popen` と `try ... finally` で起動・終了を包むのが確実。
2. **Markdown テーブル崩れ（ヘッダ行と区切り行の間の図）**
   * `svg-1-36-Q06.md` で、`| 記録（秒） | 度数（人） | 相対度数 |` と `|---|---|---|` の間に `<div class="ws-fig"> ... </div>` が挟まっていたため、表が描画されず生テキストとして出力された。
   * 図ブロックを表の上へ移動して解消した（commit `d20ab51`）。TeX 原本（`JHSmath_source2/1nen_u_p231-240.tex`）側の `1nen_p237_02.svg` 周辺には表がないため、TeX の修正は不要だった。
