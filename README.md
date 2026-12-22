# 中華料理辞典 — ガチ中華 伝統レシピ＆食材逆引き

手持ちの食材から、伝統的な中華料理を逆引きする個人用の辞典（静的 Web）。イタリア版（`italian-traditional-recipes`）と同じ構成を中華向けに作り直したものです。

> **サンプルデータ（未収集・未検証）** — 現在の 25 皿・100 食材は、一般知識で自作した見本です。ネットワーク収集も裏取りもしていません。`source_url` に入っている URL は「存在を確認した参考先」であって、内容の取得元ではありません。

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
- サンプルは `web/public/media/chinese/` の生成画像を `/media` から表示（`web/public/config.js` の `R2_BASE_URL`）。本番への切替は [`docs/pre-live-checklist.md`](docs/pre-live-checklist.md)。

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
