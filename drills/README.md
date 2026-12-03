# 授業用単元JSON（`drills/*.json`）作成ガイド

本ドキュメントは、中学校数学デジタル教材プラットフォーム（`JHSmath`）における各単元の授業データ（`drills/svg-X-XX.json`）のデータ構造および執筆時の留意点をまとめた仕様書です。

---

## 1. ファイル名と配置ルール

* **配置場所:** リポジトリ直下の `drills/` ディレクトリ
* **ファイル名:** マスターデータ（`svg-icons-grade1.json` 〜 `svg-icons-grade3.json`）の各単元 `id` と完全に一致させてください。
  * 例：中3「円周角の定理」（`id: "svg-3-19"`） $\rightarrow$ `drills/svg-3-19.json`
  * 例：中1「素因数分解」（`id: "svg-1-01"`） $\rightarrow$ `drills/svg-1-01.json`

---

## 2. JSON の基本構造（スキーマ）

```json
{
  "unit_id": "svg-3-19",
  "title": "円周角の定理",
  "subtitle": "同じ弧に対する円周角と中心角の関係を観察し、証明と求角に活用する",
  "total_hours": 5,
  "stage_type": "jxg",
  "lessons": [
    {
      "hour": 1,
      "topic": "カメラの位置を調べよう（円周角の発見）",
      "scenes": {
        "scene-explore": {
          "problem_html": "<p>課題文をHTMLで記述します。</p>",
          "hint_html": "<p>ヒントをHTMLで記述します。</p>",
          "answer_html": "<p>まとめ・解答例をHTMLで記述します。</p>"
        },
        "scene-manipulate": {
          "problem_html": "<p>...</p>",
          "hint_html": "<p>...</p>",
          "answer_html": "<p>...</p>"
        },
        "scene-explain": {
          "problem_html": "<p>...</p>",
          "hint_html": "<p>...</p>",
          "answer_html": "<p>...</p>"
        }
      }
    }
  ]
}
```

### トップレベル項目

| キー | 型 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `unit_id` | string | 必須 | 単元ID（ファイル名と一致させる。例：`"svg-3-19"`） |
| `title` | string | 必須 | 単元名（例：`"円周角の定理"`） |
| `subtitle` | string | 任意 | 単元全体のねらい・概要（バナー下部に表示） |
| `total_hours` | number | 必須 | 単元の配当時数（`1` 以上の整数。`2` 以上で時限選択バーが表示される） |
| `stage_type` | string | 任意 | 描画エンジンの指定。平面図形・関数は `"jxg"`（JSXGraph）、空間図形は `"three"`（Three.js） |
| `lessons` | array | 必須 | 第1時〜第 $N$ 時までの授業データを格納する配列 |

### `lessons` 配列の各要素（1時間分）

| キー | 型 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `hour` | number | 必須 | 時限番号（`1` から始まる連番） |
| `topic` | string | 必須 | その時間の学習テーマ（時限ボタンおよびバナー見出しに表示） |
| `scenes` | object | 必須 | その時間に有効化する学習場面のキーとコンテンツのマップ |

---

## 3. 学習場面（`scenes`）のキーと役割

`scenes` には、以下の5種類のキーから**その1時間（50分）で実際に使用する2〜3個だけ**を定義します。定義されていない場面のボタンは、画面上で自動的にグレーアウト（無効化）されます。

| キー名 | ボタン表示 | 授業における主な役割と記載内容の目安 |
| :--- | :--- | :--- |
| `scene-explore` | **探す・調べる** | 導入場面での問題把握・予想・条件整理。「どんなときに成り立つか予想しよう」など。 |
| `scene-manipulate` | **動かして確かめる** | 図形やグラフのドラッグ操作による観察・性質の発見・場合分けの確認。 |
| `scene-note` | **ノートにまとめる** | 定理・公式・用語・計算手順の板書ポイント整理。生徒がノートに記録する要点。 |
| `scene-practice` | **練習問題に挑戦** | 定着を図る演習問題（問1、問2…）。基礎から標準・適用レベルの問題。 |
| `scene-explain` | **画面を見せて説明** | ペア・グループでの説明活動。根拠や図形の性質を自分の言葉で言語化する問いかけ。 |

### 時限ごとの重点配分パターン（目安）

* **導入・探究の時間（第1時など）:** `scene-explore` ＋ `scene-manipulate`（＋ `scene-explain`）
* **証明・導出の時間（第2時など）:** `scene-manipulate` ＋ `scene-note` ＋ `scene-explain`
* **定着・演習の時間（第3時以降）:** `scene-note` ＋ `scene-practice`（＋ `scene-explain`）

---

## 4. 記述・表記上の留意点（重要）

### ① JSON 内のバックスラッシュ（`\`）のエスケープ
JSON 文字列内では、バックスラッシュ `\` を必ず **`\\` と2つ重ねて記述**してください（1つだけだと JSON 構文エラーになります）。

* **正しい例:** `"$\\angle APB = \\dfrac{1}{2}\\angle AOB$"`
* **誤った例:** `"$\angle APB = \dfrac{1}{2}\angle AOB$"`

### ② 数式（KaTeX）の書き方
* 文中（インライン）の数式は `$ ... $` で囲みます（例：`"$y = ax^2$"`）。
* 独立行（ディスプレイ）の数式は `$$ ... $$` で囲みます（例：`"$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$"`）。
* 分数は `\\frac{1}{2}` または見やすい大きさの `\\dfrac{1}{2}` を使用します。
* 角度の「度」は `^\\circ` と書きます（例：`"$38^\\circ$"`）。
* 合同記号は `\\equiv`、相似記号は `\\sim`（または `\\backsim`）、平行は `\\parallel`、垂直は `\\perp` を使用します。

### ③ HTML タグの記述ルール
* `problem_html`、`hint_html`、`answer_html` は HTML として描画されるため、段落は `<p>...</p>`、強調は `<strong>...</strong>`、改行は `<br>` を使用します。
* JSON の文字列全体をダブルクォーテーション `"` で囲むため、HTML 属性値にダブルクォーテーションを使う場合は `\"` とエスケープするか、シングルクォーテーション `'` を使用してください。

---

## 5. 作成後のチェック手順（ターミナル）

新しい JSON ファイルを作成・編集した後は、`~/JHSmath` で以下のコマンドを実行し、構文エラーがないことを確認してから GitHub へプッシュしてください。

```bash
python3 -m json.tool drills/svg-3-19.json > /dev/null && echo "JSON OK"
```

エラーが出なければ、GitHub へ反映します。

```bash
git add drills/ && git commit -m "単元データの追加・更新" && git push origin main
```