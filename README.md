# 中学校数学 インタラクティブ教材プラットフォーム（JHSmath）

中学校数学の図形・関数を「見て、触って、動かして」学ぶための静的Web教材プロジェクトです。GitHub Pages 上でサーバーレスに動作します。

## 1. ドキュメント・仕様書

- **`docs/SPEC.md`:** 統合仕様書（ディレクトリ構成、`worksheets/`・`answers/`、Markdown / KaTeX / `graph` ブロック / SVG、現行シーンID、`validate_drills.py` の使い方）
- **`docs/spec/web_katex_graph_spec.json`:** Markdown / KaTeX / `graph` ブロック / SVG の機械可読仕様および `common.js` 実装リファレンス

## 2. システム構成・技術スタック

- **ホスティング:** GitHub Pages（静的 HTML / CSS / JavaScript）
- **数式レンダリング:** KaTeX
- **平面図形・関数グラフ（2D）:** JSXGraph / インライン SVG（`graph` ブロック自動生成を含む）
- **立体図形（3D）:** Three.js
- **検索エンジン:** Fuse.js（クライアントサイドあいまい検索）

## 3. 主なディレクトリ・画面構成

- **`index.html`:** 全85単元の検索・学年別フィルタ・学習場面別起動を行うトップページ
- **`drill.html`:** 単元・時限ごとの操作ステージ・ポイント・問題・解答・演習を表示する学習画面
- **`rubrics.html`:** 全85単元の学習目標（ルーブリック）の一覧・拡大・印刷ページ
- **`svg-gallery.html` / `svg-banner-composer.html`:** SVGアイコン閲覧・バナー合成ツール
- **`drills/svg-X-XX.json`:** 単元・時限ごとの授業データ
- **`worksheets/{id}/{id}-Q{hour:02d}.md`:** 問題ファイル（A4縦・左右2分割 Markdown）
- **`answers/{id}/{id}-A{hour:02d}.md`:** 解答・解説ファイル（Markdown）
- **`svg-scene-banners.json`:** 学習場面（シーン）の定義とバナー設定
- **`validate_drills.py`:** `drills/svg-*.json` の自動検証スクリプト（`python3 validate_drills.py`）

## 4. 生徒向けルーブリックの編集方針

1. **共通の4段階ステップ:** 全85単元のマスターJSON（`svg-icons-grade1.json` 〜 `svg-icons-grade3.json`）に、「ステップ1：ノートに写す」→「ステップ2：まねして解く」→「ステップ3：1人で解く」→「ステップ4：説明する」の4段階で定義
2. **平易で短い表現（1文30字以内）:** 抽象的な評価用語を避け、生徒が一目で行動をイメージできる短い一文で記述
3. **ステートレス設計:** ブラウザ（`localStorage` や Cookie 等）への個人データや学習履歴の保存は行わない
