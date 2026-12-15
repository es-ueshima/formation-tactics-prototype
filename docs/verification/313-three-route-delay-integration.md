# No.313：3部隊同時route予約とmain開始時刻（2026-12-15）

## 目的

globalMoveWorkerのplan()が算出した開始delayを、main側のbuildGlobalMoveInput()・moveBlue()・transformFormationSlots()へ反映し、Workerが検査した軌道と実際の3部隊同時移動が一致するかを検証する。

## 条件

- A：(100,100)→(400,100)
- B：(250,300)→(250,100)
- C：(100,300)→(400,300)
- 3部隊ともshield、speed=.88、turn=.85、moveSpeed=200、turnSpeed=3
- 1tick=1/60秒、clearance=6px、maxDelay=20秒、delayStep=.5秒
- workerのplan()、simulateRoute()、safePair()、stateAt()はintegrated-global-movement-worker.jsから抽出。
- mainのbuildGlobalMoveInput()、moveBlue()、transformFormationSlots()はintegrated-simulator.htmlから抽出。
- main update()と同じく、各tickでelapsedを先に進めてからmoveBlue()を実行。

## 発見：開始delayの1tickずれ

修正前は、main update()がelapsedをdt加算した後にmoveBlue()を呼ぶ一方、moveBlue()の開始条件が`elapsed + 1e-9 < globalStartAt`だった。そのため、elapsedがglobalStartAtと等しくなったtickで既に移動を1step進めていた。

worker stateAt()は`t <= delay`では初期位置を返すため、delay>0の部隊だけ最初の1tickがworker予測より先行する。

修正前の実測：
- worker delay：A=0、B=0.5、C=0.5秒
- Bの初回ずれ：0.5秒時点、最大軌道誤差4.32px
- Cの初回ずれ：0.5秒時点、最大軌道誤差2.93px
- A-Bの最小間隔：worker26.03pxに対しmain23.95px（このケースではclearance6pxを維持したが、予測との不一致あり）

## 修正

integrated-simulator.htmlのmoveBlue()開始条件を次へ変更した。

`if(m.globalStartAt!==undefined&&elapsed<=m.globalStartAt+1e-9)return;`

update()がelapsedを先に加算する仕様に合わせ、scheduled start時刻そのものでは初期位置を維持し、次のtickから移動する。delay=0の部隊は最初のupdate tickから従来どおり移動する。

## 修正後結果

**Chromium 144.0.7559.96 + Playwright page.set_content：5/5 PASS、pageerror 0件。**

| 部隊 | delay | worker duration | 最大軌道誤差 |
|---|---:|---:|---:|
| A | 0.00秒 | 1.717秒 | 2.27e-13px |
| B | 0.50秒 | 1.150秒 | 4.02e-13px |
| C | 0.50秒 | 1.717秒 | 5.12e-13px |

| pair | worker最小間隔 | main最小間隔 |
|---|---:|---:|
| A-B | 26.03px | 26.03px |
| A-C | 128.45px | 128.45px |
| B-C | 34.51px | 34.51px |

3部隊すべてのmain軌道がworker予測と一致し、pair別の最小間隔も一致した。

## 判断

- 開始delayの1tick先行を修正した。
- workerの衝突予測とmainの実移動が、今回の3部隊交差routeで一致。
- この修正は開始時刻の比較条件のみで、moveSpeed・turnSpeed・経路形状・衝突距離の値は変更していない。
- ただし別のroute形状・複数waypoint・routedによる再予約・既存routeへの新規route追加も検証する必要がある。

## 変更ファイル

- integrated-simulator.html：moveBlue()のglobalStartAt判定を1箇所修正。
- 検証ページ・レポート・JSONは別ファイルに保存。

## 次工程

1. 3部隊のうち1部隊が敗走し、updateGlobalMovementSchedule()が再予約する場合のdelay整合を検証。
2. 既存routeが進行中に新routeを追加した場合、buildGlobalMoveInput()が現在位置・残りrouteを正しく送るか検証。
3. routeの複数waypoint・旋回・anchor変更を含む3部隊同時計画を追加検証。
4. M1統合Chromium E2Eは別ゲートとして維持。人間による初見プレイテストは行わない。

**結論：** globalStartAtの比較を修正し、worker planとmain移動の1tickずれを解消した。製品コードの変更はこの1箇所のみ。
