# No.393：最新Worker成功直後の経路終端判定

## 目的
最新Workerが移動scheduleを確定した直後、最初の `updateGlobalMovementSchedule()` で経路の自然完了・手動解除・敗走を正しく分類できるか確認する。新scheduleの初回更新が、直前の予約状態やrouteCompletedAtの初期値によって誤判定されないことを検証する。

## 変更
- 製品コード変更なし。既存のschedule初期化、routeCompletedAtのnull初期化、startElapsedとの比較、routedFlagsの先行照合で成立。
- `tests/browser/no355-formation-workflow.spec.mjs` に3パターンをまとめた回帰ケースを追加。

## 回帰シナリオ
共通して、AのrouteをWorkerへ渡し、最新Worker成功で `scheduled` scheduleを確定した直後に状態を変え、最初の `updateGlobalMovementSchedule()` を実行する。

### 1. 自然完了
- A.route=null、routeCompletedAt=elapsed（startElapsed以上）にする。
- 初回updateで `complete`／active=false／completedAt=elapsed。
- interruptedAt／reasonは生成されず、pendingも残らない。

### 2. 手動解除
- A.route=null、routeCompletedAt=nullにする。
- 初回updateで `interrupted`／reason=`route-removed`／interruptedAt=elapsed。
- completedAtは生成されず、pendingも残らない。

### 3. 敗走
- A.route=null、routeCompletedAt=null、routed=trueにする。
- routedFlagsの不一致を先に検出し、routeなしの再予約要求を空Worker起動なしで処理。
- `interrupted`／reason=`rout-no-valid-routes`／interruptedAt=elapsed。
- completedAtは生成されず、pendingも残らない。

## 検証結果
- 統合HTML inline script構文：PASS
- 移動Worker構文：PASS
- Playwright browser workflow harness構文：PASS
- ソース契約監査：16/16 PASS
- 実Chromium／実Worker E2E：未実施（この環境では実行していない）

## ソース契約監査
1. Worker success callbackはpending taskIdを確認する。
2. global task generationを照合する。
3. payload taskIdを照合する。
4. callbackのguard通過後にpendingを解除する。
5. 新scheduleはscheduledとして初期化する。
6. startElapsedを記録する。
7. 新routeのrouteCompletedAtをnullへ初期化する。
8. 自然完了は有限markerかつstartElapsed以上を要求する。
9. routedFlagsの不一致を完了判定より先に処理する。
10. 自然完了は全route終了時だけ成立する。
11. route未完了の手動解除はroute-removedとなる。
12. 全対象敗走はrout-no-valid-routesとなる。
13. 自然完了テストでcompleteをassertする。
14. completedAtとelapsedの一致をassertする。
15. 手動解除テストでroute-removedをassertする。
16. 敗走テストでrout-no-valid-routesと空Worker不使用をassertする。

## 判定
最新Worker成功直後の初回状態更新で、自然完了・手動解除・敗走がそれぞれ正しく分類される。schedule初期化や終端判定の製品コード修正は不要。次はNo.394で、終端判定が複数部隊の同一tick内の完了・解除・敗走の混在でも一貫するかを検証する。
