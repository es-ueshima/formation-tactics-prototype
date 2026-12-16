# No.396：混在終端状態からの最新Worker失敗とblocked収束

## 目的
Aの自然完了・Bの手動経路解除後に残存部隊を再計画する状況で、最新Workerが失敗しても旧scheduleの完了／中断metadataや終了済みrouteを復活させず、安全なblocked状態へ収束することを確認する。

## 検証ケース
1. A/B/Cのrouteを予約・確定後、Aを自然完了（route=null、routeCompletedAtを保持）、Bを手動解除（route=null、routeCompletedAt=null）にする。C-only再計画Workerを起動し、その最新Workerを失敗させる。
2. 同じ混在状態からC-only再計画中にCを解除し、Bへ新routeを追加する。旧C-only Workerのsuccessで最新状態を検出してB-only Workerへ再計画した後、その最新Workerを失敗させる。

## 判定結果
- 両ケースで最新Worker失敗後にpendingが解除され、scheduleは `active=false`／`status='blocked'`／`reason='worker-error'`／空の`routeIds`へ収束。
- 旧scheduleの`completedAt`／`interruptedAt`は継承されず、自然完了Aの`routeCompletedAt`は維持。
- 手動解除済みB／解除済みCはrouteなしのまま。最新B-only計画の失敗時はB routeを保持するが、`globalStartAt=Infinity`として未予約状態にする。
- stale Workerのtask IDは無効化され、最新pendingを変更できない。
- 製品コード変更なし。既存のtask generation guard、movement snapshot比較、onerrorのblocked処理で契約を満たす。

## 回帰テスト
`tests/browser/no355-formation-workflow.spec.mjs`へ2ケース・31 assertionを追加。

## 静的検査
- integrated-simulator.html inline script構文：PASS（1 script）
- integrated-global-movement-worker.js構文：PASS
- Playwright harness構文：PASS
- source contract audit：12/12 PASS

## 未実施
実Chromium E2Eはこの検証では実行していない。上記は構文検査とソース契約監査であり、実ブラウザ実行結果ではない。

## 次工程
No.397では、blocked後にユーザーがrouteを編集・再確定した場合、古いblocked metadataやInfinity開始値を引き継がず、新規scheduleとして正常に復帰できることを確認する。
