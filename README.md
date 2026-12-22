# 中華料理辞典 — ガチ中華 伝統レシピ＆食材逆引き

手持ちの食材から、伝統的な中華料理を逆引きする個人用の辞典（静的 Web）。イタリア版（`italian-traditional-recipes`）と同じ構成を中華向けに作り直したものです。

> **データの扱い（公開リポジトリ）** — 配信データは一回限りの収集（`raw/`）から手作業で整えた `data/collected/` です。第三者サイト由来のため **`data/collected/`・`web/public/data/{recipes,ingredients}.json`・`web/public/media/chinese/recipes/`（収集写真）は `.gitignore` で git 管理外**です。リポジトリに入っているのは自作サンプル `data/source/`（テスト用）だけで、`data/collected/` が存在すればパイプライン・`scripts/run-all.sh` の既定入力は自動的にそちらになり、サンプルは配信物を上書きできません。採否と理由は [`docs/curation-report.md`](docs/curation-report.md)。現在の収録は **86 品**（初回の 45 品 ＋ 大陸版 41 品〔`data/collected/mainland-*.json`、美食天下由来、slug は末尾 `-cn`〕。地域別は北部 15・南部 24・西部 26・東部 21、食材辞書 211 件）。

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

## 出典の版（edition）
レシピごとに `edition` を持ちます（`web/src/edition.js` が唯一の定義。パイプラインの導出・検証と UI が共用）。

| edition | 表示 | 決まり方 |
| --- | --- | --- |
| `mainland` | 大陸版 | 出典ホストが本土サイト（下厨房・豆果・美食天下・百度百科・`.cn` 等）。`source_area: mainland`・簡体字が必須 |
| `taiwan` | 台湾版 | `.tw`（愛料理など）。`source_area: taiwan` |
| `hongkong` | 香港版 | `.hk`・好煮易・Christine's Recipes。`source_area: hongkong` |
| `wiki` | 多地域編集 | Wikibooks / Wikipedia 等。URL の `/zh-cn/` `/zh-tw/` `/zh-hk/` は表記変換にすぎず執筆地域の根拠にならないため、大陸・台湾・香港のいずれにも分類しない |

- 収集データ（`data_status: collected`）は出典ホストから導出。未知のホストは推測せず、レコードに `edition` を明記しないと `EDITION_MISSING` で検証エラー。サンプルのみ `source_area` から導出。
- 検証: `EDITION_MISSING` / `BAD_EDITION` / `EDITION_AREA_MISMATCH`（mainland/taiwan/hongkong は source_area と一致が必要）/ `EDITION_HOST_MISMATCH`（ホスト表と矛盾）。
- 同じ料理名でも版が違えば別レシピ（slug は別。大陸版で既存 slug と衝突する場合は末尾 `-cn`）。UI は版タグと「出典の版」絞り込み（地域タブと併用可、URL ハッシュ `e=`）を持ちます。

## 料理名（title_kana / title_ja / title_zh）
イタリア版と同じ構成です。表示名 `title_ja` は **「カタカナ読み（日本語の説明）」**（例: `マーボードウフ（豆腐とひき肉を唐辛子と花椒で煮込む四川の名菜）`）、読みだけを `title_kana` に持ち、その下に原語名 `title_zh` を `lang` 付きで表示します。ルビ・ピンイン・ローマ字は出しません。

- 読みは、日本で定着した呼び名があればそれ、無ければ普通話の発音をカタカナにした**発音表記**（広東語読みは日本語資料で定着を確認できた腸粉＝チョンファンのみ）。全皿の slug / `title_kana` / `title_zh` / 根拠は [`docs/furigana.md`](docs/furigana.md)。
- 読みの決定は `data/title-readings.json` の 1 か所。直したら `node scripts/apply-titles.mjs`（`data/collected`・`data/source` へ反映）→ `node scripts/build-furigana-doc.mjs`（一覧を再生成）。同じ料理の版違いは同じ読み・同じ説明。
- 検証: `MISSING_TITLE_KANA`（欠損）/ `BAD_TITLE_KANA`（カタカナ以外。長音「ー」・中黒「・」は可）/ `BAD_TITLE_JA_FORMAT`（`title_ja` が `title_kana（…）` でない）。`extract` の下書きは `title_kana: ""` を持つので、未記入のまま入れても止まります。
- UI の「料理名で探す」: カタカナ・ひらがな・簡体字／繁体字・説明文の語で絞り込み（スペース区切りは AND、URL ハッシュ `q=`、他の絞り込み・食材選択と併用可）。

## 正統派フィルタと伝統度
- 除外: 快手/懒人/简易/简便/省事/免炸/一锅出/减脂/低卡/少油版/微波炉/空气炸锅/气炸锅/电压力锅/预制菜/平价版/网红/代替/改良版/升级版/素食版/時短/簡単/レンジ/アレンジ 等（繁体字は同一ルールで判定）。「清淡」「素」始まりの伝統料理、紹介文中の「简单」は除外しない。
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

## PWA（インストール・オフライン）
- `web/public/manifest.webmanifest` とアイコン（`web/public/icons/`、`npm run pwa:icons` で再生成）。
- `web/sw.template.js` を `web/pwa-plugin.mjs` がビルド時に `dist/sw.js` へ展開。ハッシュ付きアセット・フォント・アイコンは版付き precache、HTML・データ・config.js は network-first、R2 と /media の画像は件数上限つき cache-first。
- ビルド後に `npm run pwa:check`（Playwright でマニフェスト・SW 登録・オフライン再読込を確認）。
