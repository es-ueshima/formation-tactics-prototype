# No.331：friendly fire損害のslot反映・区画HP同期（2026-12-15）

## 目的

No.330で確認したfriendly-fire blockerについて、applyFriendlyFireDamage()が実際にblocker slotへ損害を与え、区画HP・区画圧力・乱れへ同期するかを確認する。blockerの移動・敗走で射線判定が解除されるかも検証する。

## 結果

**Node.js v22.16.0：4/4 PASS。**

1. 弓兵Xの射線を味方Yの前衛slotが遮る。friendlyFire blockerはYのrow0 slot。
2. applyFriendlyFireDamage()でYのblocker slotのみが損傷し、後列slotはこの小損害では変化しない。
3. Yの区画HPはslot HP合計と一致し、sections[2].hpも同値。sectionPressureとsectionDisorderも増加。
4. Yを射線外へ移動するとfriendlyFireが消え、敵Aへの圧力が上昇。
5. Yを敗走扱いにするとblocker候補から除外。
6. NaN damageは0として拒否され、区画HPを壊さない。

## 判断

- 誤射損害は射線を遮った味方の該当slotへ優先適用される。
- slot HP→区画HP→section表示用データが同期する。
- blocker移動・敗走後は射線判定が次回buildAttackResolutionで更新される。
- 製品コード変更なし。

## 制約

- applyFriendlyFireDamage/applySectionDamage/ensureSlotHealthのロジックをNode harnessへ転記。実戦tick、Canvas、Workerは含まない。
- blockerの移動・敗走は次回解決呼出し前に状態を直接変更。実際の連続移動中の同tickタイミングは未検証。

## 次工程

1. 実update(dt)で弓兵が射撃→味方blockerへ損害→blocker死亡→射線開通の一連tickを検証。
2. その後、弓兵以外の兵種・複数射線・側面角度を含める。
3. 人間による初見プレイテストは行わない。

**結論：** friendly fire損害はblocker slotへ反映され、区画HPと同期。blocker移動・敗走後に射線判定も解除される。4/4 PASS。


## No.334修正後の回帰再確認（2026-12-15）

Node.js 4/4 PASS。blocker slot損傷、区画HP同期、移動／敗走後の射線解除を再確認。 No.334のblocker slot残HPcap・stale incident無視を組み込んだテストハーネスで再実行。製品コードの追加変更なし。
