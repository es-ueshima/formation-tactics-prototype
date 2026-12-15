# No.332：同一tick内のblocker死亡と複数弓兵の誤射損害（2026-12-15）

## 発見した問題

No.331でslot HP capを除去した後も、applyFriendlyFireDamage()が「blocker slotがすでに死亡している」場合に即returnしていた。

buildAttackResolution()は同一tickの状態からfriendlyFire eventを先に作る一方、applyAttackResolutions()では通常攻撃ダメージを先に適用し、その後friendlyFireを適用する。そのため、同一tick中に通常攻撃または先行する弓兵射撃でblocker slotが倒れると、後続の誤射イベントが消失する。

## 修正

- blocker's slotが部隊のformationSlotsに存在することは引き続き確認。
- ただし、build時点では生存していたslotが同一tickの解決中に死亡してもreturnしない。
- applySectionDamage()へ同じslot IDをpreferredとして渡す。死亡slotは対象から外れ、残存する前列rankへダメージが引き継がれる。
- 部隊編成から完全に外れた古いslot参照は引き続き拒否。

## 検証

**production source extraction harness：18/18 PASS。**

No.331からの15項目に以下2項目を追加：
- 同一tickでblockerが倒された後、次rankへ誤射損害を継続。
- 同じblocker slotを指す複数射撃が、blocker死亡後も次rankへ累積。

新ケース追加前は15/17。修正後18/18。

- applyAttackResolutions()の実際の順序（通常攻撃ダメージ適用後にfriendlyFireを適用）でも、通常攻撃で倒れたblockerから次rankへ誤射損害が継続することを追加確認。\n\n## 判断

- 同一tickの射撃イベントが、解決順序によって消失する問題を修正。
- blocker slotの死亡は射線判定のスナップショットを取り消さず、残存rankへの損害引継ぎとして処理。
- 編成から除外されたslotへの誤適用は引き続き防止。

## 制約

- 実際のintegrated-simulator.htmlから関数定義を抽出してNodeで実行。
- Canvas/Workerの実ブラウザtick、複数弓兵の実AI照準・移動を含むE2Eではない。

## 次工程

1. applyAttackResolutions()全体で、通常攻撃とfriendlyFireを含む同時ダメージの順序依存が残っていないか確認。
2. 複数blocker・複数区画・複数弓兵のイベントが同一tickに重なる条件を広げる。
3. 人間による初見プレイテストは引き続きスキップ。

**結論：** 同一tick中にblocker slotが死亡しても後続friendly-fire損害を残存rankへ引き継ぐ。18/18 PASS。
