# No.407：blocked復帰後のC-only route時間進行・自然完了

日付：2026-12-17

## 目的

No.406でblocked状態から再予約したC-only scheduleが、Worker success直後のscheduled状態に留まるだけでなく、シミュレーション時間の進行に伴って実際に移動し、到着markerとschedule完了状態まで整合して遷移することを確認する。再予約前のpaused／running状態も確認する。

## 追加した回帰ケース

### No.407A：worker-errorからpaused状態で復帰

- A・B・Cの初回scheduleを作成し、A・Bを敗走させてC-only再計画へ移行
- 最新C-only Workerをonerrorにしてblocked／worker-errorへ遷移
- paused状態のままC-only再予約を成功させる
- success後もpausedを維持し、stepを10回呼んでもelapsed・routeCompletedAt・schedule activeが変化しないことを検査
- runningへ切り替えて固定tickを進め、Cの座標が移動することを検査
- C routeがnull、routed=false、routeCompletedAtが有限値かつschedule.startElapsed以降となり、scheduleがcomplete／active=false／completedAt有限値へ自然完了することを検査

### No.407B：no-safe-orderからrunning状態で復帰

- A敗走・B手動route解除後、C-only Workerをno-safe-orderで失敗させる
- blocked状態から再予約する直前にrunningへ切り替え、再予約成功後もrunningが復元されることを検査
- 固定tickを進め、Cの物理移動・route消失・routeCompletedAt設定・schedule自然完了を検査
- routeCompletedAtがschedule.startElapsed以降であることを検査

## 変更・検査結果

- No.355 browser workflow harnessへ2ケース・37 assertionを追加
- 製品コード変更なし。既存のrunning状態引継ぎ、moveBlueの移動／settling、routeCompletedAt、updateGlobalMovementScheduleの自然完了判定を回帰対象化
- HTML inline script構文：PASS
- Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施（本記録はテストケース追加と構文検査まで。37 assertionの実行PASSを意味しない）

## 次の検証

No.408では、自然完了したC-only scheduleの後に新しいrouteを確定した場合、前scheduleのcompletedAt／routeCompletedAt／routeIdsが新scheduleへ混入せず、新しい時間基準で移動を開始できることを確認する。
