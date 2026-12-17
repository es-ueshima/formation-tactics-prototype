# M1：統合ブラウザE2E実行環境の準備記録（2026-12-14）

## 目的

統合シミュレーター本体を、同一commitのHTMLとWorkerを使ってChromiumで検査するための再現可能な実行手順を追加する。

## 今回追加したもの

- scripts/run-integrated-e2e.py（旧Python版。現在はNode.js版へ移行済み。履歴・比較用に残置）
- scripts/run-integrated-e2e.mjs（現行Node.js版）
  - リポジトリrootをlocalhostで配信し、Workerを同一originで読み込む。
  - ChromiumをPlaywrightから起動する。
  - 統合HTMLの読み込み、Canvas寸法、プレイ／開発UI切替を確認する。
  - Canvas Pointerによる移動経路作成・既存経路の任意点編集と置換、移動Worker生成、予約結果を確認する。統合HTMLの味方誤射slot回帰（12項目）、突破回廊（10項目）、敵突破通過（5項目）、実update(dt)突破移動（4項目）、既存敵AI突破（9項目）、接触から敗走までの戦闘フロー（6項目）も実行する。
  - 固定tick時計の進行・停止、状態契約Worker・全軍再編Workerの生成と応答状態を確認する。
  - No.281（17項目）・No.282（4項目）の既存ブラウザテストページを実行する。
  - 狭いviewport、pageerror、console.error、失敗リクエストを記録する。
  - artifacts/browser-e2e/latest-report.json と最終画面画像を出力する。

## 実行方法

リポジトリをcloneした環境で、rootディレクトリから実行する。

## 実行方法（Node.jsに一本化）

ゲーム本体の実行にNode.jsやPythonは不要。ここで必要なのは、開発者が実Chromiumの自動テストを動かす場合のテスト用ランタイムだけである。Python版ランナーはNode.js版へ移植し、通常の実行経路から外した。

必要環境：
- Node.js 20以上
- npm
- PlaywrightがChromiumを取得するための初回インターネット接続

Git Bashまたはターミナルでリポジトリrootから次の1コマンドを実行する。

    node scripts/run-phase1-e2e.mjs

このランナーはPlaywrightの導入、Chromiumの導入、No.355 Nodeハーネス、統合Chromium E2Eを順に実行する。PythonとPowerShellは不要。各工程のログは `artifacts/phase1/`、統合ランナーのJSON・スクリーンショットは `artifacts/browser-e2e/` に出力する。

PowerShellから実行したい場合は、互換用ラッパーも利用できる。

    powershell -ExecutionPolicy Bypass -File scripts/run-phase1-e2e.ps1

統合E2EのNode.js版は `scripts/run-integrated-e2e.mjs`。旧Python版 `scripts/run-integrated-e2e.py` は移行期間中の旧実装として残しているが、通常の手順では使用しない。

Actionsは使わない。実行対象はcheckoutしたローカルmainのファイルであり、HTMLとWorkerの相対URLをlocalhostで配信する。

## 今回の実行結果と制約

この作業環境では、/usr/bin/chromium とPython Playwrightの存在は確認できた。しかし、Chromiumの file:// および http://127.0.0.1 へのページ遷移が net::ERR_BLOCKED_BY_ADMINISTRATOR で拒否された。GitHubへの通常のgit cloneもDNS解決不可だった。

その後、Playwrightのpage.set_contentを使うとChromium内でHTMLを実行できることを確認した。GitHub mainのNo.299-pointer-chromium-harness.html（blob SHA: 04847192bb61bc98da0b8a935d0a2d7c02d929b3）と同一内容を読み込んだPointer fixtureでは、ドラッグ経路作成・既存経路編集・pointercancelの3項目が3/3 PASS、pageerror 0件だった。結果は docs/verification/data/no299-pointer-fixture-chromium-2026-12-14.json に保存した。

ただし、この3/3は**独立したPointer fixtureのみ**の結果であり、統合HTMLのCanvasハンドラや3つの製品Workerを実行したものではない。したがって、**統合HTMLのChromium E2E、No.281・282のブラウザ実行、製品Canvas Pointer・Workerの実動作は未実施であり、PASSとは扱わない。** file://およびlocalhostのページ遷移制限は継続している。

## 実行ランナーの判定範囲

- このランナーは統合HTMLと実Workerを使う自動ブラウザ試験であり、人間による初見プレイテストではない。
- 移動経路のテストは現在の初期配置Aの前列slotを起点とする。初期配置やCanvas寸法を変更した場合は座標の再確認が必要。
- 再編Workerは、成功または安全経路なしの終端状態を確認する。安全経路なし自体をアプリ全体のE2E成功とは扱わず、ログで理由を確認する。
- 10分の試合終了、勝敗・敗走までの完全通し試験は次のM1拡張項目として残す。

## 状態

- [x] 同一originのローカルHTTP配信を行うPlaywrightランナーを追加
- [x] テスト対象・Worker・結果ログの記録項目を定義
- [ ] この環境で統合HTMLをChromium実行
- [ ] No.281 17項目の実ブラウザ実行
- [ ] No.282 4項目の実ブラウザ実行
- [ ] Pointer・移動Worker・再編Workerの統合実行
- [ ] 10分戦闘・勝敗までのE2E

次の作業は、ブラウザ遷移が許可された環境でこのランナーを実行し、最初の実測ログを取得すること。


## 2026-12-17：フェーズ1の実行環境再調査

- GitHub連携のGit Trees APIでmainの再帰treeを取得できることを確認した。対象は789ファイル、treeのtruncatedはfalse。したがって、リポジトリの閲覧・個別テキストファイルの取得は可能。
- 統合HTML、3つのWorker、No.355 Playwrightハーネス、Python E2Eランナー、No.281/282のHTMLがmain上に存在することを確認した。
- 一方、GitHub連携の取得結果をこの作業コンテナのファイルシステムへ直接展開する機能は確認できていない。コンテナからのraw.githubusercontent.com取得も、URLの閲覧条件で失敗した。通常のcloneがDNS解決できない既存制約も解消していない。
- 実行環境として使えるリモートブラウザ／シェル／Codespaces操作ツールも、利用可能ツール一覧からは確認できなかった。GitHub Actionsは既定方針どおり使用しない。
- 追加のソース確認で、統合HTML内のrunBreakthroughCorridorTests()は10ケース、E2Eランナーも10/10を期待していることを確認した。本文の「9項目」は記載誤りのため、この記録で訂正した。

**判定：フェーズ1は未完了。** GitHubリポジトリへのアクセスは成立しているが、同一commitのソース一式を実行環境へ配置する経路がまだ確立していない。次は、GitHub APIからの個別ファイル取得をコンテナへ受け渡す方法、またはユーザー側で実行できる最小手順のどちらかを、既存方針を変えずに詰める。構文・ソース確認を実ブラウザE2Eの代わりにPASS扱いしない。

## 2026-12-17：実行ログの判定性を改善

- Windows一括実行スクリプト `scripts/run-phase1-e2e.ps1` を更新し、Node/Pythonそれぞれの依存導入、Chromium導入、テスト実行を個別の `RUN / PASS / FAIL` として `artifacts/phase1/summary.txt` に記録するようにした。
- 各工程の詳細出力は従来どおり個別ログに保存する。片方の系統が失敗しても、もう片方の系統は続けて実行し、最終終了コードで全体の失敗を返す。
- PowerShell関数内のログ出力が戻り値に混ざらないよう、表示パイプラインを `Out-Host` で終端する形に修正した。
- mainブランチの存在ブランチは `main` のみで、別の実行用ブランチはないことを確認した。ActionsおよびPagesのAPI情報はこの連携経由では取得できず、実行経路が増えたとは判定しない。

**注意：** この更新はスクリプトのソース改善であり、Windows PowerShell上での実行確認ではない。統合Chromium E2Eは引き続き未実施。

## 実行結果をこちらへ戻す場合

一括スクリプト実行後、まず次のファイルを共有すれば判定できる。全部のログをまとめて送る必要はない。

1. `artifacts/phase1/summary.txt` — 各工程の開始・成否・全体結果
2. `artifacts/phase1/no355.log` — No.355移動・陣形操作ハーネスの詳細
3. `artifacts/phase1/integrated-e2e.log` — 統合Chromium E2Eの標準出力
4. `artifacts/browser-e2e/latest-report.json` — 統合E2Eの個別PASS/FAIL、commit SHA、console/pageerror、Worker URL
5. `artifacts/browser-e2e/integrated-simulator-final.png` — 最終画面の証跡（生成された場合）

`summary.txt` が途中で終わっている場合は、失敗した工程に対応する `node-install.log` / `browser-install.log` も必要になる。実行時のGit commit SHAが現在のmainと一致しているかを最初に照合し、一致しなければその結果を現行mainのPASSとして扱わない。


## 2026-12-17：Node.jsのみの実行経路へ統一

Windows実行時にNode.js 16とMicrosoft StoreのPython実行エイリアスが原因で、テスト開始前に失敗した。ゲーム本体にはどちらも不要であり、テストランナーの都合で二重のランタイムを要求していた構成を改めた。

- `scripts/run-integrated-e2e.mjs` を追加し、旧Pythonランナーのブラウザ検査をNode.js Playwrightへ移植。
- `scripts/run-phase1-e2e.mjs` を追加。Node.jsのバージョン確認、Playwright/Chromium導入、No.355ハーネス、統合E2Eを一つのコマンドで実行する。
- `scripts/run-phase1-e2e.ps1` はNode.jsランナーを呼び出すだけの互換ラッパーに変更。Pythonの探索・インストールを廃止。
- 実行ログは従来どおり `artifacts/phase1/` と `artifacts/browser-e2e/` に保存する。

- No.355ハーネス内の `page.waitForFunction` 2か所で、timeoutオプションが第2引数に渡されていたため、第2引数を `null`、第3引数をtimeout設定とする正しいPlaywright API呼び出しへ修正した。

**必要なのは自動ブラウザ検証用のNode.js 20以上のみ。** ゲーム本体とプレイヤー環境にNode.js/Pythonを要求する変更ではない。なお、新しいNode.js統合ランナーは追加した段階であり、実Chromiumでの実行成功はまだ確認していない。
