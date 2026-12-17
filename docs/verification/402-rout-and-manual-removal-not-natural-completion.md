# No.402：敗走・手動解除を自然完了と誤判定しない

日付：2026-12-17

## 目的

移動schedule中の最終routeが敗走または手動解除で無効になったとき、自然完了（complete）と誤判定せず、原因に応じたinterrupted状態へ収束することを確認する。

## 検証ケース

### A. 最終routeの部隊が敗走

1. Bのみrouteを持つscheduleを作成し、Worker successでscheduled状態にする。
2. Bをrouted=trueにし、updateGlobalMovementSchedule()を実行。
3. routed状態の変化を検知し、routeなしの再予約要求となる。
4. 空Workerを生成せず、scheduleをinterrupted／rout-no-valid-routesへ収束させる。

### B. 最終routeを手動解除

1. Bのみrouteを持つscheduleを作成し、Worker successでscheduled状態にする。
2. Bのrouteをnullにする。routeCompletedAtはnullのまま。
3. updateGlobalMovementSchedule()を実行。
4. 空Workerを生成せず、scheduleをinterrupted／route-removedへ収束させる。

## 合格条件

- A：active=false、status=interrupted、reason=rout-no-valid-routes。
- B：active=false、status=interrupted、reason=route-removed。
- 両ケースともcompletedAtを設定しない。
- interruptedAtは有限値。
- pending=null、Workerは初回の1つだけ。
- 敗走ケースはrouted=true、routeCompletedAt=null。
- 手動解除ケースはrouted=false、routeCompletedAt=null。

## 結果

No.355 browser workflow harnessへ2ケース・22 assertionを追加。

製品コード変更なし。既存のroutedFlags差分検知とrouteCompletedAtによる自然完了判定で、敗走・手動解除を完了と区別できることを回帰テスト化した。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
