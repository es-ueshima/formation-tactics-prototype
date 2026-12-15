# M3：突破回廊・敵の実通過検証（2026-12-15）

## 今回の対象

integrated-simulator.htmlの以下の経路を監査・修正した。

- findBreachPlan：敵が前線の穴を選び、接近→後方へ進む計画を作る。
- updateBreakthroughRisk：穴の背後へ敵が侵入した場合に危険を上げ、100で守備側を突破敗走させる。
- update(dt)：敵の移動先へ向かい、速度上限・停止距離を使って座標を進める。
- runIntegratedBattleFlowTests：接触→HP減少→前衛押し戻し→乱れ→穴→突破危険→敗走を検査する。

## 発見した不具合：突破計画が接近フェーズで停止する

findBreachPlanは敵がgapCenterから20px未満になった時にphase='rear'へ切り替える。一方、通常の敵移動式は目的地から24px手前で停止する。

そのため、敵はgapCenterから24pxの地点で停止し、20px未満という条件を満たせない。突破計画がapproachのまま止まり、後方へ進むphaseへ移行しない。

### 修正

遷移条件を20px未満から24.5px以内へ変更。通常移動の24px停止距離と整合させ、浮動小数点の誤差分0.5pxを加えた。

これにより、敵はgapCenter手前の停止地点でrear phaseへ切り替わり、その後は後方目標へ進む。個別の兵士を押しのけるのではなく、開いた区画の回廊を通る経路を使う。

## 発見した判定問題：穴の近くにいるだけで突破危険が上がる

従来のupdateBreakthroughRiskは、敵が守備部隊の背後へ24px以上入り、gapCenterからユークリッド距離115px以内なら突破危険を上げた。

この条件では、穴の横へ大きく外れた敵でも、背後かつ半径115px以内にいるだけで突破扱いになる。

### 修正

穴中心に対する敵の位置を、守備部隊の向きに沿った奥行きと横方向へ分解した。

- 奥行き：穴中心から守備側の後方へ24px超、115px未満。
- 横方向：穴の回廊半幅以内。
- 単一区画の回廊半幅：24px。
- 連続して隣り合う喪失区画が増えるごとに半幅を16px拡張。

これにより、穴の後方を通る敵は危険判定に入り、横へ外れた敵は穴を通過した扱いにならない。

## テスト結果

### A. 突破回廊テスト：9/9 PASS

実際のsectionCenterFallback、frontlineGaps、updateBreakthroughRisk、gapCorridorHalfWidthを抽出してV8で実行。

- 穴の背後を同じ回廊で通過すると危険上昇
- 横に離れた敵は危険上昇しない
- 単一区画の回廊境界24px以内を許容
- 境界外は判定しない
- 連続2区画の穴は回廊幅を拡張
- 正面の敵を突破扱いしない
- 穴がない場合は危険上昇しない
- 再編で穴が閉じると突破危険が減衰
- 敵が回廊外へ離れると突破危険が減衰

### B. 敵突破通過テスト：5/5 PASS

実際のfindBreachPlan、turnAngle、sectionCenterFallback、updateBreakthroughRiskを抽出し、製品の敵移動式と同じ停止距離24px・速度36px/sで決定論的に進めた。

- approachからrearへ切り替わる
- 穴の中心線を実際に通過する
- 守備部隊の後方へ到達する
- 1tickの移動距離が速度上限内で、瞬間移動しない
- 通過後に守備側の突破危険が100となり、突破敗走する

### C. 実際のupdate(dt)移動ループ：4/4 PASS

実際のupdate(dt)関数を抽出してV8実行し、敵の移動先選択・24px停止距離・速度上限・findBreachPlan・updateBreakthroughRiskを通した。接触・戦闘解決・UI・移動予約／再編Worker等はテスト用stub。

- 実際のupdate(dt)で突破phaseがrearへ進む
- 実際のupdate(dt)で穴の中心線を通過する
- 実際のupdate(dt)で守備側が突破敗走する
- 実際のupdate(dt)の移動量が速度上限内

### C. 既存敵AI突破テスト：9/9 PASS

既存runEnemyBreachTestsをV8で実行。findBreachPlanは実コード。chooseArmyTargetsとtargetSectionForEnemyはテスト用stub。

### D. 統合戦闘フローテスト：6/6 PASS

実際のresolveAttacks、buildAttackResolution、applyAttackResolutions、applyFrontlinePush、applySectionDamage、updateFrontlineDisorder、updateBreakthroughRisk、updateUnitRoutStates、runIntegratedBattleFlowTestsを抽出してV8実行。generalMods・supportPressureFactor・一部UI／幾何依存はstub。

- 実接触攻撃で区画HPが減る
- 接触前衛兵士が押し出される
- 圧力から乱れが蓄積
- 単一区画喪失だけでは即敗走しない
- 区画喪失位置を穴として検出
- 穴の背後へ敵が進入すると突破危険が上がり敗走

## 実装・回帰の場所

- 製品変更：integrated-simulator.html
- test hook：runBreakthroughCorridorTests（7項目）、runEnemyBreachTraversalTests（5項目）
- Chromiumランナー：scripts/run-integrated-e2e.pyに両テスト呼び出しを追加
- 変更後blob SHA：c04a51fcf77f29d7a06a4777be99fc1f1bde9736

## 未確認事項

今回のPASSはV8上で抽出した製品関数と回帰テストの結果であり、統合HTMLのChromium実ブラウザ実行ではない。DOM・Canvas・実Worker・実際のupdate()ループ全体は未確認。

次に必要な検証：
1. 統合HTMLをChromiumで起動し、突破回廊7/7・実通過5/5・既存敵AI突破9/9・統合戦闘フロー6/6を実行。
2. 3対3で敵が複数の穴を選ぶ時、同じ穴に集中する／別の穴へ分散する条件を確認。
3. 残存兵士・隣接区画の押し戻し・再編によって回廊が閉じた場合、危険が減衰することを確認。
4. 敵が穴を通らず側面を回り込む場合、突破危険が誤って上がらないことを実戦tickで確認。
5. 4/5区画喪失の通常敗走と、敵の後方進入による突破敗走が理由表示上も区別されることを確認。

**今回の変更は、敵が実際に穴を通過するための計画・判定を整えたもの。3対3の実ブラウザ戦闘で完了したとは扱わない。**

## 追加の横断回帰（2026-12-15）

最新mainの製品関数をまとめて再抽出し、M2味方誤射slot 12/12、M3突破回廊9/9、敵突破通過5/5、実際のupdate(dt)移動ループ4/4、既存敵AI突破9/9、統合戦闘フロー6/6を連続実行した。**合計45/45 PASS**。

結果：[M2/M3抽出ソース回帰JSON](data/M2-M3-extracted-source-regression-2026-12-15.json)

これはV8での抽出ソース実行であり、generalMods・supportPressureFactor・UI／一部幾何依存などをstub化している。統合HTMLのChromium E2Eではない。


## 実際のupdate(dt)経路の追加検証（2026-12-15）

統合HTML内にrunEnemyBreachUpdateLoopTestsを追加し、製品のupdate(dt)本体を通して敵移動を進める回帰を実装した。findBreachPlan、実際の目的地移動、24px停止距離、速度上限36px/s、updateBreakthroughRiskを通し、次を4/4 PASS。

- approachからrear phaseへ進む
- 穴の中心線を実際に横切る
- 守備側が突破危険100で「突破」敗走する
- 0.1秒tickあたりの移動量が速度上限3.6px以内

V8で製品のupdate(dt)関数とテスト関数を抽出して実行。generalMods、戦闘resolver、前線・敗走・UI・Worker・全軍命令依存はstub。したがって製品の移動分岐を通した回帰ではあるが、統合HTMLのChromium実ブラウザE2Eや完全な3対3戦闘ではない。M1ランナーにも4項目の実行を追加した。
