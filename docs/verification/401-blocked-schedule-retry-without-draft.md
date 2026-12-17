# No.401：blocked状態からのdraftなし再予約と全route解除

日付：2026-12-17

## 目的

No.400までのblocked状態から、draftを伴わず既存routeだけで再予約する経路と、全routeが解除された場合のschedule整理を確認する。

## 検証ケース

### A. 既存routeだけで再予約

1. Bのrouteを予約し、初回Workerを失敗させる。
2. scheduleがblocked／worker-errorとなり、BのglobalStartAtがInfinityになることを確認。
3. draftを作らずrequestGlobalMoveSchedule()を再実行。
4. B-onlyの新Workerへsuccessを返す。
5. 新しいscheduleがscheduled／activeとなり、BのglobalStartAtが新scheduleのstartElapsed以上の有限値になることを確認。

### B. 全route解除後の予約解除

1. Bのrouteを予約し、Worker失敗でblocked状態にする。
2. Bのrouteをnullにする。
3. draftなしでrequestGlobalMoveSchedule()を呼び出す。
4. Workerを追加生成せず、pendingなし・schedule=nullへ整理されることを確認。

## 合格条件

- A：draftなしでも既存routeから再予約できる。
- A：新scheduleはB-onlyであり、旧worker-error／terminal metadataを引き継がない。
- A：routeのglobalStartAtは有限値となり、新scheduleのstartElapsed以降。
- B：routeが全てなくなった場合、空のWorkerを生成しない。
- B：requestはfalseを返し、pendingとdraftはnull、scheduleもnullになる。

## 結果

No.355 browser workflow harnessへ2ケース・24 assertionを追加。

製品コード変更なし。既存のrequestGlobalMoveSchedule()の「routeなし」分岐がblocked scheduleを解除し、既存routeありの場合は通常の新規予約として処理することを確認するテストを追加した。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
