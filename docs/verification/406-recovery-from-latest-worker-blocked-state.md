# No.406：最新Worker失敗後のblocked状態からの再予約復帰

日付：2026-12-17

## 目的

No.405で確認したclean blocked状態から、最後に残ったC routeを再予約し、失敗理由や旧世代情報を引き継がない新しいC-only scheduleとして復帰できることを検証する。

## 検証ケース

### A. worker-errorからの復帰

1. A・B・Cを予約し、初回Worker successでscheduled状態にする。
2. A・Bを順に敗走させ、第3世代C-only Workerを起動。
3. 第3世代Workerをonerrorにし、worker-error blocked状態を作る。
4. 既存routeからscheduleを再要求し、第4世代Workerを起動。
5. 第4世代Worker success後、第2世代Workerから遅延successを返す。
6. 新しいC-only scheduleとCの予約状態が維持されることを確認する。

### B. no-safe-orderからの復帰

1. A・B・Cを予約し、初回Worker successでscheduled状態にする。
2. Aを敗走させ、B・Cの第2世代Workerを起動。
3. B routeを手動解除し、C-onlyの第3世代Workerを起動。
4. 第3世代Workerをno-safe-orderで失敗させる。
5. 既存routeからscheduleを再要求し、第4世代Workerを起動。
6. 第4世代Worker success後、第2世代Workerから遅延errorを返す。
7. 新しいC-only scheduleが維持されることを確認する。

## 合格条件

- blocked状態から既存routeのみで再予約でき、draftを必要としない。
- 第4世代Workerの入力に含まれるrouteはCのみ。
- success後、scheduleはactive=true／status=scheduled／routeIds=['C']。
- reason／completedAt／interruptedAtを引き継がない。
- C routeのglobalStartAtは有限値で、新scheduleのstartElapsed以降。
- C.routeCompletedAt=null、C.routed=false。
- Aは敗走済み、Bは各ケースの敗走／手動解除状態を維持する。
- 第2世代の遅延success／errorが第4世代successを上書きしない。

## 結果

No.355 browser workflow harnessへ2ケース・50 assertionを追加。

製品コード変更なし。既存のblocked schedule再要求とWorker世代IDによるstale応答排除で復帰できることを回帰テスト化した。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
