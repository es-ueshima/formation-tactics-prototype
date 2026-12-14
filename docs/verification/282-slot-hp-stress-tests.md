# No.282：個別HPの長時間・保存整合性

日付：2026-12-14  
対象：integrated-simulator.html  
区分：slot HPの長時間損害処理・同期・保存読込ストレス検査。

## 1. 検査内容

- 5区画×3slotの部隊に、決定的な順序で5000回の損害処理を適用。
- 19回ごとにsyncSlotLifeを実行。
- 全slotのhp/maxHp/alive整合、0以上maxHp以下、section HP合計一致を各処理後に検査。
- 全slot死亡後に100回同期し、死亡状態が復活しないことを検査。
- 過剰損害後に全slot HPと区画HPが0へ収束し、負値にならないことを検査。
- 6部隊のslot HPを含むschemaVersion 1データをJSON化し、読込後にhp/maxHp/aliveが完全一致することを検査。

## 2. V8ロジック検査

| 検査 | 結果 |
|---|---:|
| 5000回の損害処理でHP・区画合計・aliveの不変条件を維持 | PASS |
| 100回の同期後も死亡slotを復活させない | PASS |
| 過剰損害で全slot／区画HPが0、負値なし | PASS |
| 保存・読込でslot hp/maxHp/aliveを完全保持 | PASS |

**4/4 PASS。**  
実行結果：15 slot死亡、5区画HPはすべて0、負値なし。保存読込では損耗後HPを完全保持。

## 3. ブラウザテスト

テストページ：[No.282 個別HPストレステスト](../../no282-slot-hp-stress-tests.html)

統合HTML内のrunSlotHealthStressTestsを呼び出す4項目のブラウザテストページを追加。現環境ではChromiumを起動してページを実行できていないため、ブラウザE2Eは未確認。

## 4. 次工程

- [ ] No.281の17項目とNo.282の4項目を実Chromiumで実行
- [ ] 実戦10分相当の固定tickシミュレーションでHP・slot数・Worker snapshotを照合
- [ ] 兵種別（盾・槍・弓・騎兵）の個別損害と死亡伝播を確認
- [ ] 死亡兵士の視覚表現は個別HPバーを設けず、slot欠落による陣形の穴を基本表現とする案を維持するか判断

人間による初見プレイテストは引き続きスキップ。
