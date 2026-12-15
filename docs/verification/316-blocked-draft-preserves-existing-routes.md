# No.316：衝突する新規route draftと既存route維持（2026-12-15）

## 目的

No.315の新規route追加に対し、draft routeが既存routeと衝突してworker planがno-safe-orderを返した場合、既存routeを停止せず維持し、draftだけを未確定として残すか確認する。

## 条件

- A：(100,100)→(400,100)
- B：(250,300)→(250,100)
- C：(100,300)で停止。初期routeなし。
- A/Bの初回予約後60tick（1秒）進め、Cへ(400,100)へのdraft routeを追加。AとCの終点を同じ場所にする。
- 全部隊shield、moveSpeed=200、turnSpeed=3、speed=.88、turn=.85、clearance6px。
- 現行worker plan/simulateRoute/safePair/stateAt、main buildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsを抽出。
- Workerメッセージ往復だけFakeWorkerで代替。

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：9/9 PASS、pageerror 0件。**

- 初回schedule：routeIds A/B、delay A=0、B=0.5秒。
- Cのdraft routeはAの終点と重なり、workerは`no-safe-order`を返す。
- conflict：C-A、最短slot距離4.25px（clearance6px未満）、開始から約2.2秒付近。
- requestGlobalMoveSchedule()の失敗callbackは既存scheduleがactiveであることを確認し、statusを`candidate-blocked`へ変更。
- 既存routeIds A/B、globalStartAt A=0/B=0.5秒を維持。
- C.routeはcommitされず、routeDraftは残り、commit/cancel操作は再び有効。running状態も復帰。
- A/Bは元のworker軌道どおり完了。最大軌道誤差A=2.27e-13px、B=3.69e-13px。Cは停止位置を維持。

## 判断

1. 衝突するdraft routeは既存routeへ上書きされず、未確定のまま保持される。
2. 既存scheduleがactiveならcandidate-blockedとして候補だけを拒否し、A/Bの移動開始時刻・経路は変更しない。
3. UI上の再編集・取消操作が再有効化され、プレイ状態も復帰する。
4. 既存routeを継続した結果、元のworker予約のclearance6pxは維持された。
5. 製品コード変更なし。

## 制約

- Worker通信だけFakeWorkerで代替。workerアルゴリズムとrequestGlobalMoveSchedule成功／失敗callbackは現行ソースを使用。
- 実マウスでのroute描画は未実施。
- 1つのdraft conflictだけを検証。複数draft連続・同時入力・Workerエラーは未検証。

## 次工程

1. 複数waypoint・anchor変更を含む新規route追加と、既存routeの残り経路再予約を検証。
2. Workerエラー・再予約中の再入力・キャンセル競合を検証。
3. 実Worker通信・UI操作・running停止再開を含む統合Chromium E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** 衝突する新規routeはcandidate-blockedとして拒否され、既存routeは継続する。draftだけを修正・取消できる設計が今回の条件で成立した。
