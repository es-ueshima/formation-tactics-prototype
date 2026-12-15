# No.318：既存route線の任意点編集（2026-12-15）

## 目的

既存routeの線上を掴んでドラッグし、途中に新しい点を挿入して経路を変形する操作を検証する。pointerdown/move/up相当の処理、preview中の元route保持、prepareRouteDraftForCommit、requestGlobalMoveSchedule成功callback、worker/main移動を確認する。

## 条件

- A：(100,100)、anchor=(0,30)、pivot=(100,130)
- 既存route points：(300,130)→(400,130)
- 既存routeを30tick進めた後、線分上(260,130)をpointerdown
- routeHitRadius=14px、soldierHitRadius=25px。対象点は兵士から25px以上離れている。
- pointermove/upで挿入点を(260,170)へ移動。
- prepareRouteDraftForCommit tolerance=.5px。
- Worker planは現行integrated-global-movement-worker.js、mainはbuildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsを抽出。Worker通信だけFakeWorker。

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：10/10 PASS、pageerror 0件。**

- route線上のhit成功。既存segment index0へ点を挿入。
- preview points：(260,170)→(300,130)→(400,130)。
- preview中は元route points・anchor・pivotを変更しない。
- prepareRouteDraftForCommit後も3点を維持。
- requestGlobalMoveSchedule成功callbackでrouteをcommitし、route完了。
- main/worker最大軌道誤差：1e-12px未満。
- 移動中anchor/pivot誤差：浮動小数点誤差程度。終端anchorは最終waypointから4px以内。

## 判断

1. 既存route線上の中間点を掴むと、元routeの点列を直接変更せず、projection位置に新しい点を挿入して編集draftを作る。
2. pointermove中はdraftPointsのみ変更され、既存routeは維持される。
3. pointerup後もrouteDraftは未確定。commit成功callbackまで元routeを保持する。
4. commit後は新しいpoint列とfinalAngleが反映され、worker/main軌道が一致。
5. anchor・pivotは維持され、経路線だけを変形できる。
6. 製品コード変更なし。

## 制約

- pointerdown/move/upの処理ブロックを独立ハーネスで再現。canvas上の実pointer event E2Eではない。
- Worker通信だけFakeWorker。
- endpointを直接掴んで移動するケース、routeEdit中のpointercancel、再予約中の再入力は未検証。

## 次工程

1. endpoint編集・pointercancelで元routeが維持されるか確認。
2. routeEdit中の再予約・速度変更・cancelRouteDraft競合を検証。
3. 実canvas pointer操作と実Worker通信を含む統合Chromium E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** 既存route線上の任意点をドラッグして途中点を挿入する編集は、元route保持・commit・worker/main整合まで成立した。
