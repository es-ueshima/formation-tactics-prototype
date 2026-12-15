# No.314：部隊routed時のglobalMoveSchedule再予約（2026-12-15）

## 目的

複数部隊の移動中に1部隊がroutedになった場合、updateGlobalMovementSchedule()が再予約を要求し、残る部隊の現在位置・残りrouteを使ってworker planを作り直すか確認する。

## 条件

No.313と同じ3部隊交差route。A/B/Cはshield、moveSpeed=200、turnSpeed=3、speed=.88、turn=.85。初回planを適用後、60tick（1秒）進め、Cをroutedへ変更。次のupdate tickでupdateGlobalMovementSchedule()を実行し、再予約後のA/B/Cを検証する。

- worker：plan/simulateRoute/safePair/stateAtを現行integrated-global-movement-worker.jsから抽出。
- main：buildGlobalMoveInput/updateGlobalMovementSchedule/moveBlue/transformFormationSlotsを現行integrated-simulator.htmlから抽出。
- requestGlobalMoveScheduleの非同期Worker通信だけ同期stub化し、同じworker planを実行。

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：7/7 PASS、pageerror 0件。**

初回plan：
- delay：A=0、B=0.5、C=0.5秒
- Cをroutedにする直前の中心位置：A=(300,100)、B=(250,212)、C=(200,300)

再予約：
- routed変更を検知し、updateGlobalMovementSchedule()はtrueを返してrequestGlobalMoveScheduleを1回要求。
- 再予約時刻：1.0167秒
- 再plan delay：A=0、B=0、C=0秒
- routeIdsからCを除外。Cはroute null相当の静止障害物としてworker計算に残る。
- A/B/Cの最大軌道誤差：4.13e-13px以下。

| pair | worker最小間隔 | main最小間隔 |
|---|---:|---:|
| A-B | 45.56px | 45.56px |
| A-C | 152.05px | 152.05px |
| B-C | 29.66px | 29.66px |

## 判断

1. routed状態の変化をupdateGlobalMovementSchedule()が検知し、再予約要求を出す。
2. buildGlobalMoveInput()はA/Bの現在位置・現在pivot・残りwaypointを使い、routed Cのrouteをnullとしてworkerへ渡す。
3. Cは移動routeから除外される一方、localSlotsを持つ静止障害物として衝突計算に残る。
4. 再予約後のA/B/Cのmain軌道とworker予測が一致し、pair別最小間隔も一致。
5. 製品コード変更なし。No.313で修正したglobalStartAt判定を前提に検証。

## 制約

- requestGlobalMoveScheduleのWorker非同期通信だけ同期stub。実Workerメッセージ往復・UI停止再開・複数の同時再予約は未検証。
- routedの原因（士気・損耗・AI判断）は発生させず、状態フラグを直接切り替えた。
- routed unitの戦場上の静止位置・生存slotを維持するモデルで検証。

## 次工程

1. 既存route進行中に新しいrouteを追加し、buildGlobalMoveInputが残りrouteを正しく再計画するか確認。
2. 複数waypoint・3部隊交差・routed再予約を同時に組み合わせる。
3. 実Worker通信とUIの停止・再開を含む統合Chromium E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** routed部隊のroute除外・静止障害物化と残部隊の再予約は、今回の3部隊routeでworker/main整合を維持した。
