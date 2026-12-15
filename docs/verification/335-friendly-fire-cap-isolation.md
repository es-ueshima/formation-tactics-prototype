# No.335：friendly fire slot capと通常攻撃overflowの分離（2026-12-15）

## 目的

No.334でfriendly fireだけblocker slotの残HPにdamageをcapする修正を行った。通常の近接・接触攻撃で使うapplySectionDamage()の後列overflowが維持されているか、friendly fireだけoverflowしないかを比較する。

## 結果

**Node.js v22.16.0：3/3 PASS。**

1. 通常applySectionDamage()は、preferred前衛slotの残HPを超えるdamageを受けると後列slotへoverflowする（既存挙動維持）。
2. applyFriendlyFireDamage()はblocker slotの残HPでdamageをcapし、後列slotへoverflowしない。
3. 死亡済みblockerへのstale incidentは無視され、後列HP・sectionPressure・sectionDisorder・区画HPを追加変更しない。

## 判断

- No.334修正はfriendly fire専用。通常の接触／攻撃damageのslot配分は変えていない。
- 直撃射線を遮る兵士は個別slotに損害を受け、同じtickに別の矢が届いても死亡済みslotを通じて射線外の後列へ自動damageを伝播しない。
- 製品コード変更なし（No.334修正の回帰確認）。

## 制約

- applySectionDamage/applyFriendlyFireDamageのNode branch-level harness。実戦tick、AI移動、Canvas/Workerは含まない。

## 次工程

1. No.334修正後のNo.331〜333回帰結果を最終資料へ集約。
2. M5の支援／friendly fire複合条件を閉じ、M1統合E2Eが再開可能な環境を整える。
3. 人間による初見プレイテストは行わない。

**結論：** 通常攻撃の後列overflowは維持し、friendly fireだけblocker slot残HPで止まる。3/3 PASS。
