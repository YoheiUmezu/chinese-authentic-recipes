# 本番（ライブ収集・公開）前チェックリスト

現段階はサンプルデータのみ。以下は**ユーザーが実施**する作業の手順。実行前に必ず確認すること。

## 1. シークレットの置き場所
- NordVPN の WireGuard 秘密鍵・R2 のアクセスキーは**リポジトリに置かない**。シェル環境変数、または gitignore 済みの `collector/.env`（雛形は `collector/.env.example`、値は空欄のプレースホルダ）。
- 秘密鍵・アクセスキーを `git add` していないことを確認（`git status` / `git diff --cached`）。ログ・スクリーンショットにも出さない。
- R2 用: `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET`（`italian-recipe`）。

## 2. 米国 VPN
- 出口は **United States**。収集器は出口国が US でない場合、最初のリクエスト前に中止する。
- gluetun 方式: `eval "$(node collector/fetch-nord-us-peer.mjs --export)"` で US ピア（公開情報のみ）を環境変数へ。秘密鍵は別途環境変数で渡す。
- ホスト VPN 方式を使う場合は、Tailscale のルートに影響しないことを事前に確認。
- 中国本土サイト（meishichina・xiachufang・douguo・xinshipu 等）は、米国出口で 403/429/ボット検証になりやすい（`docs/seed-status.md` 参照）。まず `COLLECT_LIMIT=3` で試行し、中断したら間隔を延ばすか台湾・Wikipedia/Wikibooks 系を優先する。
- 収集後は VPN を切断し `node collector/src/post-collect.mjs` で通常回線に戻ったことを確認。

## 3. 収集 → 本番データ
1. `collector/seeds.txt`（有効 128 件）で収集 → `raw/`（gitignore）。
2. `node pipeline/cli.mjs extract` → 下書きを人手で確認・訳（`title_ja`、工程の `ja`）。
3. 下書きを `data/collected/` に置き、`node pipeline/cli.mjs all --source data/collected`。`data_status` は `collected`、`source_url` は必須。
4. **`data/source`（サンプル）を本番に混ぜない。** UI のサンプル告知帯はサンプルが 1 件でもあると表示される。

## 4. R2（画像）
- 先に `npm run media:upload:dry`（`chinese/` のキー一覧のみ。ネットワーク不使用）。
- アップローダは `chinese/` 以外を拒否し、削除操作を持たない。同一バケットのイタリア版オブジェクトには触れない。
- 実行: `node media/upload-r2.mjs --live`（R2_* が必要。既存の同一オブジェクトは HEAD + sha256 でスキップ）。
- **本番切替（画像の参照先）**: `web/public/config.js` の `R2_BASE_URL` を `"/media"` から `"https://pub-620dfbea37484e3db86c6b716f7f07d8.r2.dev"` に変更（再ビルド不要）。画像 URL は `R2_BASE_URL + "/" + image_key`（例 `…r2.dev/chinese/recipes/mapo-doufu.webp`）。

## 5. Tailscale（配信）
- 空きポート確認: 443→8788 と 8443→8090 は使用済み。**8091** は確認時点で空き。
- `bash scripts/serve-tailscale.sh --dry-run` で bind 先（Tailscale IPv4）を確認してから起動。0.0.0.0 には bind しない。
- `tailscale serve` の設定変更が必要な場合は手動で行う（このリポジトリのスクリプトは変更しない）。

## 6. Docker の後始末
- `bash scripts/cleanup-docker.sh`（dry-run: 何が消えるか表示のみ）→ 問題なければ `--apply`。
- 対象: コンテナ `chinese-recipes-*`、イメージ `chinese-recipes-collector:local`、`chinese-recipes_*` のボリューム/ネットワーク。prune は使わない。`qmcgaw/gluetun` などの共有ベースイメージは残る。

## 7. 公開前の最終確認
- [ ] `bash scripts/run-all.sh --screenshots` が成功
- [ ] 本番データのレシピ全件に `source_url`、表示される出典文言が適切
- [ ] サンプル由来のレコード・画像が残っていない
- [ ] 秘密情報がコミットに含まれていない
