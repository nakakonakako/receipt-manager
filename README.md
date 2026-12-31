# AI家計簿

レシートを撮るだけで、店名・品目・金額・カテゴリまで記録できる家計簿Webアプリです。
スマートフォンでもPCでも使えます。

**[アプリを開く](https://receipt.avantgardechan.com)**

ログイン画面の「ログインせずに試す」から、見本データ入りのデモを使えます。デモで入力した内容はブラウザの中だけで扱われ、再読み込みすると消えます。

![レシートの読み取り結果を確認・修正する画面](docs/images/receipt.png)

## できること

- **レシートの読み取り**: 撮影した画像をAIが読み取り、品目ごとに分類。保存前に内容を直せる
- **カード明細の取り込み**: CSVの列をAIが推定。登録済みの明細は自動で除外
- **履歴**: 月ごとの一覧と、店名・商品名・タグでの検索
- **統計**: カテゴリ別、店・支払い先別の集計
- **AIチャット**: 「今月の食費はいくら？」のような質問に、記録したデータから回答

![月ごとの支出をカテゴリ別と店別に表示する統計画面](docs/images/stats.png)

| 履歴 | 統計 | AIチャット |
|:---:|:---:|:---:|
| <img src="docs/images/mobile-history.png" width="240" alt="スマートフォンの履歴画面"> | <img src="docs/images/mobile-stats.png" width="240" alt="スマートフォンの統計画面"> | <img src="docs/images/mobile-chat.png" width="240" alt="スマートフォンのAIチャット画面"> |

画像はすべてデモの見本データです。

## 工夫したところ

- **カード払いを二重に数えない**: 同じ買い物がレシートとカード明細の両方に入るため、月ごとに金額を比べ、大きいほうだけを合計に使う（[支出の数え方](docs/spec-spending-totals.md)）
- **AIの使いすぎを防ぐ**: 1日の回数、同時実行数、月の費用の上限をデータベースで管理し、AIを呼ぶ直前に確認する（[AI利用枠の仕様](docs/spec-ai-quota-database.md)）
- **利用者ごとにデータを分離**: PostgreSQLの行単位のアクセス制御（RLS）で、本人のデータだけを読み書きできる
- **登録なしで試せるデモ**: 通信部分をブラウザ内の処理に差し替え、本番と同じ画面をデータベースやAIに接続せずに動かす

## 技術構成

| 領域 | 使用技術 |
|------|----------|
| フロントエンド | React 19 / TypeScript / Vite / Tailwind CSS |
| バックエンド | Python / FastAPI |
| データベース・認証 | Supabase（PostgreSQL、Googleログイン） |
| AI | Google Gemini |
| 本番環境 | Docker / Nginx / VPS |
| CI/CD | GitHub Actions |

```mermaid
flowchart LR
    Browser["ブラウザ<br>React"] -->|/api| API["FastAPI"]
    Browser -->|ログイン・一部のデータ| DB[("Supabase")]
    API --> DB
    API -->|読み取り・分類・回答| Gemini["Gemini"]
```

## リポジトリの構成

| パス | 内容 |
|------|------|
| [`frontend/`](frontend) | 画面（React） |
| [`backend/`](backend) | API（FastAPI） |
| [`docs/`](docs/README.md) | 仕様と設計の文書 |
| [`DESIGN.md`](DESIGN.md) | デザイン方針 |

開発環境の起動方法と環境変数は[プロジェクト概要](docs/project-overview.md#7-環境起動)にあります。起動には専用のSupabaseプロジェクトが必要なため、動作を見るだけならデモをご利用ください。

## 関連リポジトリ

- [price-memo](https://github.com/nakakonakako/price-memo): 商品の単価を店ごとに比べる買い物メモアプリ
- [shared-supabase-db](https://github.com/nakakonakako/shared-supabase-db): 2つのアプリで共有するデータベースの定義
