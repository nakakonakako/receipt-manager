# Supabaseの停止防止

Supabase Freeプランは、直近7日間のDBアクティビティが少ないプロジェクトを停止する。公式の目安は「毎日、数回のDBリクエスト」で、停止しないことを保証する回数は公開されていない（[Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing)）。

VPSのcronで1日1回 `scripts/supabase-keepalive.sh` を実行し、DevとProdの `receipts` を1行だけ読むリクエストを3回ずつ送る。

- 使うのはアプリと同じ公開キー（publishable key）だけ。未ログインの読み取りなのでRLSにより結果は常に0件で、データの取得や書き込みは行わない
- 引数のenvファイルごとに `SUPABASE_URL` と `SUPABASE_KEY` を読み、`OK` / `FAIL` を1行出力する。1件でも失敗すると終了コード1
- `receipts` の `anon` 向けSELECT権限を外すと失敗するようになるため、その場合は読み取り先を変える

## VPSの設定（初回のみ、手動）

スクリプトは本番deployで `~/receipt-manager/scripts/` に配置される。Prodの接続先は、deployが書き込む `~/receipt-manager/.env` をそのまま使う。

1. Dev用のファイル `~/receipt-manager/.env.keepalive-dev` を作り、DevのURLと公開キーを書く

   ```
   SUPABASE_URL=<DevのURL>
   SUPABASE_KEY=<Devのpublishable key>
   ```

2. 手動で実行し、`OK` が2行出ることを確認する

   ```bash
   cd ~/receipt-manager && bash scripts/supabase-keepalive.sh .env .env.keepalive-dev
   ```

3. `crontab -e` で次の1行を追加する

   ```
   17 3 * * * cd "$HOME/receipt-manager" && bash scripts/supabase-keepalive.sh .env .env.keepalive-dev >> keepalive.log 2>&1
   ```

## 確認と停止時の対応

- 結果は `~/receipt-manager/keepalive.log` で確認する。失敗の自動通知はない
- Supabaseは停止の約1週間前に警告メールを送る。届いたらログを確認する
- 停止後も1年以内ならSupabaseのダッシュボードから復元できる
