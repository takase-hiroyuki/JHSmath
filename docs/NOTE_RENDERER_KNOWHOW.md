# 共通レンダラー（note_renderer.js / note_renderer.css）仕様・運用ノウハウ

教材ワークシートやビューアで共通利用するレンダラーのファイル構成、公開 API、CSS クラス、利用時の注意点をまとめたドキュメント。

## ファイル構成

* `/home/hiro/JHSmath/note_renderer.js`（18,287 bytes）: IIFE 形式で実装され、グローバルに `window.NoteRenderer` を公開する。
* `/home/hiro/JHSmath/note_renderer.css`（644 bytes）: 表・アンカーチップ・SVG ラッパー用の共通スタイル。

## CSS クラス仕様（`note_renderer.css`）

* `.ws-table` / `.tex-table`
  * `border-collapse: collapse`、上下マージン `8px`、`font-size: 0.95em`。
  * `th` / `td`: `1px solid #333` の枠線、`padding: 6px 10px`、`text-align: center`。
  * `th`: 背景色 `#f4f6f8`、`font-weight: normal`。
* `.anchor-chip`
  * `display: inline-block`、`padding: 2px 6px`、`border-radius: 4px`。
  * 背景 `#dbeafe`、文字色 `#1d4ed8`、`font-size: 16px`。
* `.svg-wrap` / `.svg-wrap img`
  * 中央揃え・上下マージン `8px`。画像は `max-width: 100%`、`height: auto`、`cursor: pointer`。
* `.svg-cap`
  * 図のキャプション用。`font-size: 0.85em`、文字色 `#555`、`margin-top: 2px`。

## 公開 API（`window.NoteRenderer`）

`note_renderer.js` の 406 行目以降で以下の 11 関数が公開されている。

    window.NoteRenderer = {
      escapeHtml,
      escapeXml,
      formatInlineTex,
      formatAnchors,
      formatSvgs,
      texTabularToHtml,
      compileMathExpr,
      renderGraphBlock,
      expandGraph,
      renderSimpleMarkdown,
      renderMath
    };

### 各関数の概要

* `escapeHtml(s)` / `escapeXml(str)`: HTML・XML 向けのエスケープ処理。
* `formatInlineTex(s)`: インライン TeX 記法の整形。
* `formatAnchors(html, anchors)`: アンカー参照を `.anchor-chip` へ変換。第 2 引数省略時は `window.ANCHORS` を参照する。
* `formatSvgs(html, basePath = "svg/")`: SVG 参照を `.svg-wrap` 付きの `<img>` と `.svg-cap` に変換。クリック時に `window.openZoom` が定義されていれば拡大表示を呼び出す。
* `texTabularToHtml(tex, opts = {})`: LaTeX の表（tabular）を `.tex-table` 付きの HTML テーブルに変換。
* `compileMathExpr(expr)`: グラフ描画用の数式コンパイル。
* `renderGraphBlock(lines)` / `expandGraph(html)`: グラフブロックの展開・描画。
* `renderSimpleMarkdown(md)`: 簡易 Markdown（見出し `# ` / `## `、段落、Markdown テーブル等）を HTML に変換。
* `renderMath(target)`: 指定要素に対する数式レンダリング。

## 基本的な読み込み方

HTML の `<head>` 内で `note_renderer.css` を読み込み、`note_renderer.js` を読み込んだ後に `window.NoteRenderer` の各関数を呼び出す。

    <link rel="stylesheet" href="note_renderer.css">
    <script src="note_renderer.js"></script>

## 利用時の注意点・知見

1. **外部グローバル変数・関数への依存**
   * `formatAnchors` は引数未指定時に `window.ANCHORS` を参照する。
   * `formatSvgs` の画像クリック時は `window.openZoom(this.src)` が存在する場合のみ拡大表示される。
2. **Markdown テーブルの記法制約（`renderSimpleMarkdown`）**
   * ヘッダ行と区切り行（`|---|---|`）の間に `<div class="ws-fig"> ... </div>` などの図ブロックが挟まると表として認識されず、生テキストのまま描画される（`svg-1-36-Q06.md` で発生し、図を表の上へ移動して解消）。
   * 表のブロックと図のブロックは必ず分離して記述すること。
