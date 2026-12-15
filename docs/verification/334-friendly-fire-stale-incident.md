# No.334：同一tickのfriendly fire重複incidentによる射線外損害（2026-12-15）

## 発見

同一tickに複数の弓兵が同じblocker slotを射撃すると、buildAttackResolution()は同じslotを指すfriendlyFire incidentを複数生成する。従来のapplyFriendlyFireDamage()は、最初のincidentでblocker slotが死亡した後も後続incidentを処理し、applySectionDamage()の通常overflow配分によって射線8px外の後列slotへ損害を移していた。

固定配置で、row0の残HPを1射分の半分にすると、最初のincidentでrow0が死亡し、2つ目のstale incidentがrow1へ損害を与えることを再現した。

## 修正

integrated-simulator.htmlのapplyFriendlyFireDamage()を修正。

- blocker slotが既に死亡／HP0、または部隊のformationSlotsから外れている場合はincidentを無視。
- ensureSlotHealth後にも生存を再確認。
- damageをblocker slotの残HP以下に制限。射線外slotへのoverflowを防ぐ。
- 実際に適用されたdamage量をsectionDisorderへ反映。
- blocker slotがないfallbackケースは従来のsection damage処理を維持。

製品修正commit：`5479031676932ddae7ce1f5b13364d69049859cf`

## 結果

**Node.js v22.16.0：2/2 PASS。**

1. 2射手のincidentが同じrow0を指す状態でrow0の残HPを1射分の半分に設定。1件目でrow0が死亡し、2件目はstale slotとして無視。射線外row1のHP・圧力・乱れは増えない。
2. 次tickのbuildAttackResolution()ではblockerが消え、friendlyFire incidentは0件。対象Aへの弓圧力は0.35から1.0へ復帰。

## 判断

- friendly fireは「射線を遮っている具体的なslot」に損害を与える。死亡後の別slotへの自動overflowは行わない。
- 通常のapplySectionDamage()にある後列へのoverflowは維持し、friendly fireだけslot残HPでcapする。
- 同一tickのstale incidentを無視することで、射線外後列への不自然な損害を防止。

## 制約

- applyFriendlyFireDamage/applySectionDamage/buildAttackResolutionをNode harnessへ転記。実update(dt)、実AI移動、Canvas/Workerは含まない。
- blockerの移動・死亡はtick間で状態を更新する固定テスト。

## 次工程

1. No.331/332/333のfriendly-fire回帰を修正版で再実行する。
2. applyFriendlyFireDamage()のslot残HPcapが通常の攻撃・近接damageへ影響していないことを確認。
3. 人間による初見プレイテストは行わない。

**結論：** 同一tickのstale friendly-fire incidentが射線外後列へ損害を与える不具合を修正。blocker死亡後のstale incidentは無視され、次tickで射線が開く。2/2 PASS。
