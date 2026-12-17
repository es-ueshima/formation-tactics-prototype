# No.403：一部route無効化後の残存route再予約

日付：2026-12-17

## 目的

複数部隊のrouteが予約されている状態で、一部だけが敗走または手動解除された場合、無効routeをscheduleから除外し、残存routeだけを再予約できることを確認する。

## 検証ケース

### A. Aが敗走、Bが残存

1. A・Bのrouteを同時に予約し、Worker successでscheduled状態にする。
2. Aをrouted=trueに変更し、updateGlobalMovementSchedule()を実行。
3. 旧Workerを無効化し、残存Bだけを対象に再予約Workerを起動する。
4. 再予約Worker success後、scheduleがB-onlyでactive／scheduledになることを確認する。
5. Aは敗走状態のまま。Aのrouteオブジェクトが残っていてもscheduleには含めない。

### B. Aのrouteを手動解除、Bが残存

1. A・Bのrouteを同時に予約し、Worker successでscheduled状態にする。
2. A.routeをnullにし、updateGlobalMovementSchedule()を実行。
3. 旧Workerを無効化し、残存Bだけを対象に再予約する。
4. 再予約Worker success後、scheduleがB-onlyでactive／scheduledになることを確認する。
5. Aのrouteはnullのまま。Bのrouteは維持される。

## 合格条件

- どちらのケースも再予約Workerが1つ追加される（初回を含め計2つ）。
- 旧Workerはterminateされる。
- 最終schedule.routeIdsは['B']のみ。
- scheduleはactive=true／status=scheduled。
- 古いreason・completedAtを引き継がない。
- BのglobalStartAtは新schedule.startElapsedと一致する（delay=0のテスト応答）。
- 敗走ケースではA.routed=true、A.routeCompletedAt=null。
- 手動解除ケースではA.route=null、A.routed=false、A.routeCompletedAt=null。

## 結果

No.355 browser workflow harnessへ2ケース・30 assertionを追加。

製品コード変更なし。既存の状態差分検知と再予約処理により、無効routeだけを除外し、残存routeを再スケジュールできることを回帰テスト化した。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
