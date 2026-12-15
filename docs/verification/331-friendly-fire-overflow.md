# No.331：弓兵friendly fireのslot損害・区画HP同期とoverflow修正（2026-12-15）

## 発見した不具合

applyFriendlyFireDamage()が射線上のblocker slotへ適用するダメージを、事前にslotの残HPで上限処理していた。

`Math.min(requestedDamage, blocker.slot.hp)` により、対象slotを倒しきる余剰ダメージがapplySectionDamage()へ渡らず消失していた。既存テストの「余剰を次rankへ」の期待と実装が不一致だった。

## 修正

- blocker slot HPによる事前capを撤去。
- requestedDamage全量をapplySectionDamage()へ渡し、preferred slotを優先した後、既存のrank順overflow処理に委ねる。
- 誤射損害後の区画HP同期、sectionPressure、sectionDisorderの更新は既存処理を維持。
- runFriendlyFireSlotTests()をwindowへ公開し、ブラウザ開発者コンソールから直接実行できるようにした。

## 検証

**production source extraction harness：15/15 PASS。**

Node harnessはintegrated-simulator.htmlから実際の関数定義を抽出して実行する。関数をテスト側へ転記したものではない。Canvas/Worker/実ブラウザtickは含まない。

検証項目：
1. slot位置基準の射線判定（中心位置false positive/negative含む）
2. 最初のblocker選択と同距離時の安定性
3. 死亡slot・全滅slotの除外
4. blocker slot優先の損害適用と次rankへのoverflow
5. blockerの所属区画だけへ損害適用
6. section HP・pressure・disorderの同期
7. 死亡済み・編成から外れた古いslot参照への二重適用防止
8. buildAttackResolution()からのslot ID引継ぎと、遮蔽時の敵側0.35残圧

## 判定

- 余剰ダメージ消失を修正。
- 内部friendly-fire slot testは15/15 PASS。
- 製品コードの変更あり。commit：`9a594b08d90a95eb1895bc55124d61214d0151b2`。
- テスト実行可能化と3ケース追加：`7fdc6a47de6eae1ec4b0091edf984f1345714eb8`。

## 次工程

1. blockerが同一tick内に通常攻撃で倒された場合のfriendly-fire処理順を確認する。
2. 複数弓兵が同一blocker slotへ射撃した場合のダメージ集約・overflowを確認する。
3. 人間による初見プレイテストは引き続きスキップ。

**結論：** slot残HPによる事前capを除去し、余剰誤射ダメージを次rankへ引き継ぐ。production sourceを使った15/15 PASS。
