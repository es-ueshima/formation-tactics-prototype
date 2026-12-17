# No.404：複数世代の残存route再予約競合

日付：2026-12-17

## 目的

A・B・Cの複数route予約中にAが無効化され、B・Cの再予約Workerが実行中にBも無効化された場合、最新世代のWorkerだけがscheduleを確定できることを確認する。

## 検証ケース

### A. A敗走後、Bのrouteを手動解除

1. A・B・Cを予約し、初回Worker successでscheduled状態にする。
2. Aをrouted=trueにし、B・Cだけの第2世代Workerを起動する。
3. 第2世代Workerの応答前にB.route=nullとし、Cだけの第3世代Workerを起動する。
4. 第2世代Workerから遅れてsuccessを返す。
5. stale応答で第3世代pendingやscheduleが変化しないことを確認する。
6. 第3世代Worker successでC-only scheduleを確定する。

### B. A・Bが順に敗走

1. A・B・Cを予約し、初回Worker successでscheduled状態にする。
2. Aをrouted=trueにし、B・Cだけの第2世代Workerを起動する。
3. 第2世代Workerの応答前にBもrouted=trueとし、Cだけの第3世代Workerを起動する。
4. 第2世代Workerから遅れてerrorを返す。
5. stale errorで第3世代pendingやscheduleがblockedへ変化しないことを確認する。
6. 第3世代Worker successでC-only scheduleを確定する。

## 合格条件

- 初回・第2世代・第3世代のWorkerは合計3つ。
- 第2世代Workerは第3世代開始時にterminateされる。
- 第2世代の遅延success／errorは第3世代pendingを上書きしない。
- 最終scheduleはrouteIds=['C']、active=true、status=scheduled。
- 古いreason／completedAtを引き継がない。
- A・Bの無効状態が維持され、Cだけがrouteを保持する。
- C.globalStartAtは新schedule.startElapsedと一致する（delay=0のテスト応答）。

## 結果

No.355 browser workflow harnessへ2ケース・37 assertionを追加。

製品コード変更なし。Worker世代IDと最新状態からの再予約処理で、古いWorkerのsuccess/errorが最新世代へ干渉しないことを回帰テスト化した。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
