import { useEffect } from 'react'
import { ExternalLink as ExternalLinkIcon, ReceiptText } from 'lucide-react'

const ISSUES_URL = 'https://github.com/nakakonakako/receipt-manager/issues'
const CONTACT_EMAIL = 'kotamina2016@gmail.com'

const linkClass =
  'rounded-sm font-bold text-[var(--rm-primary)] underline underline-offset-2 hover:text-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]'

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-3 border-t border-[var(--rm-border-subtle)] py-6">
    <h2 className="text-lg font-bold">{title}</h2>
    {children}
  </section>
)

const List: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="list-disc space-y-2 pl-5">{children}</ul>
)

const ExternalLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
    {children}
  </a>
)

/** 外部サービスの規約など。説明の文に続けず、1行で置く */
const SourceLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm text-[var(--rm-primary)] underline underline-offset-2 hover:text-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
  >
    {children}
    <ExternalLinkIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
  </a>
)

const SERVICES = [
  {
    name: 'Supabase',
    company: 'Supabase, Inc.',
    use: 'ログインとデータの保存に使います。',
    policyUrl: 'https://supabase.com/privacy',
  },
  {
    name: 'Google',
    company: 'Google LLC',
    use: 'ログインとAI機能（Gemini API）に使います。',
    policyUrl: 'https://policies.google.com/privacy?hl=ja',
  },
  {
    name: 'Cloudflare',
    company: 'Cloudflare, Inc.',
    use: 'アプリの配信とアクセス解析（Web Analytics）に使います。アプリとの通信はCloudflareを経由します。',
    policyUrl: 'https://www.cloudflare.com/ja-jp/privacypolicy/',
  },
]

/** ログインなしで開ける公開ページ（/privacy）。データの扱いを変えたら、内容と改定日も直す */
export const PrivacyPolicyPage: React.FC = () => {
  useEffect(() => {
    document.title = 'プライバシーポリシー | AI家計簿'
  }, [])

  return (
    <div className="min-h-dvh bg-[var(--rm-surface)] text-[var(--rm-text-primary)]">
      <header className="border-b border-[var(--rm-border-subtle)]">
        <div className="mx-auto max-w-3xl px-4 py-1.5 sm:px-6">
          <a
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <ReceiptText aria-hidden="true" className="h-6 w-6 text-[var(--rm-primary)]" />
            AI家計簿
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 leading-7 sm:px-6">
        <h1 className="text-2xl font-bold">プライバシーポリシー</h1>
        <p className="py-6">
          「AI家計簿」は、レシートやカード明細を記録し、支出を確認するためのアプリです。このページでは、利用者の情報の扱いを説明します。
        </p>

        <Section title="取得する情報">
          <List>
            <li>Googleアカウントの名前、メールアドレス、プロフィール画像、アカウントの識別子</li>
            <li>レシートの内容（店名、日付、品目、金額、支払い方法、分類など）</li>
            <li>カード明細のCSVから読み込んだ日付、店名、金額と、支払い先の分類、保存した明細の形式</li>
            <li>AIチャットの質問と回答</li>
            <li>AI機能を使った日時と回数、サーバーへの接続記録（IPアドレスなど）</li>
            <li>アクセス解析の情報（見たページ、参照元のサイト、国、ブラウザや端末の種類、表示の速さ）</li>
          </List>
          <p>レシートの画像は読み取りにだけ使い、このアプリのデータベースには保存しません。</p>
        </Section>

        <Section title="利用目的">
          <List>
            <li>ログインと本人の確認</li>
            <li>支出の記録、検索、集計</li>
            <li>レシートの読み取り、品目と支払い先の分類、CSVの列の判定、AIチャットの回答</li>
            <li>不正利用の防止、不具合の調査、問い合わせへの対応</li>
            <li>アクセスの傾向と表示の速さの把握</li>
          </List>
          <p>広告には使いません。広告のサービスも入れていません。</p>
        </Section>

        <Section title="利用する外部サービス">
          <p>次のサービスにデータを送ります。いずれも米国の会社が提供し、データが日本国外で扱われることがあります。</p>
          <ul className="divide-y divide-[var(--rm-border-subtle)] border-y border-[var(--rm-border-subtle)]">
            {SERVICES.map(({ name, company, use, policyUrl }) => (
              <li key={name} className="pb-1 pt-3">
                <h3 className="font-bold">
                  {name}
                  <span className="ml-2 text-sm font-normal text-[var(--rm-text-secondary)]">{company}</span>
                </h3>
                <p>{use}</p>
                <SourceLink href={policyUrl}>{name}のプライバシーポリシー</SourceLink>
              </li>
            ))}
          </ul>
          <h3 className="pt-3 font-bold">Gemini APIに送る内容</h3>
          <p>AI機能を使ったときに、次の内容を送ります。</p>
          <List>
            <li>レシートの読み取り: 選んだ画像</li>
            <li>AIチャット: 質問と、対象にした期間の購入日、品目、店名、金額</li>
            <li>CSVの列の判定: CSVの先頭5行まで</li>
            <li>
              支払い先の分類: カード明細の支払い先の名前（銀行の明細では、振込先などの個人名を含むことがあります）。日付と金額は送りません。
            </li>
          </List>
          <div>
            <p>
              有料版を使っています。Googleの規約では、有料版に送った内容は製品の改善に使われず、不正利用の検知などのために一定期間記録されます。
            </p>
            <SourceLink href="https://ai.google.dev/gemini-api/terms">Gemini APIの規約</SourceLink>
          </div>
          <p>このほか、法令で求められた場合を除き、本人の同意なく第三者にデータを渡しません。</p>
        </Section>

        <Section title="「単価メモ」も使っている方へ">
          <p>
            「<ExternalLink href="https://memo.avantgardechan.com/">単価メモ</ExternalLink>」は、同じ運営者が公開している、商品の単価を記録する別のアプリです。アカウントとデータベースを共有しているため、アカウントを削除すると「単価メモ」のデータも削除されます。AI家計簿だけを使っている方には関係ありません。
          </p>
        </Section>

        <Section title="安全管理">
          <List>
            <li>通信を暗号化しています。</li>
            <li>データベースは、本人のデータだけを読み書きできるように制限しています。</li>
            <li>運営者がデータを見るのは、不具合の調査や問い合わせへの対応に必要な場合だけです。</li>
          </List>
        </Section>

        <Section title="保存期間と削除">
          <p>
            記録したデータは、削除されるまで保存します。レシートとカード明細は、履歴の画面から1件ずつ削除できます。すべてのデータやアカウントは、ログイン後の「データの削除」から削除できます。
          </p>
          <p>
            AI機能を使った日時と回数は、利用の上限と費用を管理するため、削除後も残ります。名前、メールアドレス、記録の内容は含みません。
          </p>
          <p>
            データの開示、訂正、利用停止なども、下のメールアドレスで受け付けます。手数料はかかりません。
          </p>
        </Section>

        <Section title="利用できる年齢">
          <p>Gemini APIの規約により、18歳以上の方を対象にしています。</p>
        </Section>

        <Section title="運営者と連絡先">
          <p>運営者: nakakonakako（個人）。氏名と住所は、請求があれば遅滞なくお答えします。</p>
          <List>
            <li>
              個人情報に関する連絡、苦情:{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className={`${linkClass} break-all`}>
                {CONTACT_EMAIL}
              </a>
            </li>
            <li>
              不具合の報告、機能の要望: <ExternalLink href={ISSUES_URL}>GitHubのIssue</ExternalLink>
              （公開されるため、個人情報は書かないでください）
            </li>
          </List>
        </Section>

        <Section title="改定">
          <p>内容を変えたときは、このページと改定日を更新します。</p>
          <p className="text-[var(--rm-text-secondary)]">制定日: 2026年12月30日、改定日: 2026年12月30日</p>
        </Section>
      </main>
    </div>
  )
}
