# No.315：既存移動中の新規route追加（2026-12-15）

## 目的

A/Bのrouteが進行中に、停止していたCへ新しいrouteを追加した場合、既存routeを維持したままA/B/C全体を再予約できるか確認する。buildGlobalMoveInput(draft)が既存routeと新draft routeを同時にworkerへ渡し、requestGlobalMoveSchedule()成功callbackがdraftをcommitしてglobalStartAtを再設定する流れを検証する。

## 条件

- A：(100,100)→(400,100)
- B：(250,300)→(250,100)
- C：(100,300)で停止。初期routeなし。
- A/Bの初回予約後60tick（1秒）進め、Cへ(400,300)へのdraft routeを追加。
- 全部隊shield、moveSpeed=200、turnSpeed=3、speed=.88、turn=.85、clearance6px。
- worker plan/simulateRoute/safePair/stateAtは現行integrated-global-movement-worker.jsから抽出。
- main buildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsは現行integrated-simulator.htmlから抽出。
- Workerメッセージ往復だけFakeWorkerで代替。requestGlobalMoveScheduleの成功callbackは現行関数を実行。

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：7/7 PASS、pageerror 0件。**

初回予約：
- routeIds：A/B
- delay：A=0、B=0.5秒、Cはrouteなし

1秒後にCのrouteを追加：
- buildGlobalMoveInput(draft)はA/Bの残りrouteとCのdraft routeを同時に送信。
- worker planの新delay：A=0、B=0、C=0秒。
- requestGlobalMoveSchedule成功callbackがC.routeへdraftをcommit。
- A/Bの既存routeも維持。
- routeIds：A/B/C
- 最小間隔：26.03px

| 部隊 | worker/main最大軌道誤差 | 最終状態 |
|---|---:|---|
| A | 3.98e-13px | route完了 |
| B | 4.12e-13px | route完了 |
| C | 1.02e-12px | route完了 |

pair別最小間隔：
- A-B：26.03px
- A-C：128.45px
- B-C：96.74px

すべてworker/mainで一致し、clearance6pxを維持。

## 判断

1. 既存routeが進行中でも、新しいdraft routeを追加して全3部隊をまとめて再予約できる。
2. buildGlobalMoveInput(draft)はdraft.unitと一致する部隊だけdraft.routeへ差し替え、他部隊のrouteは現在のpivot・index・残りwaypointのまま送る。
3. worker成功後、requestGlobalMoveSchedule()はdraftを部隊へcommitし、A/B/CすべてのglobalStartAtを新予約に合わせて更新。
4. 既存A/B routeは破棄されず、Cも新routeを完了。main実移動はworker予測と一致。
5. 製品コード変更なし。

## 制約

- Workerの実ファイル通信だけFakeWorkerで代替。workerアルゴリズムとmainのrequest/callback関数は現行ソースを使用。
- UIの実マウス操作でrouteDraftを作成するE2Eではない。draft objectを直接渡した。
- 既存routeと新routeが衝突して予約失敗するケースは未検証。

## 次工程

1. 新draft routeが既存routeと衝突し、予約できない場合に既存routeが維持されるか確認。
2. 複数waypoint・anchor変更を含む新規route追加を検証。
3. 実Worker通信・UI操作・running停止再開を含む統合Chromium E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** 既存route進行中の新規route追加は、今回の3部隊条件で既存routeを保ったまま再予約・完了できた。
