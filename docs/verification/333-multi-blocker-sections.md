# No.333：複数部隊・複数区画のfriendly-fire blocker選択（2026-12-15）

## 目的

No.331/332で確認したslot単位の誤射処理を、複数部隊が同じ射線上にいる場合と、同一攻撃者が複数区画へ射線を持つ場合へ拡張する。

## 追加検証

1. 射線上に近い部隊nearと遠い部隊farが存在するとき、nearのslotをblockerとして選ぶ。nearのslotが撃破された後、次回の射線判定ではfarへ切り替わる。
2. 同じ対象部隊の上側区画・下側区画に別々の射線があるとき、それぞれ異なるblocker slotを返す。

## 結果

**production source extraction harness：20/20 PASS。**

- 既存18項目（slot特定・damage overflow・同一tick死亡・applyAttackResolutions順序など）を維持。
- 複数部隊のblocker切替：PASS。
- 複数区画の別slot選択：PASS。

## 判断

- blocker探索は部隊中心ではなく、各formation slotの実座標で行われる。
- 最初の部隊が生存している間は最前のslotが遮蔽し、撃破後の次回判定では後方部隊が遮蔽候補になる。
- 区画ごとにsectionCenterを基準として独立に射線判定される。
- 製品コード変更なし（検証ケース追加のみ）。

## 制約

- integrated-simulator.htmlの実関数をNode harnessで抽出実行。
- 連続移動中の射線変化、実弓兵AI、Canvas/Worker E2Eは含まない。

## 次工程

1. 弓兵複数部隊が同じblocker slotを共有する条件で、攻撃順反転後のHP・slot座標が一致するかを確認。
2. その後、弓兵friendly fireの射線変化と移動・再形成を統合した実戦tick検証へ進む。
3. 人間による初見プレイテストは引き続きスキップ。

**結論：** 複数部隊・複数区画のblocker選択と撃破後の次部隊への切替を確認。20/20 PASS。
