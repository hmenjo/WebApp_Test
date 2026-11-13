# AI 向けガイド — CosmosX WebApp_Test

このファイルは、Cursor など AI がこのリポジトリを改良するときの入口です。詳細ルールは `.cursor/rules/` にあります（本文も日本語）。

## 何のプロジェクトか

CosmosX 空気シャワーの **trace 3D ビューア**（静的サイト）。フレームワークなし。Three.js + 自前の `.cxs` バイナリ。

## 触ってよい場所

- `web/index.html`, `web/style.css`, `web/app.js` … UI と描画
- `scripts/trace_to_cxs.py` … 変換器（`.cxs` の仕様の正本に近い）
- `web/data/*.cxs` … サンプルデータ（再生成可）
- `.cursor/rules/`, `README.md`, このファイル … ドキュメント

## 触らない／コミットしない

- `cosmosX.old/`（巨大・ローカル専用）
- 生の巨大 `trace1` などをリポジトリに追加しない（`.cxs` に変換してから）
- `web/vendor/` の Three.js は必要なときだけ更新（import map の `three` → `./vendor/three.module.js` を壊さない）

## 変更後の確認

1. `python3 scripts/trace_to_cxs.py --self-test`
2. `cd web && python3 -m http.server 8765` で表示・回転を確認
3. 色・粒子 ID・エネルギーカットを変えたら `showtrace_pv.py` との対応をコメントか README に残す

## 座標の約束

- CosmosX trace: `(x, y, z)`、単位 m、`z` は高さ
- Three.js 描画: `(x, z, y)` に載せ替え、鉛直を画面の上向きにする

## 優先する改良の方向

ユーザーが「現状は良い」と感じているので、まずは次を壊さないこと。

1. マウスで回る・軽い・FirstKiss サンプルがすぐ見える
2. showtrace 系と揃った粒子色と省略ルール（γ・中性子は描かない）
3. 巨大 trace は変換経由で扱う

そのうえで、UI・フィルタ・複数イベント・アニメーションなどを足していく。
