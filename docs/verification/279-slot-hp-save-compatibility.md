# No.279：slot HP・セーブ互換契約

日付：2026-12-14  
対象：integrated-simulator.html main（schemaVersion 1）  
区分：独立した保存・移行候補契約。製品コード未変更。

## 1. 目的

No.278で、個別HPを導入するにはsectionCenter・soldierSlots・syncSlotLife・scenarioSnapshot・parseScenarioDataをまとめて変更する必要があると判明した。今回はWorkerの現行前提を壊さないようschemaVersion 1を維持し、formationSlotsへhp/maxHp/aliveを追加する後方互換拡張を検証する。

## 2. 候補データ契約

- schemaVersionは1のまま維持し、各formationSlotにhp/maxHp/aliveを追加保存する。
- 区画HPは同区画に属するslot HPの合計と一致させる。
- slot HPは有限数、0以上maxHp以下。maxHpは正数。aliveはhp>0と一致させる。
- sectionは0〜4の整数、slot IDは部隊内で一意。
- sectionCenterはaliveかつhp>0のslotだけを平均する。
- slot HP0は同じ区画に生存slotが残っていても復活させない。
- 既存schemaVersion 1でslot HPがない場合は、当該区画HPをその区画のslot数で均等配分する。区画HP0なら全slotを死亡にする。
- 旧セーブにformationSlots自体がない場合は、既存のdefaultSoldierSlots相当でslotを生成し、その後HPを初期化する。
- hp/maxHp/aliveが全slotに揃っている新しい保存データでは、値を上書きせず厳密に検証する。部分的なフィールド欠落は拒否する。

**旧セーブの限界：** schemaVersion 1には兵士ごとの損耗履歴がないため、過去にどの兵士が損傷したかは復元できない。移行時は区画内へ均等配分する。以降の保存は個別HPを保持する。

## 3. 検査結果

テストページ：[No.279 slot HP・セーブ互換](../../no279-slot-hp-save-compatibility.html)

**13/13 PASS**（V8ロジック実行）。

| 検査 | 結果 |
|---|---|
| 旧slot形式からschemaVersion 1の拡張形式へ移行 | PASS |
| formationSlotsがない旧セーブの既定slot生成 | PASS |
| 損耗済み区画HPの均等配分 | PASS |
| 区画HP0の全slot死亡移行 | PASS |
| 新形式の非均等slot HP保持 | PASS |
| 負のslot HP拒否 | PASS |
| maxHp超過拒否 | PASS |
| NaN/Infinity拒否 | PASS |
| aliveとHPの不整合拒否 | PASS |
| section番号の範囲外拒否 | PASS |
| 重複slot ID拒否 | PASS |
| sectionCenterから死亡slotを除外 | PASS |
| 死亡slotを復活させず保存・再読込 | PASS |

## 4. 統合時の必須変更

1. 初期化時に、各区画HP100をその区画のslot数で分配しhp/maxHpを持たせる。
2. sectionCenter・syncUnitSections・updateSectionGeometry・formationSectionAnchorの全てで死亡slotを除外する。
3. syncSlotLifeは区画HPから全slotを一括復活させず、slot自身のhpからaliveを導出する。
4. scenarioSnapshotはslot hp/maxHp/aliveを保存する。schemaVersion 1は維持する。
5. parseScenarioDataは旧slot形式なら均等配分し、新形式なら不正値・区画HP合計不一致を拒否する。
6. loadScenarioは旧セーブのslot生成→HP移行→区画同期の順に処理する。
7. WorkerはschemaVersion 1のまま受け付けられるが、optionalなslot HPフィールドを検証対象へ追加するかを別途確認する。

今回のテストは3 slot/sectionの候補fixture。実際のslot数は統合HTMLのdefaultSoldierSlots／sectionRowsに従わせる必要がある。製品コード・製品値は未変更。実Chromium統合E2Eは未実施。
