# JHSmath 技術仕様書（統合版）

本ドキュメントは、中学校数学デジタル教材プラットフォーム（`JHSmath`）におけるデータ構造・執筆ルール・検証方法を1か所にまとめた仕様書です。

---

## 1. ディレクトリ構成と役割

- `index.html`：全85単元の検索・学年別フィルタ・学習場面別起動を行うトップページ
- `drill.html`：単元・時限ごとの操作ステージ・ポイント・問題・解答・演習を表示する学習画面
- `rubrics.html`：全85単元の学習目標（ルーブリック）の一覧・拡大・印刷ページ
- `svg-gallery.html` / `svg-banner-composer.html`：SVGアイコン閲覧・バナー合成ツール
- `drills/svg-X-XX.json`：単元・時限ごとの授業データ（`scene-point` の板書サンプルや `scene-app` 等）
- `worksheets/{id}/{id}-Q{hour:02d}.md`：問題（A4縦・中央縦線・左右2分割 Markdown）
- `answers/{id}/{id}-A{hour:02d}.md`：解答・解説（Markdown、複数ページ可）
- `svg-scene-banners.json`：学習場面（シーン）の定義とバナー設定
- `validate_drills.py`：`drills/svg-*.json` の自動検証スクリプト
- `docs/SPEC.md`：本仕様書
- `docs/spec/web_katex_graph_spec.json`：Markdown / KaTeX / `graph` ブロック / SVG の機械可読仕様および `common.js` 実装リファレンス

---

## 2. 問題・解答ファイル（`worksheets/`・`answers/`）

- 形式：Markdown（`.md`）
- 総配当時数：348時間（現行シラバス基準）

### 問題ファイル
- 配置：`worksheets/{id}/{id}-Q{hour:02d}.md`（例：`worksheets/svg-1-01/svg-1-01-Q01.md`）
- レイアウト：A4縦・中央縦線・左右2分割（タイトルはページタイトルと同一）
- 列マークアップ：
  - 左列：`<div class="ws-left">...</div>`
  - 右列：`<div class="ws-right">...</div>`
- ヒントを記述する場合は `<!-- hint -->` の後に `<p>...</p>` 等で記述

### 解答ファイル
- 配置：`answers/{id}/{id}-A{hour:02d}.md`（例：`answers/svg-1-01/svg-1-01-A01.md`）
- レイアウト：複数ページ可

---

## 3. Markdown / KaTeX / 図・グラフ記法（`common.js` 準拠）

### Markdown 記法
- `# タイトル` → `<h2 class="section-title">`
- `## 小見出し` → `<h3 class="section-title">`
- 空行が段落区切り、通常の改行は `<br>` に変換
- `<div` で始まる行と `</div>` のみの行は `<p>` で囲まれずそのまま出力
- **非対応**：`- ` による箇条書きリストは変換されないため、問題番号は `(1)` のように記述

### 数式（KaTeX）
- インライン数式：`$ ... $`（分数は小さくならないよう `\dfrac` を推奨）
- ディスプレイ数式：`$$` を単独の行で開始・終了
- `$ ... $` の内側に HTML タグ（`<span ...>` 等）を入れない
- JSON 文字列内に記述する場合はバックスラッシュを `\\` と2重にエスケープする

### 2D 関数グラフ（`graph` ブロック）
`graph` コードフェンスを記述すると、400分割の滑らかなインライン SVG（`<path>`）を自動生成する。

```graph
fn: -x^3 + 3*x^2 - 4
x: -1.5, 3.0
y: -5, 2
size: 280, 170
grid: true
dots: (-1, 0), (0, -4), (2, 0)
guides: (0, -4)
labels: (0, -4, P(0, -4), 6, -18, left)
labelSize: 12
```

- 正方形グリッドの計算式：`width = unit * (xMax - xMin) + 56`, `height = unit * (yMax - yMin) + 56`（`pad = 28`）
- `fn`（別名 `f`, `y1`, `y2`）：複数行指定で最大3色（`#1f4e79`, `#c00000`, `#2e7d32`）の重ね描きが可能。座標のみの場合は省略可
- `dots`（別名 `dot`）：`(x, y)` を赤い点（`r=3.2`）で描画
- `guides`（別名 `guide`）：指定座標から x軸（`#d32f2f`）・y軸（`#1976d2`）へ破線の垂線を描画
- `labels`（別名 `label`）：`(x, y, text[, dx, dy[, align]]); ...`（セミコロン区切り、`foreignObject` 経由で KaTeX 対応）
- `labelSize`（別名 `labelsize`）：ラベルのフォントサイズ（px、既定 `12`）

### インライン `<svg>`（幾何図形・統計グラフ等）
- 開始タグ `<svg` を行頭に置く（1行完結・複数行のいずれも `</svg>` までそのまま出力される）
- 印刷・PDF化時の崩れ防止のため `viewBox`, `width`, `height` を明記し、`style="max-width: 100%; height: auto;"` を付与する
- はみ出し防止が必要な場合は `style="overflow:visible;"` を併用する

```html
<div style="text-align: center; margin: 6px 0;">
<svg viewBox="0 0 240 160" width="240" height="160" xmlns="[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)" style="max-width: 100%; height: auto;">
  <!-- line / path / circle / polygon / text 等 -->
</svg>
</div>
```

---

## 4. 授業用単元JSON（`drills/svg-X-XX.json`）

- 配置：`drills/svg-X-XX.json`（マスターデータ `svg-icons-grade*.json` の `id` と一致）
- 学習場面（`scenes`）の現行キーは `svg-scene-banners.json` に準拠する：
  - `scene-app`（アプリ）
  - `scene-problem`（問題）
  - `scene-point`（ポイント：正方形 1:1・描画後100文字以内・3色まで・ラベルは `【めあて】`）
  - `scene-answer`（答え）
  - `scene-drill`（ドリル）
  - 温存用：`scene-search` / `scene-teacher`
  - ※旧仕様名：`scene-explore` / `scene-manipulate` / `scene-note` / `scene-practice` / `scene-explain`
- 生徒向けルーブリック（`rubric`）：`svg-icons-grade1.json` 〜 `svg-icons-grade3.json` に4段階・各1文30字以内で定義
- バナー仕様：`760 × 180`（右側イラスト領域 `x = 624` 以降、中央テキスト領域 `456px`）

---

## 5. 検証スクリプト（`validate_drills.py`）の使い方

リポジトリ直下で以下を実行します。

```bash
python3 validate_drills.py
```

### チェック内容
1. `drills/svg-*.json` の JSON 構文エラー
2. `total_hours` と `lessons` 配列の件数一致
3. 各時限の `pages` / `topic` が空でないこと
4. 必須シーンの有無（※現時点の `validate_drills.py` は旧キー名 `scene-note` を参照しているため、現行の `scene-point` に合わせる修正が別途必要）
5. `>めあて<` のような括弧なしラベルが混入していないこと（`【めあて】` に統一）
6. インライン数式 `$ ... $` 内に HTML タグ（`<` や `>`）が混入していないこと

### 終了コードと出力
- エラー 0 件：`✅ 全 N ファイルの仕様チェックをパスしました（エラー 0 件）` を出力し、終了コード `0` で終了
- エラーあり：`❌ 検証エラーが見つかりました:` に続けて該当ファイル・時限・内容を一覧出力し、終了コード `1` で終了

---

## 6. 教科書ブロック・時限マッピングの現状（外部作業ディレクトリ）

「どの時限で、教科書のどのページのどの問題を取り扱うか」の紐づけデータは、現時点では本リポジトリ（`~/JHSmath`）外で管理している。

- `/home/hiro/JHSmath_source/extracted_344_hours_balanced.json`：全344時間（中1：129、中2：96、中3：119）の平準化済みシラバス（`unit_id` / `lesson_id` 付与済み、元の `pages` は `pages_orig` として保持）
- `/home/hiro/JHSmath_source2/blocks.json`：教科書TeXソースから抽出した全5,235ブロック
- `/home/hiro/JHSmath_source2/lesson_block_map.json`：時限とブロックの紐づけデータ
  - 割り当て済み（一意）：3,286ブロック / 未割り当て：1,949ブロック（本編範囲内：0、本編範囲外：1,949） / 複数時限にまたがる重複：0ブロック
- `/home/hiro/JHSmath_source2/lesson_balance_report.html`：平準化レポートHTML

### 検証状況（2026-12-29更新）
- 章境界をまたがない動的計画法（DP）による分散最小化でページ割り当てを平準化済み
- 各学年のページ欠落・重複はいずれも0件
