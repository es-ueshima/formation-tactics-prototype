# No.368 — 完了後の新規移動予約におけるschedule残留監査

## 判定

**製品コードの変更は不要。** `requestGlobalMoveSchedule()` はWorker成功時に `globalMoveSchedule` を新しいオブジェクトで丸ごと置換している。したがって、前回の `completedAt`／`interruptedAt`／routeIds／遅延／所要時間／終了時刻が新しい予約へ引き継がれる構造ではない。また、有効な経路がない通常リクエストは `globalMoveSchedule=null` として古い完了状態を解除する。

## 追加した検証シナリオ

1. A/Bの予約を成功させ、両routeを消して自然完了にする。
2. 完了済みscheduleに `completedAt` が記録されることを確認。
3. Aだけに新経路を与えて再予約し、statusが `scheduled`、routeIdsが `['A']`、前回の `completedAt`／`interruptedAt` が存在しないことを確認。
4. 新しいdelays／durations／endがWorker応答の値に置換されることを確認。
5. Aのrouteを外しBだけに新経路を与え、2回目の単独予約が `routeIds=['B']` となり、Aの古いroute IDが残らないことを確認。
6. Bのrouteも外して更新後、routeなしの予約要求を行うとscheduleがnullへ解除されることを確認。

## 検証結果

- 製品HTML inline script全体のV8構文コンパイル：PASS
- Worker script構文コンパイル：PASS
- PlaywrightハーネスへのNo.368ケース追加：3まとまり
- source audit：schedule新規オブジェクト置換／A単独／B単独／空経路解除を確認
- 実Chromium／実Worker E2E：未実施
- 人間による初見プレイテスト：対象外

## 結論

完了後の新規予約に前回scheduleの状態が混ざる問題は、現行実装上は確認されなかった。テストを追加して回帰を防ぐ。製品ロジックの修正は行わない。

## 次工程

No.369では、移動予約の成功後に部隊が手動停止・別命令・敗走でrouteを失った場合、完了／中断／再予約の表示とschedule状態が一貫するかを監査する。
