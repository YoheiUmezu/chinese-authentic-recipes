# 要件定義（中華版）

> 手本: イタリア版（`italian-traditional-recipes`、commit a052f7e）と同じ構成を中華向けに作り直したもの。イタリア側は変更していない。

## 1. 現在のスコープ
**サンプルデータのみ。** ライブ収集・VPN接続・R2アップロード・Docker 実行・`tailscale serve` 変更・git push は行っていない（ユーザーが実施）。

## 2. 機能要件
| ID | 内容 |
| --- | --- |
| FR-01 | **収集（一回限り）**: Docker + Playwright の収集器。米国 NordVPN（gluetun/WireGuard）経由。出口国が US でなければ収集前に中止（`collector/src/vpn-check.mjs`、既定 `--expect US`）。ピアは `collector/fetch-nord-us-peer.mjs` が公開 API から実行時に取得（US・オンライン・WireGuard のみ）。robots.txt 遵守、ホスト間隔・ジッター、403/429 で中断。 |
| FR-02 | **正統派フィルタ**: 快手/懒人/简易/减脂/低卡/微波炉/空气炸锅/代替/改良版/素食版/時短/簡単/レンジ/アレンジ 等を除外（繁体字表記も同一ルールで判定）。「清淡」「素」始まり、紹介文中の「简单」は除外しない（テストで保証）。スコープ: タイトルのみ／タイトル＋紹介／工程まで。伝統度 1〜5（明示指定があればそれを優先）。`notes_alt` は本文と分離し、フィルタ対象外。 |
| FR-03 | **二言語**: `title_ja`（「カタカナ読み（日本語の説明）」）/`title_kana`（カタカナのみ）/`title_zh`（原語）、工程は `{ja, zh}` の対。`zh_lang` は `zh-Hans`（本土）/`zh-Hant`（香港・台湾）。`source_area` と矛盾（例: 台湾で簡体）する場合は検証エラー。 |
| FR-03b | **出典の版**: `edition` = mainland(大陸版)/taiwan(台湾版)/hongkong(香港版)/wiki(多地域編集)。出典ホストから一意に導出し、未決定・不正値・source_area/ホストとの矛盾は検証エラー（README「出典の版」）。UI は版で絞り込め、カード・詳細に版を表示する。 |
| FR-04 | **食材正規化**: 辞書（canonical + label_ja + label_zh + label_zh_hant + pinyin + aliases）。簡体・繁体・ピンイン（声調あり/なし）・かな/カナ揺れを同一キーに畳む（`web/src/fold.js` をパイプラインとブラウザで共用）。未解決の食材は検証エラー。 |
| FR-05 | **地域**: 4大地域（北部/南部/西部/東部）＋ `cuisine`（任意）。省→大地域の対応表は `data/regions.json` の 1 か所のみ。境界ケースは README「地域区分」。 |
| FR-06 | **検証**: SQLite に反映後、整合性検査（重複 slug、未登録 canonical、孤児行、空必須列、`collected` の `source_url` 必須、画像キー接頭辞、スコア範囲、必須食材の有無、地域/地方料理の整合）。エラー 0 でなければ JSON を出力しない。 |
| FR-07 | **静的JSON出力**: `web/public/data/{recipes,ingredients,categories,regions}.json`。内容が同じなら書き換えない（冪等）。 |
| FR-08 | **画像**: WebP 変換（sharp）。`media/upload-r2.mjs` は `chinese/` 以外のキーを拒否（exit 3）、削除操作を持たず、既定は dry-run、`--live` には R2 認証情報が必要。 |
| FR-09 | **UI**: 食材逆引き（オートコンプリート：日本語・簡体・繁体・ピンイン）、一致率と不足食材、4大地域タブ＋地方料理・区分・並び順フィルタ、詳細展開（材料・二言語工程・別枠の代用メモ・参考先）、URL ハッシュで状態保持。 |
| FR-10 | **配信**: `scripts/serve-tailscale.sh`（既定ポート 8091）は `tailscale ip -4` で解決した Tailscale IPv4 にのみ bind。0.0.0.0・127.* は拒否。`tailscale serve` は変更しない。 |
| FR-11 | **Docker 後始末**: `scripts/cleanup-docker.sh`（既定 dry-run、`--apply` で実行）。対象は `chinese-recipes` の名前/ラベルのみ。prune 不使用、共有ベースイメージと `qmcgaw/gluetun` は削除しない。 |

## 3. データ要件
- レシピ: `slug, title_ja, title_kana, title_zh, zh_lang, source_area, edition(mainland|taiwan|hongkong|wiki), macro_region(導出), province, cuisine|null, category, authenticity_score, data_status(sample|collected), source_url|null, source_name, image_key, ingredients[{canonical, required, amount_label}], steps[{ja, zh}], notes_alt[]`。
- `data_status=collected` は https の `source_url` が必須。`sample` は null 可。
- 画像キー: `^chinese/(recipes|ingredients|fallbacks)/[a-z0-9-]+\.webp$`（R2 バケット `italian-recipe` はイタリア版と共有のため）。
- サンプル: 25 皿（北6・南6・西6・東7）、食材辞書 100 件、除外テスト用の偽レコード 4 件。

## 4. 非機能要件
- Node 22.13 以上（組み込み `node:sqlite`）。外部ホットリンクなし（フォントは自前/システム）。
- 収集は礼儀正しく（間隔・上限・robots）。シークレットはリポジトリに置かない。
- 水平スクロールなし（1280×800・390×844）、タップ領域 44px 目安、`prefers-reduced-motion` 対応。

## 5. 完了条件（現段階）
`npm install` → `bash scripts/run-all.sh` が成功（正規化→SQLite→JSON→WebP→テスト→ビルド）、検証エラー 0、JSON 出力が冪等、フィクスチャ収集のドライランと US 出口判定のテストが存在、スクリーンショット取得。
