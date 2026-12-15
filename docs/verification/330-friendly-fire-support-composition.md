# No.330：弓兵friendly fireと支援圧力の複合条件（2026-12-15）

## 目的

弓兵の射線に味方部隊が入った場合のfireFactor 0.35と、攻撃対象の後方支援0.55が同時に適用されるかを確認する。支援補正が射手側のfriendly-fire incident自体を変えてしまわないことも確認する。

## 結果

**Node.js v22.16.0：4/4 PASS。**

同一の正面射線で、弓兵X→盾歩兵Aを攻撃。敵側味方Yを射線上に置き、A側の支援部隊Bは射線から外した後方位置へ配置。

- 射線クリア：基準圧力1.0、friendly-fireなし。
- 射線ブロック：対象Aへの圧力は基準の0.35倍。blockerはY。
- 射線ブロック＋Aに支援あり：対象Aへの圧力は基準の0.35×0.55＝0.1925倍。
- friendlyFire incidentのpressureは、Aへの支援有無で変わらない。

## 判断

- fireFactor 0.35とsupportFactor 0.55は乗算で合成される。
- 対象の後方支援は、射手側の味方誤射incident pressureには影響しない。
- 弓兵の射線に味方がいると敵への圧力は減るが、味方誤射の発生自体は維持。
- 製品コード変更なし。

## 制約

- buildAttackResolution()とfindFriendlyFireBlocker()をNode harnessへ転記。applyFriendlyFireDamage()によるslot HP反映、実戦移動、Canvas/Workerは含まない。
- 固定正面射線1条件。複数blocker・複数射線・側面攻撃は未検証。

## 次工程

1. applyFriendlyFireDamage()でblocker slotへ実際に損害が反映され、区画HPと同期するかを確認。
2. blockerが移動・死亡した瞬間の射線再判定と、支援切替を同一tickで検証。
3. 人間による初見プレイテストは行わない。

**結論：** 弓兵のfireFactor 0.35と支援0.55は0.1925へ乗算合成され、friendly-fire incidentは支援の有無で変わらない。4/4 PASS。
