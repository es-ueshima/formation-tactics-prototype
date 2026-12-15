# No.334：複数弓兵のfriendly-fire event順序反転（2026-12-15）

## 目的

同じblocker slotに対して複数のfriendlyFire eventが同一tickに発生した場合、batch/eventの処理順序を反転しても最終状態が一致するかを検証する。

## 条件

- 同じblocker unit/slotを指す2つのfriendlyFire event。
- 圧力は10と6、dtは双方1秒。
- blocker slot初期HPは1、次rankは10。
- applyAttackResolutions()へ渡すbatch順序を高圧→低圧と低圧→高圧で反転。
- HP、slot生存状態、sectionPressure、sectionDisorderを比較。浮動小数点差は1e-9以内を同値とする。

## 結果

**production source extraction harness：21/21 PASS。**

- 両順序でblocker slotは0、次rank HPは8.12。
- sectionPressureは1.8。
- sectionDisorderは1.296。
- すべての値が許容誤差内で一致。

初回比較ではJSON文字列の完全一致を用いたため、浮動小数点丸め差（約1e-15）で失敗した。比較を1e-9許容の数値比較に変更し、実値が一致することを確認。

## 判断

- 同じblocker slotへ集まるfriendlyFire eventは、今回の条件で順序依存を生じない。
- No.332で導入した死亡slotから次rankへのoverflow処理は、複数eventの順序反転でも安定。
- 製品コード変更なし（テスト追加のみ）。

## 制約

- 実製品関数applyAttackResolutions()/applyFriendlyFireDamage()/applySectionDamage()を抽出してNode実行。
- 2 event・同一blocker・1区画の比較。複数部隊や異なるblocker間の混在、実AI/Worker E2Eは別途必要。

## 次工程

1. 異なるblocker unit／異なるsectionに複数eventが同時発生する組み合わせを検証。
2. resolveCombatTick()で両陣営のbatch順序を反転し、実際のbuildAttackResolution()を含めたHP・slot座標の一致を確認。
3. 人間による初見プレイテストは引き続きスキップ。

**結論：** 同じblocker slotへの複数friendly-fire eventは、処理順序を反転しても同じ最終状態になる。21/21 PASS。
