# No.361：移動Workerの失敗・エラー・古いエラー応答の整合性

日付：2026-12-15  
対象：`integrated-simulator.html`、`integrated-global-movement-worker.js`、`tests/browser/no355-formation-workflow.spec.mjs`  
区分：M4移動予約の結果整合性／M1ブラウザ統合ハーネス

## 目的

Workerの成功だけでなく、no-safe-order、Worker実行時エラー、Worker生成失敗、古いWorkerからの遅延応答が発生した場合に、既存の有効な移動予約・未確定draft・再生状態が壊れないことを確認する。

## 監査結果

- Worker応答はpending task ID、現在のglobalMoveTaskId、応答taskIdを照合してから状態を更新する。
- no-safe-order時、候補draftがあり既存scheduleがactiveかつforceInvalidateでなければ、既存scheduleをcandidate-blockedとして維持する。
- 候補draftのWorker onerrorでも、同じ条件なら既存scheduleを維持し、draftを残す。
- 古いWorkerのonerrorはtask ID照合で無視される。
- Worker生成失敗のcatchはpendingを解除し、draftを残す。既存routeの再予約失敗など、forceInvalidate条件に応じた安全停止処理も存在する。
- 現時点で製品ロジックの追加変更は不要と判断。テスト用fake Workerにfail()を追加し、エラー経路をブラウザハーネスで再現可能にした。

## 追加したブラウザシナリオ

1. 既存の有効scheduleがある状態で新しいrouteDraftを予約し、Workerがno-safe-orderを返す。pending解除、既存schedule active維持、routeIds維持、draft保持を確認。
2. 同じ候補draftのWorkerがonerrorになる。既存schedule維持とdraft保持を確認。
3. 候補draft取消後、既存routeを再予約。続けてWorker予約を2回発行し、先行Workerの遅延onerrorが最新pendingを解除しないことを確認。最新Worker成功後にpendingが解除されることを確認。

## 検証結果

- 統合HTML inline script全体：V8構文コンパイル PASS。
- Worker script全体：V8構文コンパイル PASS。
- Playwrightハーネス：top-level awaitを含む非同期関数として構文コンパイル PASS。
- source audit：no-safe-order分岐、候補draftの既存schedule維持、Worker onerror、Worker生成catch、task ID照合を確認。
- 実Chromium E2E／実Worker通信：未実施。今回追加したケースはブラウザ実行用ハーネスに追加したものであり、実行済みPASSではない。

## 残課題

- 実ChromiumでNo.355〜361の統合シナリオを通す。
- 実Workerでno-safe-order、route-too-long、invalid-unit-state、Worker errorを再現する。
- forceInvalidate=trueの予約失敗／Worker errorが、既存routeを安全停止させる分岐をブラウザで確認する。

## 次工程

No.362では、forceInvalidateの有無による成功・失敗・エラー時の差を重点監査し、兵種／将軍変更で再予約に失敗した際の安全停止と、通常の候補draft失敗時の既存指示維持が混同されないことを検証する。
