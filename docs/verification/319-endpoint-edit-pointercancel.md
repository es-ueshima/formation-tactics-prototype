# No.319：route endpoint編集とpointercancel（2026-12-15）

## 目的

No.318の中間点挿入に続き、既存routeの終点を直接つかんで移動できるか、pointercancel時に未確定編集だけを破棄して元routeを保持するかを検証する。

## 条件

- A：(100,100)、anchor=(0,30)、pivot=(100,130)
- 既存route points：(300,130)→(400,130)
- 30tick進めた後、endpoint(400,130)をhitし、(420,120)へpointermove
- routeHitRadius=14px、soldierHitRadius=25px
- 1回目はpointercancel。2回目はpointerup相当でrouteDraft作成・commit。
- 現行simplifyRoutePoints/prepareRouteDraftForCommit/buildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsとworker planを抽出。Worker通信だけFakeWorker。

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：11/11 PASS、pageerror 0件。**

1. endpointを既存pointとしてhit（index1、inserted=false）。
2. 1回目の編集ではdraft pointを変更した後pointercancel。routeEditだけが消え、routeDraftは生成されず、元route pointsは変更されない。
3. 2回目の編集で同じendpointをhitし、(420,120)へ移動。元routeはcommitまで維持。
4. prepareRouteDraftForCommit後も2点を維持し、requestGlobalMoveSchedule成功callbackでcommit。
5. 編集後routeは完了。worker/main最大軌道誤差4.01e-13px。
6. anchor/pivot追従誤差5.68e-14px。終端anchorは最終waypointから3.60px（4px到着判定内）。

## 判断

- endpoint編集では新しい点を挿入せず、既存pointを移動する。
- pointercancelはrouteEditだけを破棄し、元route・routeDraftを変更しない。
- 再編集後のcommitでのみ既存routeが置き換わる。
- 編集後のworker/main軌道とanchor pivot追従は一致。
- 製品コード変更なし。

## 制約

- pointerdown/move/up/cancelの処理ブロックを独立ハーネスで再現。canvas上の実pointer event E2Eではない。
- Worker通信だけFakeWorker。
- 再予約中の新たなpointer入力・cancelRouteDraftとの競合は未検証。

## 次工程

1. Worker応答待ちの間に新しいdraftを作成・commit/cancelした場合のtaskId競合を検証。
2. cancelRouteDraft()がpending Workerを無効化し、既存routeを維持するか検証。
3. 実canvas pointer操作と実Worker通信を含む統合Chromium E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** endpoint編集とpointercancelは、元routeの保持・再編集・commit・worker/main整合まで成立した。
