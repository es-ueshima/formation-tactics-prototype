# No.281：統合シミュレーターへの個別HP接続

日付：2026-12-14  
対象：integrated-simulator.html／integrated-simulator-worker.js  
区分：戦闘損害・陣形参照・保存互換の個別slot HP接続。

## 1. 実装内容

### slot HP

- 各formationSlotへhp/maxHp/aliveを保持する。
- 既存schemaVersion 1セーブでslot HPがない場合、区画HPを区画内slot数で均等配分する。maxHpは100/slot数。
- 旧形式のalive-only slotも受理する。旧形式には兵士単位の損耗履歴がないため、移行時のみ均等配分する。
- 新形式のslot HPは再読込時に上書きせず、そのまま検証する。

### 戦闘損害

- 攻撃ペアで接触しているdefender slotを優先して損害を配分する。
- 複数slotが同時に接触している場合は、対象slot間で損害を分配する。
- 接触slotが死亡した後に損害が残る場合は、同区画の次の生存rankへ順番に伝播する。
- pressure spreadで直接接触していない区画へ損害が及ぶ場合は、その区画の前列slotを対象にする。
- 実際のbuildAttackResolution→applyAttackResolutions経路で、接触前衛の死亡・次rank損耗・区画HP同期を検査するケースを追加。
- friendly fireは対象味方の最寄り区画の前列slotへ損害を与える。
- slot HP合計を区画HPへ同期する。

### 死亡slotの扱い

- soldierSlots／attackPairsから死亡slotを除外。
- sectionCenter／section geometry／formation anchorから死亡slotを除外。
- frontline pushの対象・間隔計算から死亡slotを除外。
- formation pose変換で死亡slotを動かさない。
- syncSlotLifeは区画HPからslotを復活させず、slot自身のHPからaliveを導出する。

### 保存・Worker互換

- schemaVersion 1を維持。
- scenarioSnapshotのslotコピーにhp/maxHp/aliveが含まれる。
- parseScenarioDataは旧alive-only形式と新形式を受理。
- 新形式はhp/maxHp/aliveの全フィールド、有限値、範囲、alive整合、区画HP合計、slot ID重複を検証。
- 部分的なslot HPフィールドと区画HP合計不一致は拒否。
- Workerも旧alive-only形式を維持しつつ新slot HPを検証する。

## 2. V8ロジック検査

| 検査 | 結果 |
|---|---:|
| 旧区画HPからslot HPへの均等移行 | PASS |
| 接触slot優先の損害 | PASS |
| 死亡slotを対象・中心から除外 | PASS |
| 前衛死亡後の余剰損害伝播 | PASS |
| 区画同期による死亡slotの復活防止 | PASS |
| 旧alive-only schemaVersion 1の受理 | PASS |
| 新slot HP schemaVersion 1の受理 | PASS |
| 部分フィールド欠落の拒否 | PASS |
| 区画HP合計不一致の拒否 | PASS |
| slot ID重複の拒否 | PASS |

**独立V8ロジック検査：10/10 PASS。**  
実際の攻撃解決式を含む接触・死亡・次rank損耗fixture：1/1 PASS。  
Worker validator互換ロジックも旧alive-only／新形式／部分欠落の3ケースをV8で確認。

## 3. ブラウザ統合テスト

テストページ：[No.281 統合slot HPテスト](../../no281-integrated-slot-hp-tests.html)

実際のintegrated-simulator.htmlをiframeで読み込み、実装関数runSlotHealthTestsを呼び出す17項目の回帰テストを用意した。現環境ではChromiumブラウザを起動してこのページを実行できていないため、**ブラウザ統合E2Eは未確認**。テストページはGitHub Pages上で実行可能な形で保存した。

## 4. 未完了・次工程

- [ ] ブラウザでNo.281の10項目を実行し、実際の統合関数の結果を確認
- [ ] 実戦で接触slotへの損害集中、死亡、前線穴、突破、敗走を確認
- [ ] 長時間tickでHP合計・slot生存数・Worker snapshotが一致するか確認
- [ ] 兵種別の個別HP・盾面防御・槍の射程・弓のfriendly fireを回帰
- [ ] 表示上、死亡兵士が視覚的にも消える／倒れる表現を追加するか判断

今回、個別HPは実際の戦闘損害経路へ接続した。ただし、死亡兵士の視覚表現と実ブラウザでの戦闘全体確認は残る。人間による初見プレイテストは引き続きスキップ。
