# No.317：複数waypoint・off-center anchorのroute追加（2026-12-15）

## 目的

No.315で確認したroute追加を拡張し、Cの新規routeに複数waypointとunit中心から外れたanchorを指定する。worker plan・main moveBlue・transformFormationSlotsが、同じpivot軌道と終端姿勢を再現するか確認する。

## 条件

- A：(100,100)→(400,100)
- B：(250,300)→(250,100)
- C：(100,300)で停止。A/Bが1秒移動した後、Cへdraft routeを追加。
- C anchor=(0,30)、初期pivot=(100,330)
- C waypoints：(250,330)→(400,230)
- finalAngle：最終waypoint区間方向からanchorのlocalAngleを差し引いて算出。
- 全部隊shield、moveSpeed=200、turnSpeed=3、speed=.88、turn=.85、clearance6px。
- 現行worker plan/simulateRoute/safePair/stateAtとmain buildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsを抽出。Worker通信だけFakeWorker。

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：9/9 PASS、pageerror 0件。**

- 初回routeIds A/B、delay A=0、B=.5秒。
- C draft追加後のdelay A/B/C=0/0/0秒。routeIds A/B/C。
- Cのdraft routeはcommitされ、A/Bの既存routeも維持。
- A/B/Cのworker/main最大軌道誤差：1.40e-12px以下。
- 移動中のanchorとroute.pivotの最大誤差：5.68e-14px。
- 最終anchorと最終waypointの距離：1.19px（moveBlue既存の到着判定4px以内）。
- pair別最小間隔：A-B26.03px、A-C77.17px、B-C102.35px。worker/main一致。

## 判断

1. buildGlobalMoveInput(draft)はoff-center anchorと複数waypointを保持してworkerへ渡す。
2. moveBlue()はanchorを起点にpivotを移動させ、unit中心はanchor offsetを逆算して追従する。
3. transformFormationSlots()で各slotを剛体変換し、worker simulateRoute()が予測する全slot位置と一致。
4. 複数waypoint間の旋回・最終姿勢もworker/mainで一致した。
5. 最終waypointへは既存のd<4px到着判定で到達扱いとなるため、pivotは最終点から1.19pxの位置で停止した。これは現行仕様内。
6. 製品コード変更なし。

## 制約

- Worker通信だけFakeWorkerで代替。実Worker通信・実マウスroute描画は未実施。
- 1つのoff-center anchor・2 waypointに限定。
- 高速旋回時の一時変形/formBuff解除は未実装候補のまま。

## 次工程

1. Workerエラー・再予約中の再入力・キャンセル競合を検証。
2. anchorをroute途中で変更した場合（既存route上の点を掴み直す）の再予約整合を検証。
3. 実Worker通信・UI操作・running停止再開を含む統合Chromium E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** 既存移動中に追加した複数waypoint・off-center anchor routeは、worker/mainのpivot・全slot軌道が一致した。
