# M1：統合ブラウザE2E実行環境の準備記録（2026-12-14）

## 目的

統合シミュレーター本体を、同一commitのHTMLとWorkerを使ってChromiumで検査するための再現可能な実行手順を追加する。

## 今回追加したもの

- scripts/run-integrated-e2e.py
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

pip install playwright の後、ChromiumがPlaywright管理下にない場合は playwright install chromium を実行する。

    python scripts/run-integrated-e2e.py

システムChromiumを使う場合：

    CHROMIUM_PATH=/usr/bin/chromium python scripts/run-integrated-e2e.py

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
