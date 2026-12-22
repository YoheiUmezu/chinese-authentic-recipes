# 中華料理辞典 — ガチ中華 伝統レシピ＆食材逆引き

手持ちの食材から、伝統的な中華料理を逆引きする個人用の辞典（静的 Web）。イタリア版（`italian-traditional-recipes`）と同じ構成を中華向けに作り直したものです。

> **データの扱い（公開リポジトリ）** — 配信データは一回限りの収集（`raw/`）から手作業で整えた `data/collected/` です。第三者サイト由来のため **`data/collected/`・`web/public/data/{recipes,ingredients}.json`・`web/public/media/chinese/recipes/`（収集写真）は `.gitignore` で git 管理外**です。リポジトリに入っているのは自作サンプル `data/source/`（テスト用）だけで、`data/collected/` が存在すればパイプライン・`scripts/run-all.sh` の既定入力は自動的にそちらになり、サンプルは配信物を上書きできません。採否と理由は [`docs/curation-report.md`](docs/curation-report.md)。

## クイックスタート
```bash
npm install
bash scripts/run-all.sh                 # 正規化 → SQLite → JSON → WebP → テスト → ビルド
bash scripts/run-all.sh --screenshots   # + スクリーンショット（screenshots/、git 管理外）
npx vite web                            # 開発サーバ (127.0.0.1)
```
Node 22.13 以上（組み込み `node:sqlite` を使用）。

## 構成
| パス | 内容 |
| --- | --- |
| `collector/` | 一回限りの Docker + Playwright 収集器、米国 NordVPN（gluetun）、`seeds.txt`、フィクスチャ |
| `pipeline/` | 抽出・正統派フィルタ・食材正規化・検証・SQLite・JSON 出力 |
| `data/` | `regions.json`（省→地域の対応表）、`categories.json`、`ingredients.dictionary.json`、`source/`（サンプル） |
| `media/` | WebP 変換、プレースホルダ生成、R2 アップローダ（`chinese/` 限定・削除なし・既定 dry-run） |
| `web/` | 食材逆引きの静的 UI（Vite）。`web/src/fold.js` はパイプラインと共用 |
| `scripts/` | `run-all.sh`、`serve-tailscale.sh`、`cleanup-docker.sh`、`screenshots.mjs`、シード確認 |
| `docs/` | `requirements.md`、`pre-live-checklist.md`、`seed-status.md` |

## 地域区分
4 大地域（北部/南部/西部/東部）は**省ごとに 1 つ**、`data/regions.json` の `provinces` だけで定義します（レシピの `macro_region` は省から導出。手書きの値と食い違えば検証エラー）。地方料理（`cuisine`）は任意で、省と整合している必要があります。

大地域は四大菜系を軸にしています: 魯菜（山東）＝北、粤菜（広東）＝南、川菜（四川）＝西、蘇菜（江蘇）＝東。

**境界ケース**（`boundary: true`）:
| 省 | 大地域 | 理由 |
| --- | --- | --- |
| 湖南 | 南部 | 湘菜は華南・華中の境。広東・広西と並べて南部とした。 |
| 湖北 | 東部 | 鄂菜は長江中流で、江蘇・浙江の淮揚・江南系の食文化に近い。 |
| 陝西 | 西部 | 西北の麺・羊肉文化。西部（川・新疆）に置いた（北部ではない）。 |
| 台湾 | 東部 | 閩（福建）系の料理が基層のため、福建と同じ東部。 |
| 河南 | 北部 | 中原の料理は魯菜の影響が強い。 |
| 福建 | 東部 | 閩菜は沿海。 |

変更したい場合は `regions.json` の 1 行を直すだけで、UI・検証・件数がすべて追従します。

## 正統派フィルタと伝統度
- 除外: 快手/懒人/简易/减脂/低卡/微波炉/空气炸锅/代替/改良版/素食版/時短/簡単/レンジ/アレンジ 等（繁体字は同一ルールで判定）。「清淡」「素」始まりの伝統料理、紹介文中の「简单」は除外しない。
- 代用・変更の情報は `notes_alt` に隔離し、工程（`steps`）に混ぜない（混入は検証エラー）。
- 伝統度 1〜5: 省の確定・出典の格・伝統を示す語・材料の少なさ等で算出（明示指定があればそれを優先）。詳細は `pipeline/lib/authenticity.mjs`。

## 画像
- キーはすべて `chinese/recipes/…`・`chinese/ingredients/…`・`chinese/fallbacks/…`。R2 バケット `italian-recipe` はイタリア版と共有のため、他のキーはアップローダが拒否します。
- 料理画像は、収集ページの元画像に**完成品が写っている場合だけ** `media/originals/recipes/<slug>.<ext>`（git 管理外）に置き、`node media/generate.mjs` が 720×540 の WebP にします。写真が無い料理は画像を作らず、アプリがカテゴリ別フォールバック（`chinese/fallbacks/<category>.webp`）を表示します。食材は 192×192 のサムネイルを 1 つずつ生成。配信データが参照しないキーは生成時に削除されるので、`node media/upload-r2.mjs --dry-run` の一覧＝配信に必要なキーそのものです。
- `web/public/config.js` の `R2_BASE_URL` は共有バケットの公開 URL（`https://pub-620dfbea37484e3db86c6b716f7f07d8.r2.dev`）。アップロードは運用者が実施（[`docs/pre-live-checklist.md`](docs/pre-live-checklist.md)）。ローカルでアップロード前の見た目を確認するときは `R2_BASE_URL: "/media"` に変えます。

## 収集（まだ実行していません）
一回限り・米国 VPN 経由。出口国が US でなければ中止。手順とシークレットの扱いは [`docs/pre-live-checklist.md`](docs/pre-live-checklist.md)。シード候補の確認結果は [`docs/seed-status.md`](docs/seed-status.md)（有効 128 件 / ブロック 85 件。地域別は同文書）。フィクスチャでの動作確認: `npm run collect:dry`。

## 配信（Tailscale 内のみ）
`bash scripts/serve-tailscale.sh [--dry-run]`（既定ポート 8091、Tailscale IPv4 にのみ bind）。`tailscale serve` の設定は変更しません。

## Docker の後始末
`bash scripts/cleanup-docker.sh`（dry-run）→ `--apply`。`chinese-recipes` の名前/ラベルのみ対象。

## テスト
`npm test`（`node --test`）。正統派フィルタの誤除外、US 出口判定、US ピア選択、フィクスチャ収集、アップローダの `chinese/` 限定・削除なし、cleanup/serve スクリプトの範囲、検索、JSON 冪等性などを含みます。

## デザイン
[`PRODUCT.md`](PRODUCT.md)・[`DESIGN.md`](DESIGN.md)。世界観は「線装本の菜譜／朱印／墨」。

## 配信（現行）
イタリア版と同じ方式。`node scripts/serve-static.mjs web/dist 127.0.0.1 8091`（nohup で常駐）+ `tailscale serve --bg --https=8445 http://127.0.0.1:8091`（tailnet 限定・Funnel なし）。停止は `tailscale serve --https=8445 off`。
