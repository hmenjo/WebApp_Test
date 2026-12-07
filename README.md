# 空気シャワービューアー（WebApp_Test）

空気シャワーをブラウザで見る **3D ビューア**です（名称: 空気シャワービューアー）。  
高校生程度の知識を想定しつつ、幅広い人向けです。講義（約15分）のあと約10分触る使い方を想定し、素粒子の種類を色分けして確認できます。  
到来した宇宙線の一覧は `web/data/catalog.json` で増やせます。粒子色の考え方は `Vis/showtrace.py` / `showtrace_pv.py` に揃えています。

## 起動

```bash
cd web
python3 -m http.server 8765
```

開く: <http://127.0.0.1:8765/>

静的ファイルのみです。ビルド手順はありません。

## 構成

| パス | 役割 |
| --- | --- |
| `web/` | ビューア（HTML / CSS / Three.js） |
| `web/data/p_1TeV_0.9_1_New.cxs` | 起動時に読み込むサンプル（陽子 1 TeV） |
| `web/data/catalog.json` | 「到来した宇宙線」の一覧 |
| `web/vendor/` | Three.js r170（オフライン用に同梱） |
| `scripts/trace_to_cxs.py` | テキスト trace → `.cxs` 変換 |
| `.cursor/rules/` | Cursor / AI 向けの継続用ルール |
| `AGENTS.md` | AI エージェント向けの短い案内 |

ローカルの `cosmosX.old/` はシミュレーション本体の参照用で、**リポジトリには含めません**。

## サンプルデータ（`.cxs`）

リポジトリには起動用の `web/data/p_1TeV_0.9_1_New.cxs` のみ同梱しています。鉄原子核などその他の大きな `.cxs` は次から入手し、`web/data/` に置いてください。

- ダウンロード: <https://cernbox.cern.ch/s/n9mnPqOPM9wgYda>

`web/data/catalog.json` に載っているファイル名と揃えて配置すると、画面の「到来した宇宙線」から切り替えられます。

## 別の trace を見る

画面に `.cxs` かテキスト `trace` をドロップするか、変換してから置きます。

```bash
python3 scripts/trace_to_cxs.py path/to/trace -o web/data/out.cxs
```

変換のセルフテスト:

```bash
python3 scripts/trace_to_cxs.py --self-test
```

## 操作

- ドラッグ / 1本指: 回転（「移動モード」で平行移動）
- ピンチまたは画面の ±: 拡大縮小
- 2本指: 移動
- 視点ボタン: 斜め・横から・上から
- 狭い画面では「メニュー」でパネルを開閉

## 教材モード

- タイトルは「空気シャワービューアー」
- 「到来した宇宙線」の切替（`web/data/catalog.json`）
- 起動時に 10分ガイド（視点 → 粒子の色 → エネルギー）
- 初期視点は少し低めからシャワー全体を見下ろす構図、高さ／x／y の目盛り、富士山（約 3.8 km）のスケール山
- ガンマ線・ニュートリノは既定で非表示（ニュートリノのエネルギー閾値既定は 1 GeV）
- 研究用のファイル読み込みやしきい値は「発展・この教材について」に格納

## 新しい宇宙線データを追加する

1. テキスト trace を `.cxs` に変換する（まだなら）:

```bash
python3 scripts/trace_to_cxs.py path/to/trace -o web/data/名前.cxs
```

2. `web/data/` に `.cxs` を置く（例: `Fe_10TeV_1.0_1_New.cxs`）。大きなファイルは上記 CERNBox からも取得できます。

3. **`web/data/catalog.json` だけ編集**し、`datasets` 配列に1件追加する:

```json
{
  "id": "fe-10tev",
  "file": "Fe_10TeV_1.0_1_New.cxs",
  "title": "鉄原子核 · 10 TeV",
  "summary": "画面に出す短い説明"
}
```

| フィールド | 意味 |
| --- | --- |
| `id` | 内部用の英数字 ID（重複しないこと） |
| `file` | `web/data/` 内のファイル名 |
| `title` | 選択メニューに出る名前 |
| `summary` | 選択時に表示する説明文 |

4. ブラウザを再読み込みする。`app.js` の変更は不要です。

粒子の種類定義（γ・ニュートリノなど）を変えたあとは、既存の `.cxs` を **テキスト trace から作り直す**必要があります。ビューア側だけ更新しても、古い `.cxs` にはその粒子が入っていません。

## 関連ソース（このリポジトリ外）

- テキストビューア: CosmosX の `Vis/showtrace.py`, `Vis/showtrace_pv.py`
- FirstKiss 例: `Application/Example/FirstKiss/`（`param` の `Trace` で trace を出力）

## リポジトリ

- GitHub: <https://github.com/hmenjo/WebApp_Test>
