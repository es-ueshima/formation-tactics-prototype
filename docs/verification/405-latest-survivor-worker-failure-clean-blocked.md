# No.405：最新残存route Worker失敗後のclean blocked収束

日付：2026-12-17

## 目的

複数世代の残存route再予約で、第3世代の最新Worker自体が失敗した場合、古い世代の成功・失敗や過去の完了／中断情報を復活させず、最後の残存routeだけを未予約のままclean blocked状態へ収束させる。

## 検証ケース

### A. 最新Workerのonerror後に旧世代successが到着

1. A・B・Cを予約し、初回Worker successでscheduled状態にする。
2. Aを敗走させ、B・Cの第2世代Workerを起動。
3. Bも敗走させ、Cだけの第3世代Workerを起動。
4. 第3世代Workerをonerrorにする。
5. blocked状態を確認後、第2世代Workerから遅れてsuccessを返す。
6. stale successがblocked状態やCの未予約状態を変更しないことを確認する。

### B. 最新Workerのno-safe-order後に旧世代errorが到着

1. A・B・Cを予約し、初回Worker successでscheduled状態にする。
2. Aを敗走させ、B・Cの第2世代Workerを起動。
3. Bのrouteを手動解除し、Cだけの第3世代Workerを起動。
4. 第3世代Workerからno-safe-orderを返す。
5. blocked状態を確認後、第2世代Workerをerrorにする。
6. stale errorが最新世代のblocked理由を上書きしないことを確認する。

## 合格条件

- 最終Worker失敗後、pending=null。
- schedule.active=false、status=blocked。
- Aはworker-error、Bはno-safe-orderの理由を保持する。
- routeIds=[]で、古いschedule対象を残さない。
- completedAt／interruptedAtを設定しない。
- 最後の残存C routeは維持するが、globalStartAt=Infinityのまま。
- C.routeCompletedAt=null、C.routed=false。
- 旧世代応答後もblocked理由・routeIds・Cの未予約状態が変わらない。
- Aの敗走状態およびBの敗走／手動解除状態を維持する。

## 結果

No.355 browser workflow harnessへ2ケース・45 assertionを追加。

製品コード変更なし。Worker世代IDによるstale応答排除と既存の失敗処理で、最新世代失敗後のclean blocked収束を回帰テスト化した。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
