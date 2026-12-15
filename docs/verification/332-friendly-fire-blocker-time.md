# No.332：friendly fireで射線blockerが死亡するまでの時間（2026-12-15）

## 目的

No.331で確認した誤射損害を連続tickで適用し、射線を塞ぐ前衛slotが死亡すると弓兵の射線が開通して圧力が戻るか、死亡までの時間がどの程度かを確認する。

## 条件

- 弓兵X：x=0、y=100。盾歩兵A：x=100、y=100。
- 敵側味方Y：x=50、y=100。row0だけが射線から8px以内、row1/row2は11px/22px離す。
- 固定tick：1/60秒。buildAttackResolution→applyFriendlyFireDamageを繰り返す。
- blockerがなくなった時点で停止。

## 結果

**Node.js v22.16.0：1/1 PASS。**

- Yの前衛row0 slotが11,575tickで死亡。
- 経過時間：約192.9秒（約3分13秒）。
- row0死亡後はrow1/row2が射線の8px判定外のためblockerなし。
- Aへの圧力係数は0.35から1.0へ復帰（約2.86倍）。

## 判断

- friendly fireは継続的なchip damageとして射線blockerを排除できる。
- 1射手・1blockerの固定配置では、射線開通まで約3分13秒。10分戦闘の中では長期的な戦況変化であり、即時の射線解消ではない。
- これは固定条件の計算結果であり、複数弓兵・射線・兵士密度・接触・移動で時間は変わる。
- 製品コード変更なし。

## 制約

- buildAttackResolution/applyFriendlyFireDamage/applySectionDamageをNode harnessへ転記。
- AI移動・実update(dt)・弓兵の再配置・他の戦闘損耗は含まない。
- blockerが射線外へ移動する場合は死亡を待たず次の解決で射線が開く。

## 次工程

1. 複数弓兵が同じblockerを射撃した場合の死亡時間を比較。
2. blockerが動く・倒れる・別兵士が射線に入る場合の再選定を検証。
3. 人間による初見プレイテストは行わない。

**結論：** 継続friendly fireで前衛blockerは約3分13秒で死亡し、射線が開通して圧力0.35→1.0へ復帰。1/1 PASS。


## No.334修正後の回帰再確認（2026-12-15）

Node.js 1/1 PASS。row0死亡まで11,575tick（192.9秒）、射線開通を再確認。 No.334のblocker slot残HPcap・stale incident無視を組み込んだテストハーネスで再実行。製品コードの追加変更なし。
