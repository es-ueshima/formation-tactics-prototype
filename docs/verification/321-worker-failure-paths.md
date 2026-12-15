# No.321：Workerエラー・起動失敗時のroute安全性（2026-12-15）

## 目的

No.320で確認したWorker再予約・cancelに続き、実行中WorkerのerrorイベントとWorker constructor失敗時に、既存route／draft／ゲーム再開状態が安全に扱われるかを確認する。

## 対象コード

- integrated-simulator.html の requestGlobalMoveSchedule() 内 worker.onerror callback
- 同関数の catch(e) branch
- Worker失敗時の globalMoveSchedule、各route.globalStartAt、draft操作ボタン、running復帰

## 結果

**Node.js v22.16.0：7/7 PASS。**

### Worker.onerror
1. 新draftのWorker error：既存scheduleとA/B route開始時刻を維持。draftは未確定のまま、操作ボタンを再有効化しrunning復帰。
2. draftなしの再予約Worker error：scheduleをworker-error blockedにし、全route.globalStartAtをInfinityへ。pending解除・running復帰。
3. forceInvalidate=trueのWorker error：draftがあっても旧scheduleを無効化し、全routeを停止。
4. 古いtaskIdのerror callback：状態・schedule・route・UIを変更しない。

### Worker constructor failure
5. draftあり・forceInvalidate=false：既存scheduleを維持し、draftを未確定のまま、running復帰。
6. draftなし：worker-unavailable blocked、全route停止、pending解除。
7. forceInvalidate=true：既存scheduleを無効化し、全route停止。

## 判断

- Worker error時の分岐は、draftありの候補予約失敗と、draftなしの既存schedule再計算失敗を区別している。
- 古いtaskIdのerror callbackは無視される。
- Worker起動失敗時も同様に、既存route維持／安全停止が分かれる。
- この検証で新たな製品不具合は見つからず、製品コード変更なし。

## 検証上の制約

- requestGlobalMoveSchedule()のworker.onerror/catch分岐を抜き出して再現したbranch-level harness。DOM・canvas・実Workerを含む統合テストではない。
- callback/catchのロジックをテストハーネスに転記しているため、製品HTMLから自動抽出する回帰テストではない。
- Chromium起動はこの環境で完了せず、Node.jsでの分岐検証に限定した。
- 実Workerのerrorイベント、Worker constructor例外、UI操作のE2Eは未完了。

## 次工程

1. Worker応答待ちの間にdraftの新規入力・commit・cancelが連続した場合の競合を検証する。
2. routeEdit中の速度変更・route予約中の編集開始を抑止できているか、入力イベントの実コードを確認する。
3. M1の実canvas pointer操作＋実Worker通信の統合E2Eへ進む。
4. 人間による初見プレイテストは引き続き行わない。

**結論：** Worker error／起動失敗の各分岐は想定した既存route維持・安全停止を行い、7/7 PASS。製品コード変更なし。


## Chromium再確認（2026-12-15）

Playwright 1.57.0 + Chromium 144.0.7559.96 + page.set_contentで、Worker error 4ケース＋constructor failure 3ケースを再実行。**7/7 PASS、pageerror 0件。** No.322の最新routeDraftボタン状態を反映したbranch-level harness。実Worker/実アプリ統合ではない。
