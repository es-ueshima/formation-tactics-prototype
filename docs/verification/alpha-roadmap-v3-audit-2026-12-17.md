# α版ロードマップ v3：初回現状監査（2026-12-17）

## 監査対象

- 対象：No.365〜414の移動予約・経路編集関連記録（50件）
- 共通テストハーネス：`tests/browser/no355-formation-workflow.spec.mjs`
- 統合対象：`integrated-simulator.html`、`integrated-global-movement-worker.js`
- ブラウザ実行ランナー：`scripts/run-integrated-e2e.py`
- 関連準備記録：`M1-browser-e2e-runner.md`

## 1. 50件のテーマ整理

| 範囲 | 主題 | 監査所見 |
|---|---|---|
| No.365〜373 | 複数部隊の予約、敗走後の再予約、自然完了と中断、到着marker、シナリオ境界 | 移動予約の基本状態と終端状態を整理する系列 |
| No.374〜383 | 移動中の経路編集、draft確定・取消、部隊切替、Worker失敗・起動例外、状態snapshot、古い応答 | 経路編集とWorker非同期処理の競合を扱う系列 |
| No.384〜389 | 再生状態の継承、リサイズ、複数routeの部分終了と再計画 | pause/runningと複数経路の状態を保つ系列 |
| No.390〜409 | 部分再計画後の終端判定、複数世代Worker、blocked状態、再試行・復帰 | scheduleの完了／中断／失敗と再予約を閉じる系列 |
| No.410〜414 | 失敗draft取消、reset、route再描画、移動中route再編集、pending中の状態変化 | 直近の編集操作と状態変化の境界を扱う系列 |

この50件は、別々のゲーム機能を50個追加したものではない。大部分は「複数部隊の移動予約」という一つの機能領域における状態遷移・非同期競合の細分化である。似たケースは多いが、自然完了／敗走／手動解除、Worker success／error、draft保持／取消、running／paused、旧応答／最新応答など、検査している状態の組み合わせは異なる。現時点で単純に削除できる重複と断定しない。今後は個別No.を追加せず、状態遷移表と代表回帰セットにまとめる。

## 2. 実装とテストの区別

- 50件の記録は共通のPlaywrightハーネスへシナリオを追加する形式で蓄積されている。
- 製品コードの修正を含む記録と、既存実装の挙動をテストで固定した記録が混在する。
- 例として、No.369は敗走による中断状態、No.371は自然完了と手動解除の区別、No.380はWorker生成・送信例外時のcleanup、No.409は自然完了後の新route予約失敗時のblocked状態を製品コード側で修正したと明記している。
- 一方、No.365、No.368、No.370、No.373、No.384、No.389、No.412、No.413、No.414などは、該当レポート上で製品コード変更なしと記録され、既存ロジックの回帰ケース追加・監査が中心。
- これは全50件のGit差分を一件ずつ再分類した最終表ではない。コード変更の厳密な一覧は、次回の対象ファイル差分確認時に確定する。

## 3. 検証実績の正確な扱い

No.412は43 assertion、No.413は81 assertion、No.414は49 assertionをPlaywrightハーネスへ追加したと記録されている。ただし、これらのassertionは実Chromium上で実行された結果ではない。

直近のNo.412〜414で確認されているのは次の範囲。

- 統合HTML inline scriptの構文チェック
- Worker scriptの構文チェック
- Playwrightハーネスの構文チェック
- 一部のソース契約・状態遷移の静的監査

**No.412〜414のassertion実行PASS、実Chromium E2E PASSとは扱わない。** No.365〜414全体も、各レポートで記録されたV8実行・ソース監査と、未実施のブラウザ実行を分けて読む必要がある。

## 4. ブラウザ実行基盤の現状

`scripts/run-integrated-e2e.py` は存在し、localhostで統合HTMLとWorkerを同一originから配信し、PlaywrightでCanvas・UI・Worker・戦闘回帰を実行する構成になっている。

しかし、`M1-browser-e2e-runner.md` には、過去の作業環境でChromiumの `file://` および `http://127.0.0.1` 遷移が `net::ERR_BLOCKED_BY_ADMINISTRATOR` で拒否され、GitHub cloneもDNS解決できなかったと記録されている。独立Pointer fixtureの3/3 PASSはあるが、製品Canvas・製品Workerの統合E2Eではない。

今回の監査時の作業用コンテナでは `/usr/bin/chromium` とPython Playwrightは利用可能だったが、Node.js Playwrightは未導入だった。GitHub cloneは `Could not resolve host: github.com` で失敗し、GitHubのIPを指定したHTTPS接続も拒否された。したがって、現時点でこの監査環境からリポジトリをcheckoutしてChromiumランナーを再実行できていない。

## 5. 結論

1. 直近50件は、移動予約機能の状態遷移とWorker競合に集中している。これは基本操作の堅牢性に関係するが、戦闘ループや一試合の完成を直接証明するものではない。
2. No.355ハーネスは大きな回帰シナリオ集になっているが、構文が通ることとテストが実行されたことは別である。
3. 現時点の最大の未確認事項は、統合HTMLを実Chromiumで起動し、Canvas・Pointer・Workerを使ったE2Eを実際に走らせること。
4. 新しいNo.415は作らない。No.365〜414の細分化はここで止め、必要なケースは既存ハーネス内の代表回帰セットへ整理する。
5. フェーズ0の一次棚卸しは完了。全50件の製品コード差分を厳密に一件ずつ分類する作業はα版完成に不要なため保留し、フェーズ1へ進む。

## 次の作業

フェーズ0の残りとして、No.355ハーネスと統合E2Eランナーの実行条件・必要依存・起動方法を確定する。その後フェーズ1で、Chromiumのページ遷移制限を回避できる実行環境を使い、実際のブラウザ実行ログを取得する。
