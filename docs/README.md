# docs

開発用の文書の索引。アプリの紹介はルートの [README.md](../README.md) にある。

プロダクト仕様・設計メモ。**本リポジトリは機能 A（レシート管理）**。

機能追加・削除や方針変更があったら、まず [project-overview.md](./project-overview.md) を更新する。詳細設計は `spec-*.md` 等に切り出す。

| 文書 | 内容 |
|------|------|
| [project-overview.md](./project-overview.md) | **プロジェクト概要（生きたドキュメント）** — 目的・機能・環境・スタック |
| [../DESIGN.md](../DESIGN.md) | デザイン方針 — 色・文字・アイコン・レイアウト・避けるもの |
| [spec-split-receipt-and-unit-price.md](./spec-split-receipt-and-unit-price.md) | レシート管理（A）と厳密単価比較（B）の分離方針 |
| [planned-history-category-filter.md](./planned-history-category-filter.md) | **予定** — 履歴の大分類・サブを候補選択で絞る構想 |
| [spec-spending-totals.md](./spec-spending-totals.md) | 統計とAIチャットで、カード払いを二重に数えない決まり |
| [spec-receipt-line-rules.md](./spec-receipt-line-rules.md) | レシートの行を品目・消費税・合計のどこに入れるかの決まり |
| [spec-ai-quota-database.md](./spec-ai-quota-database.md) | Gemini 利用枠 DB と、`/analyze`・`/search`・`/analyze_csv` の FastAPI 統合 |
| [../db-contracts/receipt-manager.json](../db-contracts/receipt-manager.json) / [../db-contracts/INTEGRATION_TESTS.md](../db-contracts/INTEGRATION_TESTS.md) | アプリDB契約v1とv1検証外の保証・統合テスト対象 |
| [database-migration-deployment.md](./database-migration-deployment.md) | reader role migrationと履歴検証の実装メモ |
| [production-database-migration-gate.md](./production-database-migration-gate.md) | 本番Reader gate、shared Writer運用状態、旧Secret保持条件 |
| [spec-price-memo-realtime.md](./spec-price-memo-realtime.md) | price-memo向けPrivate Broadcast通知のtopic・認可・trigger契約 |
| [spec-supabase-keepalive.md](./spec-supabase-keepalive.md) | Supabase Freeプランの停止を防ぐVPSのcronと設定手順 |
