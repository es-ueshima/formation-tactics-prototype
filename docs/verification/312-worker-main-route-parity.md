# No.312：globalMoveWorkerとmain moveBlueの軌道一致（2026-12-15）

## 目的

worker側simulateRoute()が予測する移動軌道と、main側moveBlue()＋transformFormationSlots()が実際に進める軌道が一致するかを確認する。anchor位置、複数waypoint、旋回を含む4 routeで、各tickのunit中心と15slot全ての位置を比較する。

## 使用関数

- worker：integrated-global-movement-worker.jsからrotate、turnAngle、sampleState、simulateRouteおよび必要定数を抽出。
- main：integrated-simulator.htmlからmoveBlue()、updateSectionGeometry()、transformFormationSlots()を抽出。
- 速度補正：shield speed=.88、turn=.85。general move/turnは1の固定値。
- 1tick=1/60秒。worker SAMPLE_STEPS=1。

## route条件

| route | anchor | waypoint |
|---|---|---|
| 1 | (0,0) | (350,130) |
| 2 | (0,30) | (300,220) |
| 3 | (0,-32) | (120,240) |
| 4 | (18,0) | (260,180) → (360,80) |

## 結果

**Chromium 144.0.7559.96 + Playwright page.set_content：4/4 PASS、pageerror 0件。**

| route | sample数 | duration | worker/main最大位置誤差 |
|---|---:|---:|---:|
| 1 | 48 | 0.783秒 | 0 |
| 2 | 38 | 0.617秒 | 1.27e-13px |
| 3 | 62 | 1.017秒 | 1.42e-13px |
| 4 | 70 | 1.150秒 | 2.34e-13px |

4 routeすべてでworker/mainのsample数・durationが一致し、各sampleのunit中心と全slot位置が1e-8px以内で一致した。

## 判断

1. worker simulateRoute()とmain moveBlue()は、検証したanchor・旋回・複数waypointで同じ移動式を使い、軌道は一致した。
2. anchor=(0,30)や(0,-32)など中心以外を掴んだrouteでも、pivot基準の移動が一致。unit中心を引っ張るのではなく、指定anchorを起点に部隊が移動する挙動を維持。
3. worker側の経路予測とmain側のslot変換の間に、今回の4 routeで時間差・位置差は見つからなかった。
4. ただし、globalMoveWorkerの3部隊同時衝突回避plan()・delay適用・globalStartAt・実戦tick・複数routeの予約順は未検証。製品コード・製品値は変更していない。

## 次工程

1. worker plan()の3部隊同時route予約と、main側globalStartAtによる開始遅延を含めて比較する。
2. 同時routeの衝突回避後も各routeのworker/main軌道が一致するか確認。
3. 高速旋回lag/formBuff解除の仕様ギャップを、worker予測にも反映する必要があるか調べる。
4. M1統合Chromium E2Eは別ゲートとして維持。人間による初見プレイテストは行わない。

**結論：** 単独routeのworker予測とmain実移動は、検証した4条件で一致。次は3部隊同時の予約・遅延適用を検証する。
