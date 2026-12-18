# E2E実行障害の洗い出し・外部調査・対策案（2026-12-17）

- 対象：`main`
- 調査時点のHEAD：`defda094f8c1b232af3449802df680243f5b375c`
- 対象：`scripts/run-phase1-e2e.mjs`、`scripts/run-integrated-e2e.mjs`、`tests/browser/no355-formation-workflow.spec.mjs`、統合HTMLとWorker群
- 目的：最新コードの実Chromium E2Eを再現可能に実行し、失敗箇所を証跡付きで特定する。調査・関数テストをE2E完了の代替にしない。

## 1. 結論

現状の主な障害はゲームロジック以前に、**実行環境とリポジトリの間にある断絶、およびテスト環境の再現性不足**である。

- リポジトリには実Chromium E2Eランナーとテストが存在する。
- ユーザーのWindows環境ではNode.js 26とPlaywright/Chromiumの導入、Chromium起動まで到達した履歴がある。したがって「Windowsで実行不能」とは言えない。
- 一方、今回のアシスタント実行環境はGitHub連携でファイルを読むことはできるが、作業コンテナにリポジトリを配置できない。コンテナからGitHubへのDNS解決も失敗する。Node用Playwrightも未導入である。
- さらに、現行ランナーはPlaywrightのバージョンを固定せず、Node.js要件の記載も現行Playwrightの要件とずれている。実行環境が変わると同じテストでも条件が変わり得る。
- 現行の統合E2Eは重要な統合スモークテストだが、開始から勝敗までの一試合全体を通すテストではない。

従って、まず実行環境の確立とランナーの再現性を直し、その後にNo.355と統合E2Eを最新HEADで実行する。これらが通った後に、別途「開始から勝利／敗北まで」の試合E2Eを作る。

## 2. 現行リポジトリの事実確認

調査対象HEADは `defda094f8c1b232af3449802df680243f5b375c`。Git Trees APIで803項目を取得し、treeのtruncatedはfalse。

### 現行実行経路

`node scripts/run-phase1-e2e.mjs` は次の順で処理する。

1. Nodeバージョン確認
2. formation-layout-regression（Node単体）
3. route-polyline-regression（Node単体）
4. `npm install --no-save --package-lock=false playwright`
5. `npx playwright install chromium`
6. No.355ブラウザ操作ハーネス
7. 統合Chromium E2E

統合E2EはローカルHTTPサーバーを起動し、`integrated-simulator.html` と同一originのWorkerを読み込む。Canvas操作、移動経路の作成・編集、時計、状態契約Worker、再編Worker、No.281/282、狭い画面、console/pageerror、失敗リクエストを確認する。

### 検出した問題点

| 優先度 | 問題 | 根拠・影響 |
|---|---|---|
| P0 | アシスタント実行環境にリポジトリを展開できない | GitHub連携はファイル取得可能だが、コンテナにはcheckoutがない。コンテナから `raw.githubusercontent.com` へのcurlはDNS解決失敗。現行コードをそのままブラウザに読み込ませられない。 |
| P0 | 実行場所が分離している | コンテナにはNode.js 22.16.0、npm 10.9.2、Python Playwright 1.57.0、Chromium 144.0.7559.96がある一方、Node用Playwrightは未導入。Python版Playwrightは既存Nodeハーネスを直接実行する代替にはならない。 |
| P1 | Playwrightバージョンが未固定 | package.json/package-lock.jsonがリポジトリに存在せず、ランナーは `playwright` のlatestを毎回解決する。Playwrightと対応ブラウザの組み合わせが時期により変わり、結果を再現しにくい。 |
| P1 | Node要件の記載が古い | ランナーはNode.js 20以上と判定するが、Playwright 1.66の公式リリースノートはNode.js 20のテストを終了し、22/24/26を要件としている。Node 20を許可する表示は不正確。 |
| P1 | 単体テスト失敗でブラウザE2Eが起動しない | 先行するNode単体テストが失敗すると、Playwright導入・Chromium・No.355・統合E2Eまでスキップされる。どの層で失敗したかの切り分けを妨げる。 |
| P1 | No.355と統合E2Eの起動条件が不統一 | 統合E2Eは `CHROMIUM_PATH` を受け付けるが、No.355は `chromium.launch({headless:true})` 固定。実行環境のブラウザ指定を共有できない。 |
| P1 | 「一試合E2E」がまだ存在しない | 統合E2Eは複数の埋め込み回帰、Canvas経路、Worker、時計等を確認するが、配置から接敵・戦闘・勝敗までを一試合で通していない。フェーズ3/5の完了条件は未達。 |
| P2 | No.355の失敗証跡が不足 | No.355はpageerrorを記録するが、console.error、失敗リクエスト、スクリーンショット、Playwright traceの保存が統合E2Eほど整っていない。失敗原因の再現・診断に余計な往復が発生する。 |
| P2 | 依存導入とテスト実行が一つのコマンドに密結合 | 既に導入済みでも依存解決・ブラウザ導入を毎回試みる。初回セットアップと通常の再実行を分けた方が、ネットワーク問題とテスト失敗を分離できる。 |

## 3. 実行環境の実測

今回の作業コンテナで確認した値：

- Node.js：v22.16.0
- npm：10.9.2
- Node用 `playwright`：未導入
- Python用 `playwright`：1.57.0
- システムChromium：144.0.7559.96
- `raw.githubusercontent.com`：DNS解決不可

Python Playwright 1.57.0が管理する既定Chromiumは143.0.7499.4であり、システムChromium 144とは同一ビルドではない。Playwright公式は、対応ブラウザのバイナリがPlaywrightのバージョンに結び付くこと、外部の実行ファイル指定は注意して使うことを説明している。したがって、システムChromiumを使う場合は診断用の代替とし、正式なPASS判定は固定したPlaywrightが取得する対応Chromiumで行う。

過去のユーザー環境ではNode.js 26.15.0でPlaywright/Chromium導入後にChromium起動まで成功している。現時点で必要なのは、同じ環境で最新HEADの全テストを再実行し、結果を回収する経路である。

## 4. 外部調査で確認した公式情報

1. Playwright公式 Installation / System requirements  
   https://playwright.dev/docs/intro  
   現行PlaywrightのNode要件、インストール、テスト実行、HTMLレポートの説明。

2. Playwright公式 Release notes  
   https://playwright.dev/docs/release-notes  
   Version 1.66のリリースノートに「Node.js 20のテストを終了。22/24/26を使用」と明記。

3. Playwright公式 Browsers  
   https://playwright.dev/docs/browsers  
   Playwright各バージョンは対応するブラウザバイナリを必要とし、Playwright更新後はブラウザの再インストールが必要になり得る。外部Chrome/Chromium実行ファイルの使用には注意が必要。

4. Playwright公式 Trace Viewer  
   https://playwright.dev/docs/trace-viewer  
   traceには操作履歴、DOM snapshot、スクリーンショット、ログ、ネットワーク情報が記録され、失敗原因の調査に使える。Playwright Testを使わない場合もBrowserContext tracing APIを利用できる。

5. Playwright公式 Web server  
   https://playwright.dev/docs/test-webserver  
   テスト開始前にローカルサーバーを起動し、URLの応答を待つ方式を公式に提供している。現行の独自HTTPサーバー方式も成立するが、起動・待機・終了の責務を明確にする参考になる。

6. npm公式 npm ci / package-lock  
   https://docs.npmjs.com/cli/commands/npm-ci/  
   https://docs.npmjs.com/cli/configuring-npm/package-lock-json  
   lockfileとpackage manifestを使うことで、同じ依存ツリーを再現できる。現行のlatest解決＋lockfile無効化はこの利点を捨てている。

7. GitHub公式 Pages  
   https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site  
   Pagesは静的配信であり、Node/PythonのローカルHTTPサーバーやテストランナーを実行する場所ではない。Pages上のゲームを公開確認する用途と、ローカルでWorkerを含む自動E2Eを走らせる用途は分ける。

8. BrowserStack Local Testing  
   https://www.browserstack.com/docs/automate/playwright/local-testing/introduction  
   外部クラウドブラウザからlocalhost等へ接続する選択肢はあるが、アカウント・認証情報・外部サービスへの依存が増える。現時点の第一選択にはしない。

## 5. 対策案と実施順

### A. まずランナーの再現性を確立

- Playwrightを固定バージョンにする。調査時点のstableは1.66.0。
- Node.js要件を22以上に修正する（ユーザーのNode 26は範囲内）。
- package.json/package-lock.jsonを追加し、可能なら `npm ci` で固定インストールする。
- 初回セットアップと通常のE2E再実行を分離する。通常実行では依存導入・ブラウザダウンロードを行わず、未導入なら理由を明示して停止する。
- No.355と統合E2Eで同じブラウザ選択設定を使う。
- 先行する単体テストが失敗しても、可能なブラウザE2Eは独立して実行し、結果を個別に残す。

### B. 失敗の証跡を統一

各実行に以下を必ず残す。

- commit SHA、Node/npm/Playwright/Chromiumの各バージョン
- suiteごとのPASS/FAILと個別チェック
- console.error、pageerror、requestfailed、Worker URL
- 失敗時スクリーンショットとPlaywright trace
- 実行開始・終了時刻と終了コード

これにより、ユーザー側のログを受け取る場合も、巨大な全ログではなくsummaryと失敗traceを中心に判定できる。

### C. E2Eを三層に分ける

1. **操作E2E（No.355）**：陣形作成・編集、移動線、部隊切替、予約、Worker競合。
2. **統合E2E（現行run-integrated-e2e）**：Canvas、実Worker、戦闘回帰、slot HP、時計、画面幅、console/network。
3. **一試合E2E（新設が必要）**：初期状態から配置、移動、接敵、損耗、突破または阻止、敗走、勝敗表示までを同一ブラウザ試合で実行。

各層は別々にPASS/FAILを記録し、上位層の成功を下位層の成功で代用しない。

### D. 実行場所の選択

- **第一候補：既にChromium起動に成功したユーザーWindows環境**。新しいクラウド契約やGitHub Actionsは不要。ただし、実行手順と証跡回収を整え、ユーザーに何度も試行錯誤させない。
- **アシスタント作業コンテナ：現時点では不可**。GitHubへのDNSがなく、リポジトリを配置できず、Node用Playwrightもない。現状のままでは実ブラウザE2Eを実行したと主張できない。
- **GitHub Codespaces / BrowserStack等：代替候補**。別途環境作成、認証、場合により費用が必要。ユーザーの既存方針と権限を確認せず採用しない。
- GitHub Actionsはユーザー方針により使用しない。

## 6. 直近の実施項目

1. 本監査内容を唯一のロードマップから参照できるようにする。
2. Playwright固定、Node要件、ブラウザ指定、ログ・traceをランナーへ反映する。
3. 最新HEADでNo.355と統合E2Eを実行する。未実行なら未完了と記録する。
4. 両方の結果が安定した後に、一試合E2Eを追加する。
5. α版完了は一試合E2Eで勝利・敗北まで確認するまで宣言しない。

**今回の監査ではゲーム本体のPASS判定を一切増やしていない。** ソース確認と環境実測は、実Chromium E2Eの実行結果ではない。


## 7. 監査後に反映した実行基盤の修正

監査で特定したうち、コードだけで安全に直せるテスト基盤の不備を先に修正した。

- `scripts/run-phase1-e2e.mjs`
  - Playwrightを `1.66.0` に固定。
  - Node.jsの最低要件を20から22へ修正。Node 20を許容して最新Playwrightの起動で失敗する矛盾を除去。
  - 先行するNode単体テストの一方が失敗しても、もう一方を実行する。
  - 依存導入が成功した場合、No.355と統合E2Eを独立して両方実行し、片方の失敗で他方の結果を隠さない。
- `tests/browser/no355-formation-workflow.spec.mjs`
  - 統合E2Eと同様に `CHROMIUM_PATH` を受け付ける。
  - Node/Linuxでのブラウザ起動引数を明示。
  - console.error、失敗リクエストを記録し、失敗時にスクリーンショットとPlaywright traceを保存。
  - NodeとChromiumのバージョンを結果に記録。
- `scripts/run-integrated-e2e.mjs`
  - NodeとChromiumのバージョンをJSONレポートに記録。
- 上記3ファイルは取得した最新ソースをV8で構文コンパイル確認した（importとimport.metaを外した構文確認）。実Node.js上の `node --check` と実Chromium実行はまだ行っていない。

反映コミット：
- `0e0cdd75603a56c28609ef0d462d7afc92b8ad79`（ランナー）
- `dd426f28ce1407ba675c1d210f0aa7cfed46c69a`（No.355診断）
- `0a75855ab2aa67955e91c800d5fb40fa229546f8`（統合レポートの環境情報）
- `6d253d73b2c01552c08c704a2e15726f66646007`（No.355要件表記）

**重要：この修正は実行基盤の整備であり、E2EのPASSを意味しない。** 最新HEADでのNo.355・統合E2Eは、まだ実Chromiumで実行していない。


## 8. 追加対応：統合E2Eの失敗証跡も統一

No.355だけでなく統合E2EにもPlaywright traceを追加した。

- 正常終了時はtraceを停止して通常の診断ファイルを残さない。
- 例外終了時は `integrated-e2e-failure-trace.zip` と `integrated-e2e-failure.png` を保存する。
- ブラウザのバージョンは終了前に取得し、JSONレポートへ記録する。
- No.355も統合E2Eも `CHROMIUM_PATH` を利用できる。

追加コミット：`9c7fa84898c90c5ee84133984c3cee318b64e956`（trace導入）、`5bcb7dc0ac40df6e0549370b1161c165249616e0`（trace正常終了とbrowser versionの確定）。

### 最新ソースの構文検査

GitHubから取得した最新ファイルをV8へ渡して構文コンパイルした結果：

- `scripts/run-phase1-e2e.mjs`：PASS
- `scripts/run-integrated-e2e.mjs`：PASS
- `tests/browser/no355-formation-workflow.spec.mjs`：PASS

これは構文検査であり、Node.js実行・Chromium E2EのPASSではない。

### 実行環境の再確認

コンテナにリポジトリのcheckoutがなく、Node用Playwrightも未導入であることを再確認した。Node.js 22.16.0 / npm 10.9.2は存在するが、GitHubからリポジトリを直接取得する経路は現在の実行環境で利用できない。したがって、この環境内で最新ゲーム一式を使った実Chromium E2Eを走らせることは、現時点ではできない。

最新main：`5bcb7dc0ac40df6e0549370b1161c165249616e0`。


## 9. 2026-12-18：最新main取得から証跡回収までの一括実行

最新HEADでの再実行を何度も手作業で準備しなくて済むよう、Windows PowerShell用の単一ランチャーを追加した。

`scripts/run-phase1-e2e.ps1` は次を順番に行う。

1. GitとNode.js 22以上の存在を確認。
2. 現在のブランチが `main` であること、作業ツリーがcleanであることを確認。条件を満たさない場合は停止し、ブランチ切替・reset・ローカル変更の上書きをしない。
3. `origin/main` をfetchし、`git pull --ff-only` で安全にfast-forward更新。
4. 対象commit SHAとNode.jsバージョンを表示。
5. 既存の `node scripts/run-phase1-e2e.mjs` を実行。
6. 生成された `artifacts/` 配下の結果ディレクトリを `artifacts/e2e-results.zip` にまとめる（テスト失敗時も証跡回収を試みる）。

実行コマンド：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/run-phase1-e2e.ps1
```

反映コミット：
- `88adc2842dde9a45046d414078a206cee56697da`（一括ランチャー）
- `1122301263208654823d6ff94cdc97e1f254f491`（ロードマップの実行手順更新）

この変更で、ユーザー側に必要な操作は「上記コマンドを一度実行し、生成されたZIPを返す」までに集約した。ただし、**このランチャー自体も、最新main上の実Chromium E2Eも、この作業環境からは実行できていない**。GitHubへの書き込み確認とソース内容の確認はできたが、実行成功とは扱わない。GitHub Actionsは使用していない。

最新main（この追記時点）：`1122301263208654823d6ff94cdc97e1f254f491`。


## 10. No.355の静的監査で追加発見した実行時停止要因（2026-12-18）

No.355の後半（No.414A）をブラウザ実行前に再監査し、テストコード内の明確な実行時エラーを発見した。

- `pendingRouteRemoval414` の `page.evaluate` 内で `c` を `const` 宣言した後、`c=api.getUnitRefForTest('C')` と再代入していた。
- このコールバックが実行されると `TypeError: Assignment to constant variable` で停止し、No.414Aの経路再計画シナリオ以降が実行されない。
- `c` を `let` 宣言へ変更した。ゲーム本体コードの変更ではなく、E2Eテストハーネスの修正。
- 修正コミット：`e2152e7b81f444a420c14fea045b5ba82c426658`。

これはソース監査で確定したテストコードの不具合であり、Chromiumでの再実行結果ではない。No.355全体の実行でこの修正が通ること、および後続ケースに別の停止要因がないことは未確認。
