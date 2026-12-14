# M2：即時圧力方式へのslot単位味方誤射接続（2026-12-15）

## 変更概要

統合HTMLの味方誤射遮蔽判定を、部隊中心から生存slotへ変更した。弓兵の即時圧力方式は維持し、個別矢オブジェクト・飛翔時間は導入していない。

変更ファイル：integrated-simulator.html
変更後blob SHA：35494288790878301982b22b9a3c51dc861b4935

## 実装内容

### findFriendlyFireBlocker

- 射線始点は従来どおり攻撃部隊中心。
- 射線終点は従来どおり対象区画中心。
- 遮蔽候補を、同陣営の他部隊の生存soldierSlotsへ変更。
- 射線分への射影tが0.05〜0.95にあるslotを対象とする。
- slot中心と射線分上の最近点の距離が8px以内なら遮蔽候補。
- 最も手前（t最小）のslotを選択。同距離はslotId辞書順で固定。
- 戻り値にunit・slot・point・tを保持する。

### applyFriendlyFireDamage

- blocker.slot.sectionがあれば、その区画へ損害を適用。
- blocker.slot.idを既存applySectionDamageへ渡し、具体slotを優先する。
- 指定slotを倒し切った後の余剰損害は、既存applySectionDamageの次rank配分に従う。
- blocker.slotがない旧形式に対する区画最近傍fallbackは維持。

### 変更していないもの

- 敵側の遮蔽時圧力係数0.35。
- 味方誤射損害係数0.18。
- 攻撃部隊中心→対象区画中心の即時圧力モデル。
- 攻撃頻度・弓兵reach・兵種ステータス。
- slot HP・区画HPの基本配分処理。
- 個別矢・飛翔・着弾・動的遮蔽オブジェクト。

## 回帰テスト

統合HTMLにrunFriendlyFireSlotTestsを追加し、window.__generalBattleTestから呼び出せるようにした。検査は12項目。

1. 部隊中心が射線外でもslotが射線上なら特定。
2. 部隊中心が射線上でもslotが外なら遮蔽しない。
3. 最初に射線を横切るslotを返す。
4. 死亡slotを除外。
5. 同距離slotの選択が配列順不変。
6. 0.18損害を指定slotへ適用し、余剰を次rankへ。
7. slot所属区画へ損害を適用し、区画HPを同期。
8. 別区画へ誤配分しない。
9. 旧中心近似のfalse positiveを解消。
10. 旧中心近似のfalse negativeを解消。
11. buildAttackResolutionのfriendlyFire batchが実slotIdを保持。
12. slot遮蔽後も敵側0.35残圧を維持。

**実際の統合HTMLからfindFriendlyFireBlocker、applyFriendlyFireDamage、applySectionDamage、buildAttackResolution、runFriendlyFireSlotTests等のソースを抽出し、V8上で実行：12/12 PASS。** buildAttackResolutionの周辺依存（generalMods・supportPressureFactor等）はテスト用stubを使用した。

これは製品関数と組み込んだ回帰関数の実行結果だが、ブラウザで統合HTMLを読み込んだ結果ではない。Canvas、DOM連携、実Worker、実際の3対3試合は未検証。

M1 Playwrightランナー（scripts/run-integrated-e2e.py）にも12項目の回帰呼び出しを追加した。ブラウザ遷移可能な環境で実行すると、統合HTML上でこのテストを再確認する。

## 現時点の判定

- [x] slot単位遮蔽・具体slotへの味方誤射接続を統合HTMLへ実装。
- [x] 実際の製品関数を抽出したV8回帰12/12 PASS。
- [ ] Chromiumで統合HTMLを読み込み、runFriendlyFireSlotTests 12/12を確認。
- [ ] No.281・282の再実行。
- [ ] 同一3対3シナリオで、味方誤射対象slot・敵HP・区画HP・死亡slot・突破までの差を計測。
- [ ] 8px半径の妥当性を、実際のslot座標・描画半径・戦闘tickで確認。
- [ ] 10分試合の勝敗・敗走までの通し試験。

## 次工程

1. 統合ブラウザE2Eを実行できる環境で、12項目の組み込みテストを実行。
2. 既存のNo.281/282と戦闘同時性テストを実行し、slot HP・区画HP・順序決定性に副作用がないことを確認。
3. 3対3の固定シナリオで、弓兵が味方盾の背後にいる／盾の隙間から射線が通る／盾が損耗して穴が開く状況を比較。
4. 問題がなければM2を閉じ、次の戦闘全体検証へ進む。

この変更は、ゲームの主役を兵士個人の操作へ移さず、陣形の配置が味方誤射・遮蔽へ反映されるようにする最小接続である。

## 追加の横断回帰（2026-12-15）

M3の突破修正後、最新mainからM2味方誤射slotテストも再抽出して実行し、12/12 PASSを再確認。M2/M3関連の抽出ソース回帰全体は39/39 PASS：[統合結果JSON](data/M2-M3-extracted-source-regression-2026-12-15.json)。

引き続きV8抽出ソース実行であり、統合HTMLのChromium E2Eではない。
