# No.362：forceInvalidate時の安全停止と候補draft失敗時の既存指示維持

日付：2026-12-15  
対象：`integrated-simulator.html`、`integrated-global-movement-worker.js`、`tests/browser/no355-formation-workflow.spec.mjs`  
区分：M4移動予約の安全停止契約／M1ブラウザ統合ハーネス

## 目的

通常の候補draft予約失敗と、兵種／将軍／移動パラメータ変更に伴う `forceInvalidate=true` の再予約失敗を区別し、既存の移動指示を維持するべき場面と、安全のため停止するべき場面が混同されないことを確認する。

## 状態契約

| 状況 | forceInvalidate | 既存schedule | 期待する結果 |
|---|---:|---|---|
| 新規draftがno-safe-order | false | active | 既存scheduleをactiveのまま維持し、statusをcandidate-blockedにする。draftは編集可能 |
| 新規draftのWorker onerror | false | active | 既存scheduleを維持し、draftを編集可能なまま残す |
| 既存routeのパラメータ再予約がno-safe-order | true | active | 既存routeを停止し、scheduleをblockedにする |
| 既存routeのパラメータ再予約でWorker onerror | true | active | 既存routeを停止し、reason=worker-errorでblockedにする |
| 既存routeのパラメータ再予約でWorker生成失敗 | true | active | 既存routeを停止し、reason=worker-unavailableでblockedにする |

## 変更

製品ロジックの変更はなし。ブラウザ統合ハーネスのfake Workerを拡張し、Worker constructor例外を再現できるようにした。

## 追加したブラウザシナリオ

- 候補draftのno-safe-orderは既存scheduleを維持する。
- 候補draftのWorker onerrorも既存scheduleとdraftを維持する。
- forceInvalidate=trueのno-safe-orderは既存scheduleを停止する。
- forceInvalidate=trueのWorker onerrorはreason=worker-errorで停止する。
- forceInvalidate=trueのWorker constructor例外はreason=worker-unavailableで停止し、pendingを残さない。
- 古いWorkerの遅延onerrorは新しいpendingを解除しない（No.361から継続）。

## 検証結果

- 統合HTML inline script全体：V8構文コンパイル PASS。
- Worker script全体：V8構文コンパイル PASS。
- Playwrightハーネス：top-level awaitを含む非同期関数として構文コンパイル PASS。
- source audit：候補draft失敗時の `keepExisting` 条件、forceInvalidate分岐、onerror、constructor catch、task ID照合を確認。
- 実Chromium E2E／実Worker通信：未実施。上記ケースは実行用ハーネスへ追加したもので、実行済みPASSではない。

## 判断

通常の候補draft失敗では以前の有効な指示を守り、パラメータ変更で前提条件が変わった再予約失敗では古い指示を安全停止する、という契約が製品コード上で分離されている。追加の製品コード修正は不要。

## 次工程

No.363では、再予約が成功した場合に、変更後のmoveSpeed／turnSpeed／troopType／general条件がWorker入力へ正しく反映され、旧予約のdelayやdurationを引き継がないことを監査する。
