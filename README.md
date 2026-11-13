# CosmosX WebApp_Test

CosmosX の空気シャワー **trace** を、ブラウザで回転・拡大しながら見るサンプル Web アプリです。  
FirstKiss の出力を `Vis/showtrace.py` / `showtrace_pv.py` と同じ粒子色・しきい値の考え方で描画します。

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
| `web/data/firstkiss.cxs` | FirstKiss `trace1` から変換したサンプル |
| `web/vendor/` | Three.js r170（オフライン用に同梱） |
| `scripts/trace_to_cxs.py` | テキスト trace → `.cxs` 変換 |
| `.cursor/rules/` | Cursor / AI 向けの継続用ルール |
| `AGENTS.md` | AI エージェント向けの短い案内 |

ローカルの `cosmosX.old/` はシミュレーション本体の参照用で、**リポジトリには含めません**。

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

- ドラッグ: 回転
- ホイール: 拡大
- 右ドラッグ: 移動
- `0` / `1` / `2` / `3`: 斜め・上・XZ・YZ

## 関連ソース（このリポジトリ外）

- テキストビューア: CosmosX の `Vis/showtrace.py`, `Vis/showtrace_pv.py`
- FirstKiss 例: `Application/Example/FirstKiss/`（`param` の `Trace` で trace を出力）

## リポジトリ

- GitHub: <https://github.com/hmenjo/WebApp_Test>
