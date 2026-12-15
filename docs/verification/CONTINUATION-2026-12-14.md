# 陣形ゲーム 継続作業チェックポイント（2026-12-14）

対象リポジトリ：`es-ueshima/formation-tactics-prototype`  
対象ブランチ：`main`  
記録時点のHEAD：`9bfb0e8de47d930e10a52e8fc4e8d4a278128260`（No.263作業後の検証記録・README更新コミットはこの後に続く）

## 現在位置

No.299「初見プレイヤーテスト・勝利ルート再現性」の機械検証を継続中。No.263では全弓兵3対3を比較し、両方式とも同時敗走で引き分け。No.264では弓・盾・槍の混成3対3を比較し、弓兵個別矢＋近接即時圧力でも現行方式とほぼ同等の決着時間。No.265では盾スクリーンを射線上へ配置し、個別矢は10,800射すべて味方遮蔽、敵命中0。現行圧力方式は遮蔽時も35%圧力を残す仕様差を確認。No.266では兵士スロット単位の静的幾何を6,588レイで比較し、24px間隔・3列で36.89%の遮蔽率を確認。No.267ではスロット単位遮蔽を混成3対3へ接続し、10,800射中10,794射が味方遮蔽、6射が隙間を通過。次は盾面の向き・射角・隙間・側面射撃を分離する。ユーザー指示により、人間による初見プレイテストはスキップする。実ブラウザ統合E2Eは人間テストとは別項目として残す。

## 今回の追加作業

| 番号 | 内容 | 結果 | 製品コード |
|---|---|---|---|
| 256 | 移動標的・盾列・味方遮蔽を含む個別矢比較 | 450条件。一定速度先読みは命中率を改善。発射間隔は未決定 | 未変更 |
| 257 | 標的の停止・反転・旋回時の先読み安定性 | 60条件・900射。長時間先読みは急な運動変化で外れる | 未変更 |
| 258 | 先読み時間上限 | 180条件・2,700射。0.5秒上限が合成条件の平均で最大だが製品値には採用せず | 未変更 |
| 259 | 速度変化検出・標的切替 | 旧標的の速度履歴を新標的へ引き継ぐと命中率0%。履歴リセットを必要条件化 | 未変更 |
| 260 | 速度推定窓・位置ノイズ・閾値 | 144条件×10 seed＝302,400射。0.5秒窓・1pxノイズ条件が平均85.34%、誤更新0回 | 未変更 |
| 261 | 統合戦闘の標的選択・履歴接続監査 | 弓兵の実標的は敵AI戦略目標ではなく、戦闘tickごとの最近傍射程内敵。矢状態の保存契約が必要 | 未変更 |
| 262 | 個別矢アダプター契約テスト | V8ロジック試験7/7 PASS。標的選択、履歴リセット、飛翔中矢固定、保存再開、同時発射 | 未変更 |
| 263 | 3対3弓兵戦闘比較 | 全弓兵3対3の固定条件。両方式とも同時敗走で引き分け、個別矢14,238射・命中率99.16% | 未変更 |

## 重要な設計判断

- 弓兵の速度履歴は、敵AIの `strategicTargetId` ではなく、各弓兵が実際に選択した射撃標的IDに紐付ける。
- 標的IDが変わったら速度履歴を破棄する。標的なしになった場合もクリアする。
- 発射済みの矢は発射時の標的ID・弾道を保持し、次の射撃標的変更で暗黙に追尾先を変えない。
- 個別矢方式を保存・再開比較するには、矢ID・発射元・標的・位置・速度・残り飛翔状態をシナリオ保存へ含める。
- 両陣営の攻撃は同じ移動後tick状態から生成し、既存の同時攻撃解決を維持する。
- 現時点では個別矢方式を製品コードへ接続しない。DPS同等性と同一3対3フルマッチ比較が先。

## 作業物

- [No.256〜262の検証記録一覧](README.md)
- [No.299継続レポート](299-first-playtest-protocol.md)
- [No.262個別矢アダプター契約テスト](../../no262-projectile-adapter-test.html)

## 次に実施すること

1. 盾面の向き・射角・隙間・側面射撃の命中差を比較する。
2. 味方誤射が盾部隊自身のHP・前線崩壊・支援接続へ与える影響を確認する。
3. 弓兵の標的切替・速度履歴リセットを混成戦闘へ接続する。
4. 区画HP損害の同一基準を校正し、敵AI移動を含む同一3対3へ拡張する。
5. 統合HTMLの攻撃解決・シナリオ保存との整合と実Chromium Canvas/Pointer/Worker/戦闘E2Eは別途残す。人間初見プレイは引き続きスキップ。

## 検証上の注意

No.256〜260は独立した運動学・幾何モデルであり、統合ゲーム本体の実戦結果ではない。No.261はソース監査、No.262は独立アダプターのV8ロジック試験である。いずれも統合HTML全体を実Chromiumで操作したPASSとは扱わない。


## No.263追加チェックポイント（2026-12-14）

- 比較ページ：[no263-3v3-combat-comparison.html](../../no263-3v3-combat-comparison.html)
- 結果：[No.263レポート](263-3v3-bow-combat-comparison.md)／[JSON](data/no299-3v3-bow-comparison-v33.json)
- 固定条件の全弓兵3対3で、現行方式78.45秒、個別矢方式79.10秒。両方式とも同時敗走による引き分け。
- 個別矢は14,238射、14,118命中、24外れ、命中率99.16%、決着時飛翔中96本。
- 製品コード・製品値は未変更。次は混成3対3・盾・遮蔽・AI移動。


## No.264追加チェックポイント（2026-12-14）

- 比較ページ：[no264-3v3-mixed-arms-comparison.html](../../no264-3v3-mixed-arms-comparison.html)
- 結果：[No.264レポート](264-3v3-mixed-arms-comparison.md)／[JSON](data/no299-3v3-mixed-arms-comparison-v34.json)
- 混成3対3（弓・盾・槍各1部隊）。現行全兵種即時圧力は78.45秒、弓兵個別矢＋近接即時圧力は78.80秒。両方式とも2/3部隊敗走。
- 個別矢4,734射、4,710命中、命中率99.49%、決着時飛翔中24本。
- 盾正面防御係数は反映。盾列の矢遮蔽・味方誤射・味方遮蔽・敵AI移動は未実装。
- 製品コード・製品値は未変更。


## No.265追加チェックポイント（2026-12-14）

- 比較ページ：[no265-shield-screen-comparison.html](../../no265-shield-screen-comparison.html)
- 結果：[No.265レポート](265-shield-screen-friendly-fire-comparison.md)／[JSON](data/no299-shield-screen-friendly-fire-v35.json)
- 盾スクリーン配置で個別矢10,800射すべて味方遮蔽、敵命中0、味方誤射損害230.24。
- 現行方式は遮蔽時も敵圧力を35%残し、味方誤射損害224.75。
- 部隊中心24pxの簡易遮蔽モデル。兵士スロット・盾面の向きは未実装。
- 製品コード・製品値は未変更。


## No.266追加チェックポイント（2026-12-14）

- 比較ページ：[no266-shield-screen-geometry.html](../../no266-shield-screen-geometry.html)
- 結果：[No.266レポート](266-shield-slot-geometry.md)／[JSON](data/no299-shield-slot-geometry-v36.json)
- 6,588本の幾何レイ。区画間隔24px・3列で遮蔽率36.89%。16px・3列30.05%、12px・3列24.59%。
- 盾向きは物理遮蔽率ではなく、正面防御係数0.68／反対向き1.0に影響。
- 静的幾何モデル。製品コード・製品値は未変更。


## No.267追加チェックポイント（2026-12-14）

- 比較ページ：[no267-slot-level-projectile-blocking.html](../../no267-slot-level-projectile-blocking.html)
- 結果：[No.267レポート](267-slot-level-projectile-blocking.md)／[JSON](data/no299-slot-level-blocking-v37.json)
- 混成3対3で10,800射中10,794射が味方スロットで遮蔽、6射が隙間を通過。命中率0.06%。
- 味方誤射損害230.11。現行圧力方式225.04。両方式とも180秒で各軍1部隊敗走。
- スロット単位8px判定。製品コード・製品値未変更。


## No.268追加チェックポイント（2026-12-14）

- 比較ページ：[no268-shield-facing-angle-separation.html](../../no268-shield-facing-angle-separation.html)
- 結果：[No.268レポート](268-shield-facing-angle-separation.md)／[JSON](data/no299-shield-facing-angle-v38.json)
- 54条件・810レイ。区画間隔12/16/24px、入射角0/15/30/45/60/75度、盾面正面/側面/背面を比較。
- 身体スロットによる遮蔽率は盾面方向を変えても不変。盾面方向は正面50度以内の被害係数0.68／それ以外1.0だけに作用。
- 24px間隔は45度入射でも一部遮蔽が残るが、固定レーンの静的モデルのため最適間隔とは結論しない。
- 製品コード・製品値は未変更。実Chromium統合E2E未実施。人間初見プレイは指示によりスキップ。


## No.269追加チェックポイント（2026-12-14）

- 比較ページ：[no269-shield-slot-degradation.html](../../no269-shield-slot-degradation.html)
- 結果：[No.269レポート](269-shield-slot-degradation.md)／[JSON](data/no299-shield-slot-degradation-v39.json)
- 中央の盾3スロットへ3射線を集中し、8斉射・24射を追跡。正面向きは遮蔽17／敵通過7、背面向きは遮蔽12／敵通過12。
- スロットHPが0になった次の斉射から対応する射線が通過。正面防御係数0.68は開口を遅らせた。V8＋DOMモックの自己検査5/5 PASS。
- HP・矢損害は挙動確認用の仮値。部隊HP・士気・支援・敵AIは未接続。製品コード・製品値は未変更。


## No.270追加チェックポイント（2026-12-14）

- 対象統合HTML：`integrated-simulator.html` blob SHA `b3e864bac7c0096b6afa9b637a1e67632a750489`
- 結果：[No.270レポート](270-slot-damage-integration-contract.md)／[JSON](data/no299-slot-damage-contract-v40.json)／[テストページ](../../no270-slot-damage-integration-contract.html)
- 現行の味方誤射は区画HP・圧力・乱れだけを更新し、個別兵士スロットHPは持たない。sectionCenterはalive=falseを除外しない。
- スロットHP/maxHP/alive、区画HP同期、死亡スロット除外、セーブ互換の候補契約を定義し、独立V8＋DOMモックで9/9 PASS。
- 製品コードは未変更。次は遮蔽結果から具体的slotIdを返し、個別損耗と区画HPを同期する候補アダプターを検証する。


## No.271追加チェックポイント（2026-12-14）

- 対象統合HTML監査時SHA：`b3e864bac7c0096b6afa9b637a1e67632a750489`
- 結果：[No.271レポート](271-friendly-ray-slot-identification.md)／[JSON](data/no299-friendly-ray-v41.json)／[テストページ](../../no271-friendly-ray-slot-identification.html)
- 現行遮蔽は部隊中心と区画中心の線分に対して味方部隊中心半径24を判定し、個別slotIdは返さない。
- 射手スロット→予測着弾点の線分上で最初の生存味方スロットを返す候補アダプターを作成。具体slotIdだけの損耗、区画HP同期、後方スロットへの遮蔽移行、射線開口を9/9 PASS。
- 製品コード未変更。次は複数射手・同時射撃・標的切替の処理順依存を検証する。


## No.272追加チェックポイント（2026-12-14）

- 結果：[No.272レポート](272-simultaneous-arrow-resolution.md)／[JSON](data/no299-simultaneous-arrow-v42.json)／[テストページ](../../no272-simultaneous-arrow-resolution.html)
- 同tick開始時の生存スロットで全矢の遮蔽先を先に確定し、slotIdごとに損害を集約してから一括適用する候補ルールを検証。
- 同じtick中にスロットHPが0になっても、そのtickの後続矢は同じスナップショットで遮蔽。次tickから射線が開く。
- 配列順逆転でも結果不変、別射線は別スロットへ割当。V8＋DOMモック6/6 PASS。製品コード未変更。
- 次は標的切替時の速度履歴リセットと予測着弾点の同時解決を検証。


## No.273追加チェックポイント（2026-12-14）

- 結果：[No.273レポート](273-target-switch-velocity-reset.md)／[JSON](data/no299-target-switch-v43.json)／[テストページ](../../no273-target-switch-velocity-reset.html)
- No.267独立射撃ハーネスはattackerId|targetIdで速度履歴を保持するため、A→B→Aで古いA履歴を再利用し得る。
- 射手ごとの現在標的を記録し、標的切替時にその射手の全履歴を破棄。初回観測速度0、同一標的継続時のみ速度履歴を利用する候補ルールを4/4 PASS。
- 製品コード・製品値未変更。次は予測着弾点とNo.271/272の遮蔽・同時解決を接続する。


## No.274追加チェックポイント（2026-12-14）

- 結果：[No.274レポート](274-predicted-impact-snapshot.md)／[JSON](data/no299-predicted-impact-v44.json)／[テストページ](../../no274-predicted-impact-snapshot.html)
- 発射時にtargetId・予測着弾点・遮蔽slotIdを固定し、飛翔中の標的位置変化・射手の標的切替で既発射矢を再標的化しない候補モデルを検証。V8＋DOMモック5/5 PASS。
- 飛翔中に遮蔽兵が移動・死亡した場合の実衝突、矢が遮蔽先消失後にどう進むかは未解決。製品コード・製品値未変更。


## No.275追加チェックポイント（2026-12-14）

- 結果：[No.275レポート](275-inflight-dynamic-blocking.md)／[JSON](data/no299-inflight-dynamic-v45.json)／[テストページ](../../no275-inflight-dynamic-blocking.html)
- 発射時は標的ID・予測着弾点を固定し、飛翔中は現在の生存スロット位置で衝突判定する候補モデルを4/4 PASS。
- 味方が接触前に射線外へ移動・死亡すれば矢は継続し、飛翔中に味方が射線へ入れば新たに遮蔽する。
- 製品コード・製品値未変更。次は全陣営の最初の接触点と敵着弾・ミス処理を確認し、No.272同時解決規則と統合する。


## No.276追加チェックポイント（2026-12-14）

- 結果：[No.276レポート](276-first-contact-all-slots.md)／[JSON](data/no299-first-contact-v46.json)／[テストページ](../../no276-first-contact-all-slots.html)
- 味方・敵の全生存スロットから、矢の線分上で最初に接触するスロットを選択。味方先行は誤射、敵先行は敵命中、接触なしはミス。死亡スロット除外・配列順不変を5/5 PASS。
- 製品コード・製品値未変更。次は接触後の盾面防御と同時矢の損害集約を検証する。


## No.277追加チェックポイント（2026-12-14）

- 結果：[No.277レポート](277-slot-damage-shield-facing.md)／[JSON](data/no299-slot-damage-shield-v47.json)／[テストページ](../../no277-slot-damage-shield-facing.html)
- 盾面正面50度以内0.68倍、側面・背面1.0倍。盾以外の兵種は補正対象外。
- 同tickの接触先確定→slotId別損害集約→一括反映を維持し、配列順不変を確認。
- 区画HPをslot HP合計へ同期。死亡slotは次tickから接触候補外。独立V8試験9/9 PASS。
- 製品コード・製品値未変更。次は区画崩壊・前線崩壊・敗走・支援伝播の接続を検証する。


## No.278追加チェックポイント（2026-12-14）

- 結果：[No.278レポート](278-section-collapse-propagation.md)／[JSON](data/no299-section-collapse-v48.json)／[テストページ](../../no278-section-collapse-propagation.html)
- 統合HTMLのsectionCenterがalive=falseを除外しないこと、syncSlotLifeが区画HPだけで全slotを生存扱いにすることを確認。個別HP接続時の修正必須点。
- 区画HP0→穴・乱れ100、4/5区画喪失→敗走、敵の穴背後進入→突破危険、支援0.55倍、隣接圧力32%拡散、軍崩壊タイマーを独立モデルで12/12 PASS。
- 製品コード未変更。次はslot HP・セーブ互換・統合接続契約を検証する。


## No.279追加チェックポイント（2026-12-14）

- 結果：[No.279レポート](279-slot-hp-save-compatibility.md)／[JSON](data/no299-slot-hp-save-v49.json)／[テストページ](../../no279-slot-hp-save-compatibility.html)
- schemaVersion 1を維持したoptional slot hp/maxHp/alive拡張とsection HP合計一致を検証。
- schemaVersion 1の旧セーブは区画HPを均等配分して移行。slot配列なしの旧形式、死亡slot、非均等HP、入力不正、保存再読込を13/13 PASS。
- 旧セーブから兵士単位の過去損耗位置は復元不能。移行時のみ均等配分する。
- 製品コード未変更。次は統合HTMLとWorker snapshotの接続契約を検証する。


## No.280追加チェックポイント（2026-12-14）

- 結果：[No.280レポート](280-worker-slot-hp-compatibility.md)／[JSON](data/no299-worker-slot-hp-v50.json)／[テストページ](../../no280-worker-slot-hp-compatibility.html)
- integrated-simulator-worker.jsを更新。schemaVersion 1を維持し、旧slot HPなしsnapshotと新optional hp/maxHp/alive形式を両方受理。
- 部分欠落・負値・alive不整合・section HP合計不一致・maxHp不正・ID重複を拒否。Node.js V8 VM Worker handler試験10/10 PASS。
- Workerの検証処理のみ変更。統合HTMLの戦闘処理・slot HP接続・実Chromium E2Eは未実施。
- 次は統合HTMLへのslot HP接続と保存読込回帰。


## No.281追加チェックポイント（2026-12-14）

- 結果：[No.281レポート](281-integrated-slot-hp.md)／[JSON](data/no299-integrated-slot-hp-v51.json)／[ブラウザテスト](../../no281-integrated-slot-hp-tests.html)
- integrated-simulator.htmlへslot hp/maxHp/aliveを追加し、接触slot優先の損害配分を実際の攻撃解決へ接続。
- slot死亡後の余剰損害は次rankへ伝播。死亡slotは接触・中心・陣形anchor・押し合い・姿勢変換から除外。
- section HPはslot HP合計と同期し、syncSlotLifeで死亡slotを復活させない。
- schemaVersion 1を維持。旧alive-onlyセーブは区画HPをslotへ均等配分。新形式の不正値・部分欠落・合計不一致・ID重複を拒否。
- 独立V8ロジック検査10/10 PASS。Worker validator互換ロジック3/3 PASS。
- Chromium統合E2Eは未実施。次はNo.281ブラウザテストページと実戦の損害→死亡→突破→敗走を確認する。


### No.281テスト追加追補

- 統合テストページは17項目に拡張。実際のbuildAttackResolution→applyAttackResolutions経路に加え、既存の統合戦闘フロー6項目（区画損耗・押し出し・乱れ・穴・突破・敗走）をslot HP接続後の回帰対象に含めた。
- 同じ戦闘resolverを使った独立V8 fixtureは1/1 PASS。ブラウザiframeテストはまだ未実行。


## No.282追加チェックポイント（2026-12-14）

- 結果：[No.282レポート](282-slot-hp-stress-tests.md)／[JSON](data/no299-slot-hp-stress-v52.json)／[ブラウザテスト](../../no282-slot-hp-stress-tests.html)
- 決定的な損害を5000回適用し、HP範囲・alive整合・区画HP合計一致を維持。19回ごとに同期。
- 全slot死亡後も100回同期して復活なし。最終的に15 slot・5区画HPがすべて0、負値なし。
- 6部隊のschemaVersion 1 JSON保存読込でslot hp/maxHp/alive完全一致。V8ストレス検査4/4 PASS。
- ChromiumブラウザE2Eは未実施。次はNo.281/282のブラウザテストと10分相当の固定tick戦闘を確認する。


## マスターロードマップ更新（2026-12-14）

過去の設計資料・No.別検証記録・最新mainの実装状態を照合し、[統合残課題ロードマップ v2](MASTER-ROADMAP-2026-12-14.md) を作成。今後の実行順はM0〜M8で管理し、旧No.番号の重複・古いチェック欄に依存しない。次の着手はM1（統合HTMLの実ブラウザE2E環境確立）。人間による初見プレイテストはユーザー指示により引き続きスキップ。

## M1 継続チェックポイント：Chromium E2Eランナー追加

- 実行用Playwrightスクリプト：scripts/run-integrated-e2e.py
- 手順・範囲・制約：docs/verification/M1-browser-e2e-runner.md
- 同一originのlocalhost HTTP配信で、統合HTML／Canvas／Pointer／移動Worker／再編Worker／No.281（17項目）／No.282（4項目）をまとめて検査する構成を追加。
- Pointerの起点座標は固定ピクセルではなく、Canvasの現在のCSS寸法から初期A部隊の前列slot位置を算出するようにした。
- この実行環境ではChromiumのfile://およびlocalhost遷移がnet::ERR_BLOCKED_BY_ADMINISTRATORで拒否された。ゲーム側のテスト結果は未取得。PASSを付けない。
- 次回再開時は、ブラウザ遷移可能な環境で python scripts/run-integrated-e2e.py を実行し、artifacts/browser-e2e/latest-report.json を確認する。
- M1は未完了。10分戦闘・勝敗までの全通し、3 Workerの失敗／キャンセル／古いtaskId検査も残る。

- 追加でPlaywright page.set_content経由のChromium実行を行い、No.299の独立Pointer fixtureだけは3/3 PASS（ドラッグ、経路編集、pointercancel）、pageerror 0件を確認。記録：docs/verification/data/no299-pointer-fixture-chromium-2026-12-14.json。
- この結果は統合HTMLのCanvas操作・No.281/282・製品WorkerのPASSではない。統合HTMLのE2Eは引き続き未実施。

## 2026-12-15 継続チェックポイント：M2 No.300候補解決器

- 新規独立テストページ：no300-arrow-resolution-contract.html
- レポート：docs/verification/300-arrow-resolution-contract.md
- 実行結果：docs/verification/data/no300-arrow-resolution-contract-chromium-2026-12-15.json
- No.271/272/275/276/277の候補規則を一つの候補解決器へ統合。
- Chromium 144 + Playwright page.set_contentで14/14 PASS、pageerror 0件。
- 初回にテスト側の盾向き・損害期待値を修正。ゼロ長線分は衝突なしに変更し、14/14を再確認。
- これは独立候補アダプターのみ。製品HTML・Canvas・Worker・No.281/282は未実行。製品コード・製品パラメータ未変更。
- M2ロードマップへ候補解決器テスト完了を追記。残りは攻撃量の公平な校正、盾間隔／入射角／損耗／移動中遮蔽の同一条件比較、製品接続要否判断。
- 次回はM2の比較モデルを進める。M1統合HTML E2Eは未完了のまま。人間による初見プレイテストはスキップ継続。

## 2026-12-15 継続チェックポイント：M2 No.301遮蔽幾何比較

- テストページ：no301-shield-screen-geometry-comparison.html
- レポート：docs/verification/301-shield-screen-geometry-comparison.md
- 結果JSON：docs/verification/data/no301-shield-screen-geometry-comparison-chromium-2026-12-15.json
- No.268と同じ15レイ配置で、現行の部隊中心24px近似とslot中心8px判定を比較。
- 54条件・810 ray rows、ユニークな幾何レイ270本。slot判定103/270（38.1%）、部隊中心近似54/270（20.0%）。18幾何条件中10条件で差があり、すべてslot判定の遮蔽数が多い。
- Chromium 144 + Playwright page.set_contentで4/4 PASS、pageerror 0件。
- 静的幾何のみ。戦闘DPS・矢飛翔・HP損耗・製品コードは未変更。
- M2の次は、遮蔽slot損耗・死亡後の開口、即時圧力0.35倍とslot誤射損害の共通攻撃予算校正を進める。個別矢方式採用とslot単位誤射導入は分けて判断する。

## 2026-12-15 継続チェックポイント：M2 No.302攻撃予算比較

- テストページ：no302-attack-budget-comparison.html
- レポート：docs/verification/302-attack-budget-comparison.md
- 結果JSON：docs/verification/data/no302-attack-budget-comparison-chromium-2026-12-15.json
- No.301の同一270幾何レイ条件を使用。54条件・810正規化射撃、1射1.0の仮攻撃予算。
- 方式別の平均（1条件15射あたり）：現行中心近似＝敵13.050／味方0.540、slot遮蔽＋即時圧力＝敵11.281／味方1.030、slot遮蔽＋個別矢物理停止＝敵9.278／味方0.916。
- Chromium 144 + Playwright page.set_contentで5/5 PASS、pageerror 0件。
- これは静的1斉射の正規化計算。DPS・フル戦闘・製品バランスではない。製品コード未変更。
- M2の暫定第一候補は、現行即時圧力と0.35残圧を維持し、味方遮蔽の対象slotだけ具体化する案A。個別矢方式の採否とは分離。統合HTMLの実攻撃式とslot HPを使ったフルtick比較が次の必須工程。

## 2026-12-15 継続チェックポイント：M2候補Aを統合HTMLへ接続

- 製品変更：integrated-simulator.html
- 実装記録：docs/verification/M2-friendly-fire-slot-integration.md
- 変更後blob SHA：35494288790878301982b22b9a3c51dc861b4935
- findFriendlyFireBlockerを部隊中心24px近似から生存slot中心8px判定へ変更。最初に射線を横切るslotを返し、同距離はslotId順で決定。
- applyFriendlyFireDamageはblocker.slot.sectionを使い、blocker.slot.idをapplySectionDamageへ渡す。敵側0.35残圧・味方0.18損害・即時圧力モデルは維持。個別矢・飛翔状態は導入していない。
- runFriendlyFireSlotTestsを統合HTMLに追加。中心誤判定、死亡slot除外、順序不変、具体slot損害、次rank overflow、buildAttackResolution経由のslotId保持、0.35残圧維持など12項目。
- 実際の統合HTMLから関数群とbuildAttackResolutionを抽出し、V8で周辺依存stubを与えて実行：12/12 PASS。これは実ブラウザE2Eではない。
- scripts/run-integrated-e2e.pyに12項目の回帰実行を追加。
- 次回はブラウザ遷移可能な環境で統合HTMLを実行し、12/12、No.281/282、実戦tickを確認。M2はまだ未完了。

## 2026-12-15 継続チェックポイント：M3突破回廊・実通過修正

- 製品変更：integrated-simulator.html（現在のblob SHAはmainで再確認すること）
- 実装・検証記録：docs/verification/M3-breakthrough-corridor-and-traversal.md
- updateBreakthroughRiskを、穴中心からの距離115pxだけで判定する方式から、後方奥行き24〜115px＋穴回廊横幅で判定する方式へ変更。
- 連続した喪失区画が増えると回廊半幅を24px＋16pxずつ拡張。
- 重要な不具合：findBreachPlanのphase切替はgapCenterから20px未満、update(dt)の敵移動は目的地から24pxで停止。敵はapproachからrearへ切り替われず停止していた。閾値を24.5px以内に変更して整合。
- runBreakthroughCorridorTests 7/7、runEnemyBreachTraversalTests 5/5、既存runEnemyBreachTests 9/9、runIntegratedBattleFlowTests 6/6をV8抽出実行で確認。UI／一部周辺依存はstub。
- M1 Chromiumランナーに突破回廊7項目・実通過5項目を追加。実ブラウザの統合HTML実行は未確認。
- 次回は統合HTML ChromiumでM1全テストを実行し、3対3の実際の敵AI移動・穴通過・突破敗走を確認する。

## 2026-12-15 継続チェックポイント：M2/M3横断回帰39/39

- 最新製品HTML blob SHA：c04a51fcf77f29d7a06a4777be99fc1f1bde9736
- 横断結果JSON：docs/verification/data/M2-M3-extracted-source-regression-2026-12-15.json
- M2味方誤射slot：12/12 PASS
- M3突破回廊：9/9 PASS
- 敵突破実通過：5/5 PASS
- 既存敵AI突破：9/9 PASS
- 統合戦闘フロー：6/6 PASS
- 合計45/45 PASS。いずれもV8で製品関数を抽出実行し、一部UI／一般補正／support／幾何依存をstub化。Chromium統合HTML E2Eではない。
- 重要修正：突破接近phaseの閾値20pxが移動停止距離24pxより小さく、敵がgapCenter手前で停止していた。閾値を24.5px以内へ修正し、実際の穴通過→後方進入→守備側突破敗走を確認。
- updateBreakthroughRiskを穴回廊の奥行き・横幅で判定するよう変更。穴の横へ外れた敵の誤突破判定を抑制。
- 次はM1 Playwrightランナーをブラウザ遷移可能な環境で実行。12/7/5項目の組み込み回帰、No.281/282、Worker、実3対3を確認する。人間による初見テストは引き続きスキップ。

- 追加で突破危険の回復テスト2件を実装：守備側の再編で穴が閉じた場合、敵が回廊外へ離れた場合の両方で危険が減衰することを確認。回廊テストは9/9へ更新。
- 最新抽出ソース横断回帰：41/41 PASS。結果JSON docs/verification/data/M2-M3-extracted-source-regression-2026-12-15.json。

- さらに実際のupdate(dt)関数を通すrunEnemyBreachUpdateLoopTestsを追加。移動先選択・24px停止距離・速度36px/s・findBreachPlan・updateBreakthroughRiskを通し、穴通過→守備側突破敗走を4/4 PASS。接触・戦闘・UI・Worker依存はstub。
- M1 Playwrightランナーに実update(dt)突破テスト4項目を追加。M1ブラウザ実行は未実施。
- 最新のM2/M3抽出ソース横断回帰は45/45 PASS。結果JSONは docs/verification/data/M2-M3-extracted-source-regression-2026-12-15.json。


## 2026-12-15 継続チェックポイント：実update(dt)突破回帰を追加

- 最新integrated-simulator.html blob SHA：7b7a0460d607c28d8028cb94547568d541ef4a88
- runEnemyBreachUpdateLoopTestsを製品HTMLへ追加し、実際のupdate(dt)の敵移動分岐を通す4項目をV8で実行：4/4 PASS。
- approach→rear、穴中心線通過、守備側突破敗走、速度上限を確認。戦闘・UI・Worker・全軍命令依存はstub。
- M1 Playwrightランナーに実update(dt)テストを組み込み済み。統合HTML Chromium E2Eは未実施。
- M2/M3抽出ソース横断回帰は45/45 PASS。JSON：data/M2-M3-extracted-source-regression-2026-12-15.json。
- M1ランナー資料の回廊テスト数を9項目へ訂正。
- 次はブラウザ遷移制限のない実行環境でランナーを実行する。それができない場合は、M2の弓／盾の攻撃経路・slot HP・区画HP同期の静的監査とV8テストを続行し、Chromium未実施を明示する。


## No.303追加チェックポイント（2026-12-15）

- 結果：[No.303レポート](303-multi-ray-shield-geometry.md)／[比較ページ](../../no303-multi-ray-shield-geometry.html)／[Chromium結果JSON](data/no303-multi-ray-shield-geometry-chromium-2026-12-15.json)。
- 合成5区画×3列の弓兵15slot・敵15slotで、代表射線5本と複数射線225本を比較。
- 全面盾列：代表線5/5、複数射線145/225（64.4%）。
- 中央1区画欠損：代表線4/5、複数射線86/225（38.2%）。
- 中央3区画欠損：代表線2/5、複数射線18/225（8.0%）。
- 横11pxずれ：代表線0/5、複数射線132/225（58.7%）。
- Chromium + Playwright page.set_contentで6/6 PASS、pageerror 0件。独立幾何モデルであり、統合HTML E2Eではない。
- 製品コード・製品値は未変更。次は現行mainの実formationSlotsを使った同一比較、続いてslot損耗による遮蔽開口と計算量を検証する。

## 再開時の基準点（2026-12-15）

- No.303のテストページ・レポート・結果JSON追加後のmain commit：`c88e53081e4bb44320ae76ccc83915f5bee35496`。
- 主な製品ソースblob：integrated-simulator.html `7b7a0460d607c28d8028cb94547568d541ef4a88`、integrated-simulator-worker.js `f6474f0891fa08b086aae2d6c009960b14b78df9`、integrated-global-movement-worker.js `aaf0ce13e802a47fed8b7d7819f01d3d6d1791a2`、integrated-global-reform-worker.js `e82a6593672a62f095fb0b645498f20985134a4f`。
- GitHub Actionsは使わない。人間による初見プレイテストは引き続きスキップ。実Chromium統合HTML E2Eは未完了。


## No.304追加チェックポイント（2026-12-15）

- 結果：[No.304レポート](304-real-formation-slot-ray-comparison.md)／[比較ページ](../../no304-real-formation-slot-ray-comparison.html)／[Chromium結果JSON](data/no304-real-formation-slot-ray-comparison-chromium-2026-12-15.json)。
- 現行mainのsectionLocal・5区画×3列・列depth・陣営向き・sectionCenter・代表線判定式を再現した独立モデル。ユニット中心は比較用に再配置し、製品関数をそのままimportしたわけではない。
- Chromium 144.0.7559.96で8/8 PASS、pageerror 0件。
- 全面盾列225/225遮蔽。中央1区画欠損166/225（73.8%）、中央3区画欠損38/225（16.9%）。
- 横11px/22pxずれは代表線5/5のまま、複数射線96.0%/88.0%。代表線は部分遮蔽率を表現できない。
- 中央前列slotを1人失っても他列が遮蔽するため、遮蔽率は変化しなかった。
- No.303の横11pxずれfalse negativeは合成配置固有。現行形状では再現しないため一般化しない。
- 225射線×15遮蔽slotの1回評価は2,000回平均約0.176ms（slot生成込み）。製品の実tick・複数部隊性能ではない。
- 製品コード・製品値未変更。次は実formationSlotsを製品関数から取得して実攻撃tick・slot損耗へ接続する。

## 再開時の基準点（No.304成果物・ページ修正後）

- main commit：`e2914c782ff922e04695f62bd9c08ba7298ead31`。
- No.303・No.304は独立幾何モデルのChromium検証。統合HTML E2Eではない。
- M1統合ブラウザE2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.305追加チェックポイント（2026-12-15）

- 結果：[No.305レポート](305-live-slot-attrition.md)／[比較ページ](../../no305-live-slot-attrition.html)／[Chromium結果JSON](data/no305-live-slot-attrition-chromium-2026-12-15.json)。
- 現行mainの攻撃ペア・攻撃解決・味方誤射・slot HP配分関数を抽出したChromiumハーネスで600秒・36,000tick、11/11 PASS。
- A弓兵15slot、B盾兵14slot（gapExpand=36）、X敵15slot。143攻撃ペア。
- 600秒で盾兵Bは8slot死亡、HP合計500→223.5。中央2区画が0HP、中央区画23.536HP。代表線遮蔽5/5→1/5、slot別遮蔽215/225→89/225。
- 420秒で遮蔽イベント5区画→1区画。遮蔽slot死亡後は次列へ切り替わり、区画全滅で遮蔽がなくなる。
- 同じ配置・HPの通常歩兵対照も600秒実行し、最終HP・slot状態・遮蔽slot IDが盾兵と完全一致。
- **現行仕様は盾だけが矢を遮るのではなく、全味方slotが兵種非依存で身体遮蔽する。** shield frontGuard=.68は味方誤射経路には適用されない。
- Chromium 144.0.7559.96、pageerror 0件。将軍・支援・圧力拡散はstub。敵側損害・押し戻し・移動・AIは未実施。統合HTML E2Eではない。
- 製品コード・製品値は未変更。

## 再開時の基準点（No.305成果物追加後）

- main commit：`f5c31bb8837126e1ed7f603245220a5d49d3a619`。
- 次は盾の正面防御と身体遮蔽の分離、複数弓兵・複数遮蔽部隊の同tick損害集約、移動・旋回中の遮蔽変化を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.306追加チェックポイント（2026-12-15）

- 結果：[No.306レポート](306-multi-archer-crossfire.md)／[比較ページ](../../no306-multi-archer-crossfire.html)／[Chromium結果JSON](data/no306-multi-archer-crossfire-chromium-2026-12-15.json)。
- 2弓兵・盾兵B・敵Xで600秒を2配置×units順2通り、計4シミュレーション。8/8 PASS。
- 近接配置C=(150,160)：A/C攻撃pair143/128、friendlyFire event216,483。A/C各1slot死亡、B11slot死亡。被遮蔽eventはA15,694、C15,694、B185,095。
- ずらし配置C=(130,190)：A/C攻撃pair143/20、event188,326はすべてBが受け、A/Cは損耗なし。B12slot死亡。
- units配列順を逆転しても2配置とも全slot HP・alive・部隊HP・event集計が一致。配列順依存は確認されなかった。
- 弓兵同士の相互遮蔽が発生し、配置を離すと回避できる一方、Cの攻撃pair数が減る。射手配置にトレードオフがある。
- 将軍・支援・圧力拡散はstub。敵側HP・移動・押し戻し・AIは未実施。統合HTML E2Eではない。製品コード・製品値は未変更。

## 再開時の基準点（No.306成果物追加後）

- main commit：`3b4f70f6e8b70941a245820714dcb4906bed8c0e`。
- 次は盾のfrontGuardと身体遮蔽を分離した正面／側面／背面比較、3部隊以上の弓兵、移動・旋回中の遮蔽変化。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.307追加チェックポイント（2026-12-15）

- 結果：[No.307レポート](307-shield-frontguard-body-occlusion.md)／[比較ページ](../../no307-shield-frontguard-body-occlusion.html)／[Chromium結果JSON](data/no307-shield-frontguard-body-occlusion-chromium-2026-12-15.json)。
- 正面・側面・背面からの攻撃をshield/infantryで比較。7/7 PASS。
- 盾/歩兵の受圧力合計比：正面0.7838、背面0.8933、側面0.9315。各区画はfrontGuard式と一致。
- 盾の向きを反転、またはtroopTypeをinfantryへ変更しても身体遮蔽blocker IDは不変。
- frontGuard=.68は正面被害軽減、身体遮蔽は全兵士共通のslot位置判定であり、別ルールとして動作している。
- 製品コード・製品値は未変更。将軍・支援・圧力拡散はstub、敵側HP適用・移動・AIは未実施。

## 再開時の基準点（No.307成果物追加後）

- main commit：`38f47d145c348ac4fb1be6196ca49802048a9127`。
- 次は全兵士／盾兵のみ／盾面方向考慮の身体遮蔽候補比較、移動・旋回中の遮蔽変化、3部隊以上の弓兵を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.308追加チェックポイント（2026-12-15）

- 結果：[No.308レポート](308-body-occlusion-candidates.md)／[比較ページ](../../no308-body-occlusion-candidates.html)／[Chromium結果JSON](data/no308-body-occlusion-candidates-chromium-2026-12-15.json)。
- all-body／shield-only／shield-front-onlyの3候補を4配置で比較。Chromium 6/6 PASS。
- 味方矢が敵向き盾の背後から来る場合、shield-front-onlyは0/225だがall-bodyは225/225。通常歩兵が射線上の場合、all-bodyは225/225、shield-onlyは0/225。
- 敵矢が盾正面から来る場合は盾面候補も225/225。盾を反転すると盾面候補だけ0/225。
- 身体遮蔽と盾面防御は別ルールにするのが一貫する。製品コード・製品値は未変更。最終採用は未決。

## 再開時の基準点（No.308成果物追加後）

- main commit：`eaaba957d8741f42306872b9647a8ea02a3b7c3e`。
- 次は陣形の回転中に遮蔽slotがどう変わるか、3部隊以上の弓兵・遮蔽連鎖、移動中の射線変化を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.309追加チェックポイント（2026-12-15）

- 結果：[No.309レポート](309-shield-rotation-occlusion.md)／[比較ページ](../../no309-shield-rotation-occlusion.html)／[Chromium結果JSON](data/no309-shield-rotation-occlusion-chromium-2026-12-15.json)。
- 盾部隊を-90°〜180°の10角度で静的回転。Chromium 6/6 PASS。
- 身体遮蔽は代表線5/5を維持、slot別216〜225/225。遮蔽担当slot IDは角度により変化。
- 盾面方向候補は0°で0/225、120°で96/225、150°で217/225、180°で225/225。
- 回転だけで大きな身体遮蔽の開口は起きなかった。実移動worker・旋回速度・隊列変形は未検証。製品コード・製品値未変更。

## 再開時の基準点（No.309成果物追加後）

- main commit：`554ceada543f6bfd2ea5a4f1690ad8bfc3557fdb`。
- 次は現行transformFormationSlots・移動workerを使った実回転、旋回速度・formationLag・formBuff解除と遮蔽の関係を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.310追加チェックポイント（2026-12-15）

- 結果：[No.310レポート](310-transform-formation-slots-rotation.md)／[比較ページ](../../no310-transform-formation-slots-rotation.html)／[Chromium結果JSON](data/no310-transform-formation-slots-rotation-chromium-2026-12-15.json)。
- 現行mainからupdateSectionGeometry()とtransformFormationSlots()をそのまま抽出し、0/45/90/135/180度を実行。7/7 PASS。
- slot位置は静的参照形状と1e-8以内で一致。slot間距離・ID・HP/aliveを維持。
- translation+rotation（215,130,0°→240,150,90°）も一致。
- 身体遮蔽は代表線5/5、slot別216〜225/225。盾面方向候補は0°0/225→180°225/225。
- ただしglobalMoveWorker・route追従・角速度制限・formationLag/formBuff解除・実戦tickは未検証。製品コード・製品値未変更。

## 再開時の基準点（No.310成果物追加後）

- main commit：`4c756411c655968213e5c03d9d8538306ea902bf`。
- 次はglobalMoveWorkerからtransformFormationSlotsへの接続、route pivotと旋回速度制御、formationLag/formBuff解除の実挙動を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.311追加チェックポイント（2026-12-15）

- 結果：[No.311レポート](311-moveblue-high-speed-formbuff.md)／[比較ページ](../../no311-moveblue-high-speed-formbuff.html)／[Chromium結果JSON](data/no311-moveblue-high-speed-formbuff-chromium-2026-12-15.json)。
- 現行moveBlue・transformFormationSlots・updateSectionGeometry・updateFormationBuffを抽出して組み合わせ実行。8/8 PASS。
- 高速（moveSpeed200/turnSpeed3）：37tick、turn22tick、警告10回、最大lag約0、formBuff常時true。
- 低速（50/0.5）：139tick、turn0tick、最大lag約0、formBuff常時true。
- pivot anchor誤差2.84e-14px以下。両route完了。
- **仕様との不一致候補：** 高速旋回警告は出るが、剛体変換のため一時変形もformBuff解除も発生しない。高速旋回時の一時変形／効果解除は現在未実装。製品コード・製品値は未変更。

## 再開時の基準点（No.311成果物追加後）

- main commit：`71a5b2ad6e6f5e691767f151da58e9804b105e01`。
- 次はglobalMoveWorkerのsimulateRoute()とmain moveBlue()の終端姿勢・時間整合、続いて高速旋回lag候補とformBuff解除しきい値を比較する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.312追加チェックポイント（2026-12-15）

- 結果：[No.312レポート](312-worker-main-route-parity.md)／[比較ページ](../../no312-worker-main-route-parity.html)／[Chromium結果JSON](data/no312-worker-main-route-parity-chromium-2026-12-15.json)。
- worker simulateRoute()とmain moveBlue()/transformFormationSlots()を4 routeで比較。4/4 PASS。
- anchor中心・前後頂点・複数waypointを含み、worker/mainのsample数・duration・全slot位置が一致。最大誤差2.34e-13px。
- 単独routeの予測・実移動整合は確認。3部隊同時plan()・delay・globalStartAt・衝突回避後の実移動は未検証。
- 製品コード・製品値は未変更。

## 再開時の基準点（No.312成果物追加後）

- main commit：`893d3fd9aec9ff86366c0c39ddff41fb9b55d897`（No.312 JSON追加時点。以降のREADME・監査・ロードマップ・継続資料更新コミットが後続する）。
- 次はglobalMoveWorkerの3部隊同時plan()とmain globalStartAt適用を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.313追加チェックポイント（2026-12-15）

- 結果：[No.313レポート](313-three-route-delay-integration.md)／[比較ページ](../../no313-three-route-delay-integration.html)／[Chromium結果JSON](data/no313-three-route-delay-integration-chromium-2026-12-15.json)。
- worker plan()のdelayをmainへ適用し、3部隊同時移動を検証。修正前はdelay=.5秒のB/Cが開始tickで1tick先行、最大4.32pxずれ。
- integrated-simulator.htmlのmoveBlue()開始条件を`elapsed<=m.globalStartAt+1e-9`へ修正（commit d194d9c26e4cb2a82b1cf6016ea49c587c34b162）。
- 修正後、3部隊全slotのworker/main軌道誤差は5.12e-13px以下。A-B/A-C/B-Cの最小間隔も一致。5/5 PASS。
- 製品変更は1箇所のみ。別route・routed再予約・既存route追加は未検証。

## 再開時の基準点（No.313成果物追加後）

- 直近の製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`。
- No.313検証ページ・レポート・JSON追加commit：`db7ccf314f4fbe78ccf18e005069e9ea6ca81efb`。その後README・監査・ロードマップ・継続資料を更新。
- 次はroutedによる再予約、既存route進行中の新規route追加、複数waypointの3部隊衝突回避を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.314追加チェックポイント（2026-12-15）

- 結果：[No.314レポート](314-routed-global-move-replan.md)／[比較ページ](../../no314-routed-global-move-replan.html)／[Chromium結果JSON](data/no314-routed-global-move-replan-chromium-2026-12-15.json)。
- 3部隊移動中にCをroutedへ変更。updateGlobalMovementSchedule()が再予約を1回要求し、そのtickの移動をスキップ。7/7 PASS。
- 再plan後A/Bの残りrouteは現在位置から再計算。CはrouteIdsから除外され、静止障害物としてworkerへ渡る。
- A/B/Cのworker/main軌道誤差4.13e-13px以下、pair別最小間隔も一致。
- requestGlobalMoveScheduleのWorker通信は同期stub。製品コード変更なし。

## 再開時の基準点（No.314成果物追加後）

- 製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`（No.313 start-boundary fix）。
- No.314比較ページcommit：`1b0831fbb7dfbc4567fa9b8b07a27d55ceb18d19`、レポート：`ff47784faea2c225b922b17e6ea31b0aa63cd622`、結果JSON：`5e9086464d8447f7c4816f238f4486956d16f8f1`。以降README・監査・ロードマップ・継続資料を更新。
- 次は既存route進行中の新規route追加と再予約を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.315追加チェックポイント（2026-12-15）

- 結果：[No.315レポート](315-add-route-during-movement.md)／[比較ページ](../../no315-add-route-during-movement.html)／[Chromium結果JSON](data/no315-add-route-during-movement-chromium-2026-12-15.json)。
- A/B移動中1秒時点でCへdraft routeを追加。現行buildGlobalMoveInput/requestGlobalMoveSchedule callbackを使用。7/7 PASS。
- 初回routeIds A/B→再予約後A/B/C。Cのdraftがcommitされ、A/B既存routeも維持。
- worker/main全slot軌道誤差1.03e-12px以下。pair別最小間隔も一致。
- Worker通信だけFakeWorker。製品コード変更なし。衝突draft失敗時の既存route維持は未検証。

## 再開時の基準点（No.315成果物追加後）

- 製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`（No.313 start-boundary fix）。
- No.315比較ページcommit：`3e16f8c995d06b9e56bf5d5a70923873d32a4d8e`、レポート：`09b637b5f250aa9605abf56a7a9889b47cc189d5`、結果JSON：`342e8ca12453b8916c4d71977e9192f2a7e18a02`。以降README・監査・ロードマップ・継続資料を更新。
- 次は新draft routeが既存routeと衝突して予約失敗する場合の既存route維持を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.316追加チェックポイント（2026-12-15）

- 結果：[No.316レポート](316-blocked-draft-preserves-existing-routes.md)／[比較ページ](../../no316-blocked-draft-preserves-existing-routes.html)／[Chromium結果JSON](data/no316-blocked-draft-preserves-existing-routes-chromium-2026-12-15.json)。
- A/B移動中にCのdraftをAの終点へ重ね、worker no-safe-orderを確認。9/9 PASS。
- conflict C-A、slot距離4.25px。既存scheduleはcandidate-blocked、routeIds A/B・globalStartAtを維持。C.routeは未commit、draftは保持。
- commit/cancel操作とrunning状態が復帰。A/Bは元のworker軌道どおり完了、最大誤差3.70e-13px。
- 製品コード変更なし。

## 再開時の基準点（No.316成果物追加後）

- 製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`（No.313 start-boundary fix）。
- No.316比較ページcommit：`453dba28e3d248acee698d52ca5cb91e66de0d7e`、レポート：`48ec088ff9910a6f758d6a448010064569bddf43`、結果JSON：`3340866600c5b4b41b81d203ba0797810c348f41`。以降README・監査・ロードマップ・継続資料を更新。
- 次は複数waypoint・anchor変更を含む新規route追加と再予約を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.317追加チェックポイント（2026-12-15）

- 結果：[No.317レポート](317-multi-waypoint-offcenter-anchor.md)／[比較ページ](../../no317-multi-waypoint-offcenter-anchor.html)／[Chromium結果JSON](data/no317-multi-waypoint-offcenter-anchor-chromium-2026-12-15.json)。
- A/B移動中にCへanchor=(0,30)・2 waypointのrouteを追加。9/9 PASS。
- A/B既存route維持、C draft commit。worker/main全slot軌道誤差1.40e-12px以下。
- 移動中anchorとroute.pivotの誤差5.68e-14px。最終anchorは最終waypointから1.19px（4px到着判定内）。
- Worker通信だけFakeWorker。製品コード変更なし。

## 再開時の基準点（No.317成果物追加後）

- 製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`（No.313 start-boundary fix）。
- No.317比較ページcommit：`843115ac10022bc9a3aded5e4dacf6448b87e1a2`、レポート：`5f836a3ce1553c56b35dc8d8ce7fa5b675e04ed0`、結果JSON：`c1987e97c14e84e2242ebad24dae40bef2be2ba7`。以降README・監査・ロードマップ・継続資料を更新。
- 次は既存route上の任意点を掴み直した場合のanchor変更と再予約整合を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.318追加チェックポイント（2026-12-15）

- 結果：[No.318レポート](318-edit-existing-route-line.md)／[比較ページ](../../no318-edit-existing-route-line.html)／[Chromium結果JSON](data/no318-edit-existing-route-line-chromium-2026-12-15.json)。
- 既存routeを30tick進め、線上(260,130)を掴んで(260,170)へ移動。中間点を挿入し、preview中の元route/anchor/pivot保持を確認。10/10 PASS。
- prepareRouteDraftForCommit後もdetour点を保持し、requestGlobalMoveSchedule成功callbackでcommit。
- 編集後worker/main軌道誤差1e-12px未満。anchor/pivot追従も一致。
- Worker通信だけFakeWorker。製品コード変更なし。endpoint編集・pointercancelは未検証。

## 再開時の基準点（No.318成果物追加後）

- 製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`（No.313 start-boundary fix）。
- No.318比較ページcommit：`d69d8217f5bf98dc73e4574da08544a8317440f7`、レポート：`cac0a5716dc0ac61ec5437e14b37880ce5b4b613`、結果JSON：`c9dd645e5cd352a18ca196c68811e7ec3e6219ae`。以降README・監査・ロードマップ・継続資料を更新。
- 次はendpoint直接編集・pointercancel・再予約中の再入力／cancel競合を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.319追加チェックポイント（2026-12-15）

- 結果：[No.319レポート](319-endpoint-edit-pointercancel.md)／[比較ページ](../../no319-endpoint-edit-pointercancel.html)／[Chromium結果JSON](data/no319-endpoint-edit-pointercancel-chromium-2026-12-15.json)。
- endpoint(400,130)を(420,120)へ編集。inserted=false、index1。11/11 PASS。
- 1回目のpointercancelでrouteEditだけを破棄し、元route points・routeDraftを維持。
- 2回目はcommit。worker/main軌道誤差4.01e-13px、anchor/pivot追従一致。
- Worker通信だけFakeWorker。製品コード変更なし。

## 再開時の基準点（No.319成果物追加後）

- 製品修正commit：`d194d9c26e4cb2a82b1cf6016ea49c587c34b162`（No.313 start-boundary fix）。
- No.319比較ページcommit：`5cdd0dcc9f48547503ef88d20c3924e39b29e909`、レポート：`aa17601e27205dd232e31d94bfd8c1710309a874`、結果JSON：`a344ebaf3ff5248ae42bd8c768870b817c3c6055`。以降README・監査・ロードマップ・継続資料を更新。
- 次はWorker応答待ちの再入力・速度変更再予約・cancelRouteDraft競合とstale responseを検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.320追加チェックポイント（2026-12-15）

- 結果：[No.320レポート](320-pending-worker-retry-cancel.md)／[比較ページ](../../no320-pending-worker-retry-cancel.html)／[結果JSON](data/no320-pending-worker-retry-cancel-chromium-2026-12-15.json)。
- pending中の速度変更再予約でrunning意図を引き継ぐ修正。FakeWorker 9/9 PASS。
- 修正commit：`0133d8ac865a1fb01cb896c0274444b6a8fc3277`。

## No.321追加チェックポイント（2026-12-15）

- 結果：[No.321レポート](321-worker-failure-paths.md)／[Node回帰テスト](../../tests/no321-worker-failure-paths.test.js)／[結果JSON](data/no321-worker-failure-paths-node-2026-12-15.json)。
- worker.onerror／Worker constructor failureをbranch-level Node harnessで検証。7/7 PASS。
- draftありなら既存schedule維持、draftなし／forceInvalidateならblocked＋全route停止。stale errorは無視。
- 製品コード変更なし。Chromium/実Worker統合E2Eではない。

## 再開時の基準点（No.321成果物追加後）

- 製品修正commit：`0133d8ac865a1fb01cb896c0274444b6a8fc3277`（No.320 pending再予約時のrunning意図継承）。
- No.321 Node回帰テストcommit：`54f7aa2e6e1a4a0dbcd99cd9b19b8c1adc1829bb`、レポート：`e8d9354dc83a6d84446916f8c6cc31f49e12633a`、結果JSON：`be00b8f78153f8b46cbee5217a7efb8095096663`。以降README・監査・ロードマップ・継続資料を更新。
- 次はpending中のdraft再入力・commit/cancel競合、予約中のrouteEdit開始抑止を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.322追加チェックポイント（2026-12-15）

- 結果：[No.322レポート](322-route-edit-pending-error.md)／[Node回帰テスト](../../tests/no322-route-edit-pending-error.test.js)／[結果JSON](data/no322-route-edit-pending-error-node-2026-12-15.json)。
- routeEdit中に速度変更でdraftなし予約がpendingとなり、その後pointerupでrouteDraftが作られる競合を発見。
- Worker error／constructor failureが古いpending.draft=nullを見て新routeDraftのcommit/cancelボタンを無効化する不具合を修正。
- 失敗時のボタン状態を最新routeDraftから導出。Node harness 4/4 PASS。
- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`。

## 再開時の基準点（No.322成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。直前のNo.320修正：`0133d8ac865a1fb01cb896c0274444b6a8fc3277`。
- No.322 Node回帰テストcommit：`8537989c47ba9a18c3803fd9f034581908bf97cf`、レポート：`6cfd771e1027ef3d8fb5d49c6938d8bc2fedd27c`、結果JSON：`a0cac3d7be1e333d858529e72693cba9f0b45068`。以降README・監査・ロードマップ・継続資料を更新。
- 次はrouteEdit中の速度変更・pointercancel・pointerup順序と、pending中の連続commit/cancelを検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.323追加チェックポイント（2026-12-15）

- 結果：[No.323レポート](323-route-edit-pending-order.md)／[Node回帰テスト](../../tests/no323-route-edit-pending-order.test.js)／[結果JSON](data/no323-route-edit-pending-order-node-2026-12-15.json)。
- routeEdit中の速度変更によるpending予約後にpointerup／commit／cancel／pointercancelする順序を検証。Node 4/4 PASS。
- pending中のcommitはguardで抑止。pending完了後はcommit可能。cancelは既存routeのみ再予約。pointercancelはdraft未生成。
- 製品コード変更なし。

## 再開時の基準点（No.323成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.323 Node回帰テストcommit：`83a46c72b8452caa3fafaa2d1e66b7d05504e471`、レポート：`28edbcebcbee57ad5e5447f899b69323a3fbd237`、結果JSON：`8512bc0d53ec12de224ad6573f7e6912134d249a`。以降README・監査・ロードマップ・継続資料を更新。
- 次は実HTML統合E2Eの再試行。Chromium起動が継続できなければM2の戦闘・陣形未検証項目へ戻る。
- 人間による初見プレイテストは引き続きスキップ。


## No.324追加チェックポイント（2026-12-15）

- 結果：[No.324レポート](324-victory-thresholds.md)／[Node回帰テスト](../../tests/no324-victory-thresholds.test.js)／[結果JSON](data/no324-victory-thresholds-node-2026-12-15.json)。
- 3/5区画喪失では即敗走せず、4/5で部隊敗走。2/3部隊敗走または残存35%以下＋2部隊崩壊12秒で軍全体敗北。Node 8/8 PASS。
- 条件解消でタイマー解除、時間切れスコア差±5以内は引き分け、5超で優勢側勝利。
- 製品コード変更なし。固定条件の境界テスト。

## 再開時の基準点（No.324成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.324 Node回帰テストcommit：`90a9ac143c1b9f8a3ca174eb4627cd9a761ad5d3`、レポート：`bec26d62ffc2015928732346285aadc6a61f6475`、結果JSON：`a0bcfdfd389d51df465e8f942ed084c442753e98`。以降README・監査・ロードマップ・継続資料を更新。
- 次は接触→押し戻し→損耗→穴→突破危険→敗走の連続因果と、危機表示の一致を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.325追加チェックポイント（2026-12-15）

- 結果：[No.325レポート](325-support-cut-target.md)／[Node回帰テスト](../../tests/no325-support-cut-target.test.js)／[結果JSON](data/no325-support-cut-target-node-2026-12-15.json)。
- Aの後方支援Bがいると敵XはBを狙い、Bが離脱／敗走するとAへ戻る。Node 4/4 PASS。
- supportUnitFor/supportUnitForAnySectionとsupportCutAI分岐のbranch-level test。実AI移動は未検証。
- 製品コード変更なし。

## 再開時の基準点（No.325成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.325 Node回帰テストcommit：`9e23e19dcd52aae58e4b583d3d988aa5d5343f2e`、レポート：`5375e0ffe70959c06ace3590b29ff6be136e8f5f`、結果JSON：`0ecf04845d514c5656c7f7599085f8865509554a`。以降README・監査・ロードマップ・継続資料を更新。
- 次は敵Xの目標変更後の連続移動軌道、支援効果切替、危機表示を同一tickで照合する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.326追加チェックポイント（2026-12-15）

- 結果：[No.326レポート](326-support-cut-movement.md)／[Node回帰テスト](../../tests/no326-support-cut-movement.test.js)／[結果JSON](data/no326-support-cut-movement-node-2026-12-15.json)。
- 支援Bが存在すると敵XはBへ向かい、支援切断・敗走後はAへ戻る方向へ進む。Node 4/4 PASS。
- 支援選択・目標切替・移動stepのbranch-level test。実update(dt)全体は未検証。
- 製品コード変更なし。

## 再開時の基準点（No.326成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.326 Node回帰テストcommit：`2f3055bb1e2aff1682bd4d10f04e549fb32d101c`、レポート：`6c4a919e9cb44f96b03887a89e8b6ff12ce7ac86`、結果JSON：`10524c88fef5f4bc3734529e077eb329c0425c53`。以降README・監査・ロードマップ・継続資料を更新。
- 次はsupportCutAIを含む実update(dt)の判断周期・接触割り込みと、支援効果／危機表示の同期を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.327追加チェックポイント（2026-12-15）

- 結果：[No.327レポート](327-support-pressure-factor.md)／[Node回帰テスト](../../tests/no327-support-pressure-factor.test.js)／[結果JSON](data/no327-support-pressure-factor-node-2026-12-15.json)。
- 支援あり／なしの圧力比0.55（45%減）。支援部隊の敗走・105px圏外で補正解除。対象区画HP0では攻撃圧力なし。Node 4/4 PASS。
- buildAttackResolution/supportUnitForのbranch-level harness。実戦tick・全兵種交差は未検証。製品コード変更なし。

## 再開時の基準点（No.327成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.327 Node回帰テストcommit：`5233a6539af25a0eacb975a0db56e46a1bc36a50`（後続の出力改行修正commit：`06dbd91cac44b2fe7cccfa7354b818c8172d2068`）、レポート：`3ff4b0a393e31dc1fa992f301dcc237bde944ee7`、結果JSON：`536203ebef9754ee029c0ef5ea12870c54b1c336`。以降README・監査・ロードマップ・継続資料を更新。
- 次は支援部隊の移動・接敵・敗走に伴う補正切替のタイミングと、複数攻撃者のcrowdFactorとの合成を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.328追加チェックポイント（2026-12-15）

- 結果：[No.328レポート](328-crowd-factor-support-composition.md)／[Node回帰テスト](../../tests/no328-crowd-factor-support-composition.test.js)／[結果JSON](data/no328-crowd-factor-support-composition-node-2026-12-15.json)。
- 攻撃者1〜4人の圧力は1人時比で1.0／1.379／1.579／1.702。crowdFactorで逓減。支援0.55倍は集中時にも乗算適用。Node 4/4 PASS。
- buildAttackResolutionのbranch-level fixture。全兵種・側面・将軍網羅は未完了。製品コード変更なし。

## 再開時の基準点（No.328成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.328 Node回帰テストcommit：`10de9a321029f87700b65c7a8553def23c849591`（後続の出力改行修正commit：`90631a96130ec3f6b5ddd33fd542401f0c76341f`）、レポート：`d956397b90e870b4df5afdc5d17531e928733399`、結果JSON：`7aabacdc7227412aad64722345e0e84868d72934`。以降README・監査・ロードマップ・継続資料を更新。
- 次は支援切替の実tick同期と兵種／将軍マトリクスを検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.329追加チェックポイント（2026-12-15）

- 結果：[No.329レポート](329-support-pressure-matrix.md)／[Node回帰テスト](../../tests/no329-support-pressure-matrix.test.js)／[結果JSON](data/no329-support-pressure-matrix-node-2026-12-15.json)。
- 6兵種×プレイヤー将軍4×敵将軍4×難易度3＝288条件。支援あり／なしの圧力比は全条件0.55。最大誤差1.11e-16。Node 288/288 PASS。
- Friendly-fire blockerはnull stub。実戦・地形・AI移動は未検証。製品コード変更なし。

## 再開時の基準点（No.329成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.329 Node回帰テストcommit：`c444c035b0374652a4d959a73915381d4c0956a1`（後続の出力改行修正commit：`ad5b6ce4018300b0aa2e5c6dc120e28734d6c3c0`）、レポート：`d03ff45a0ba329e4a0921cad6b87bdc14e5cad30`、結果JSON：`7c051a15423c133fd76d69f6eb68e2912529c473`。以降README・監査・ロードマップ・継続資料を更新。
- 次は支援切替の同一tick同期と、弓兵friendly fireとの複合条件を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.330追加チェックポイント（2026-12-15）

- 結果：[No.330レポート](330-friendly-fire-support-composition.md)／[Node回帰テスト](../../tests/no330-friendly-fire-support-composition.test.js)／[結果JSON](data/no330-friendly-fire-support-composition-node-2026-12-15.json)。
- 射線クリア1.0、blockerあり0.35、blocker＋支援あり0.1925。friendly-fire incident pressureは対象側支援の有無で不変。Node 4/4 PASS。
- buildAttackResolution/findFriendlyFireBlockerのbranch-level harness。applyFriendlyFireDamageのslot HP反映は未検証。製品コード変更なし。

## 再開時の基準点（No.330成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.330 Node回帰テストcommit：`fa1db43f34a4f68068bb871b5f5c1bf4cc7a6164`（後続の出力改行修正commit：`8ceb1fbaebe2e132ff8b957b0fd8d466a82e33c9`）、レポート：`1395c06686a360e018451f189309c5140a828601`、結果JSON：`02c1d5d0134fbc5b4e0311646563225dcffc4be0`。以降README・監査・ロードマップ・継続資料を更新。
- 次はfriendly-fire damageのslot／区画HP同期と、blocker移動・死亡時の再判定を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.331追加チェックポイント（2026-12-15）

- 結果：[No.331レポート](331-friendly-fire-slot-damage.md)／[Node回帰テスト](../../tests/no331-friendly-fire-slot-damage.test.js)／[結果JSON](data/no331-friendly-fire-slot-damage-node-2026-12-15.json)。
- 射線blockerの前衛slotが損傷。区画HP・sections HPがslot合計と一致。圧力・乱れも増加。blocker移動／敗走後はfriendlyFire解除。NaN damage拒否。Node 4/4 PASS。
- applyFriendlyFireDamage/applySectionDamageのbranch-level harness。実update(dt)同一tick連続は未検証。製品コード変更なし。

## 再開時の基準点（No.331成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.331 Node回帰テストcommit：`25611e9be01feaf6ea61d87e247b3b754d1eff99`（後続の出力改行修正commit：`905ac34b5c5de7b548de3c0f3b5d5dc6f2791232`）、レポート：`c08095d7b7bbc059758749a1d2ca58e5162492f0`、結果JSON：`04af7b34a0dc3edc25292333e835ecf3fedb3a9a`。以降README・監査・ロードマップ・継続資料を更新。
- 次は実update(dt)で射撃→blocker損傷→死亡→射線開通の連続tickを検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.332追加チェックポイント（2026-12-15）

- 結果：[No.332レポート](332-friendly-fire-blocker-time.md)／[Node回帰テスト](../../tests/no332-friendly-fire-blocker-time.test.js)／[結果JSON](data/no332-friendly-fire-blocker-time-node-2026-12-15.json)。
- 固定位置1射手・1blockerでrow0死亡まで11,575tick＝192.9秒。row1/2は射線外でblocker解除、圧力係数0.35→1.0。Node 1/1 PASS。
- friendly-fireの長期chip damageとしての挙動。AI移動・複数射手・実update(dt)は未検証。製品コード変更なし。

## 再開時の基準点（No.332成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.332 Node回帰テストcommit：`1e524eb5f4be8408e81457a1e2c133e892f5da3a`（後続の出力改行修正commit：`70c162d609c55bdb504cba0c546610ab5530f17e`）、レポート：`9395e91d035e77121a8c3742dcbccda1a7193558`、結果JSON：`4d55ed5ca61907698abc23de52a33f13864e0e90`。以降README・監査・ロードマップ・継続資料を更新。
- 次は複数弓兵のblocker損耗時間と、blocker移動／死亡／別兵士への再選定を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.333追加チェックポイント（2026-12-15）

- 結果：[No.333レポート](333-multi-archer-blocker-time.md)／[Node回帰テスト](../../tests/no333-multi-archer-blocker-time.test.js)／[結果JSON](data/no333-multi-archer-blocker-time-node-2026-12-15.json)。
- 1〜3射手のblocker row0死亡時間：11,575／5,788／3,859tick（192.9／96.5／64.3秒）。Node 2/2 PASS。
- 同一tickの複数incidentは順次apply。死亡後の後続incidentがoverflow配分へ進む可能性を次に確認。製品コード変更なし。

## 再開時の基準点（No.333成果物追加後）

- 製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`（No.322 latest routeDraft button state fix）。
- No.333 Node回帰テストcommit：`1131b7ec6c1925a42cb9e3deb53a91b3d10f165c`（後続の出力改行修正commit：`8aabab20eeee62b3d20dcdfb5ad44a66d355a0e6`）、レポート：`3258749af8280748067127b3c94ff63030770e4f`、結果JSON：`879e3ee544beb39938845910132fa35edab5e6bb`。以降README・監査・ロードマップ・継続資料を更新。
- 次は同一tickのstale blocker／overflowが射線外後列へ損害を与えるかを検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.334追加チェックポイント（2026-12-15）

- 結果：[No.334レポート](334-friendly-fire-stale-incident.md)／[Node回帰テスト](../../tests/no334-friendly-fire-stale-incident.test.js)／[結果JSON](data/no334-friendly-fire-stale-incident-node-2026-12-15.json)。
- 同一tickの2射手が同じblocker row0を指し、1件目でrow0が死亡した後、2件目のstale incidentがrow1へoverflowする問題を再現。
- applyFriendlyFireDamage()でblocker slot生存・所属を再確認し、damageをslot残HPでcap。stale incidentを無視。Node 2/2 PASS。
- 次tickでblocker解除、friendlyFire 0件、弓圧力0.35→1.0。製品修正commit：`5479031676932ddae7ce1f5b13364d69049859cf`。

## 再開時の基準点（No.334成果物追加後）

- 製品修正commit：`5479031676932ddae7ce1f5b13364d69049859cf`（No.334 stale friendly-fire incident fix）。直前のrouteDraft UI修正：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`。
- No.334 Node回帰テストcommit：`c9690cf13afc195f6afc62e78b6f06feb9e12cd6`（後続の出力改行修正commit：`5cf5a1231a8957e0eb3cb9c114106637f560eef1`）、レポート：`c43627f9ad7419fe062c049ab76cd73020bb5a39`、結果JSON：`d2cd02c14e2e3b619e323679c3ddd522567fcdd4`。以降README・監査・ロードマップ・継続資料を更新。
- 次はNo.331〜333 friendly-fire回帰を修正版で再実行し、通常攻撃damageへの非影響を確認する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.335追加チェックポイント（2026-12-15）

- 結果：[No.335レポート](335-friendly-fire-cap-isolation.md)／[Node回帰テスト](../../tests/no335-friendly-fire-cap-isolation.test.js)／[結果JSON](data/no335-friendly-fire-cap-isolation-node-2026-12-15.json)。
- 通常applySectionDamage()の後列overflowは維持。friendly fireだけblocker slot残HPでcap。stale incidentは無視し、後列HP・圧力・乱れを追加変更しない。Node 3/3 PASS。
- No.334修正の影響範囲確認。製品コード追加変更なし。

## 再開時の基準点（No.335成果物追加後）

- 製品修正commit：`5479031676932ddae7ce1f5b13364d69049859cf`（No.334 stale friendly-fire incident fix）。
- No.335 Node回帰テストcommit：`49cc01b2d98d4d08aad46a4177c59297ae5bfd35`（後続の出力改行修正commit：`b8e402321bb61b5b56d549323ae66bbc0f62df68`）、レポート：`338d5fc7b6ac4e2fe037f8cd71a6af96e40113bd`、結果JSON：`b8bfe20c8f061851ce65512b537d6f24ab2a582d`。以降README・監査・ロードマップ・継続資料を更新。
- 次はfriendly fire No.331〜335回帰の集約と、M1統合E2Eの実行環境再試行。
- 人間による初見プレイテストは引き続きスキップ。


## No.336追加チェックポイント（2026-12-15）

- 結果：[No.336レポート](336-support-reallocation-pressure.md)／[Node回帰テスト](../../tests/no336-support-reallocation-pressure.test.js)／[結果JSON](data/no336-support-reallocation-pressure-node-2026-12-15.json)。
- 支援B離脱→C代替→C敗走で圧力比0.55→1.0→0.55→1.0。Node 4/4 PASS。
- buildAttackResolution()は各解決時にsupportPressureFactor()を再評価。製品コード変更なし。実update(dt)・AI移動・表示同期は未検証。

## 再開時の基準点（No.336成果物追加後）

- 製品修正commit：`5479031676932ddae7ce1f5b13364d69049859cf`（No.334 stale friendly-fire incident fix）。
- No.336 Node回帰テストcommit：`e52e38479631cf14290ccc2e22f990fea9d7face`（後続の出力改行修正commit：`1035ecb4b3902769a6f483a7c7e0502c8e91fd03`）、レポート：`3444e0481f53e06e67cbcb498ca41addfb5031d1`、結果JSON：`546a713f8b6cb22e8cc40e4908c4044b4e263dca`。以降README・監査・ロードマップ・継続資料を更新。
- 次はsupportCutAIの目標変更と支援圧力切替の実update(dt)同tick同期を検証する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## Chromium再実行チェックポイント（2026-12-15）

- Playwright 1.57.0 + Chromium 144.0.7559.96 + page.set_contentで、branch-level harness 16 suite／342 assertionを実行。全suite PASS、pageerror 0件。
- 対象：No.321〜333、No.334修正後、No.335、No.336のローカル再現ハーネス。No.321のWorker error／constructor failure専用ページは別途7/7 PASS。
- これは関数分岐・固定条件のChromium実行であり、integrated-simulator.html全体の実canvas pointer event／実Worker通信を含むM1統合E2Eではない。
- Chromiumは起動可能。file://は管理者ポリシーでblockedだが、page.set_contentは成功。次回はGitHubの現行HTML内容を取得できる手段を整え、実HTMLの統合検証を再試行する。


## 検証ハーネスの最終整合（2026-12-15）

- No.321のWorker constructor failure harnessをNo.322の最新routeDraft状態参照へ更新。テストcommit：`8c9e517d8457f663c3171ee70d6efb8fbd85c886`。レポート更新commit：`327d0cb014bcb32a729e88ee32e72b3f210a67fe`、JSON更新commit：`692b51d943d184ffdada20467a3116dd7848a190`。Chromium 7/7 PASS。
- No.321〜336のNode回帰テスト16ファイルは全てJavaScript構文チェックPASS。
- 製品側の変更対象3関数（requestGlobalMoveSchedule、applyFriendlyFireDamage、cancelRouteDraft）も構文チェックPASS。
- Chromium branch-level harnessは16 suite／342 assertion PASS、pageerror 0件。No.321専用ページは7/7 PASS。
- 実integrated-simulator.htmlはGitHub Pages／file URLへのChromiumアクセスが管理者ポリシーでblocked。page.set_contentによるbranch-level検証は可能だが、実HTML全体・実canvas・実WorkerのM1統合E2Eはまだ未実施。


## No.331追加チェックポイント（2026-12-15）

- 結果：[No.331レポート](331-friendly-fire-overflow.md)／[Node回帰テスト](../../tests/no331-friendly-fire-overflow.test.js)／[結果JSON](data/no331-friendly-fire-overflow-node-2026-12-15.json)。
- applyFriendlyFireDamage()のslot HP事前capを除去し、余剰誤射damageが次rankへ届くよう修正。production sourceからrunFriendlyFireSlotTests()を抽出してNode実行し15/15 PASS。
- 製品修正commit：`9a594b08d90a95eb1895bc55124d61214d0151b2`。test exposure/additional assertions：`7fdc6a47de6eae1ec4b0091edf984f1345714eb8`。テストスクリプト：`eb7f561b4abc653e0eeac295277ca22da696024d`、レポート：`e9730a8d15974f68a14d8d21d74f27f1746dae87`、結果JSON：`80cfbbf1e5e1f1b3bcaed2110eb406face544aae`。
- 次は同一tickのblocker死亡・複数射撃時にfriendly-fire損害が失われないかを検証。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.332追加チェックポイント（2026-12-15）

- 結果：[No.332レポート](332-same-tick-friendly-fire.md)／[Node回帰テスト](../../tests/no332-same-tick-friendly-fire.test.js)／[結果JSON](data/no332-same-tick-friendly-fire-node-2026-12-15.json)。
- 同一tickでblocker slotが死亡した場合の後列へのdamage引継ぎ、同じblockerへの複数射撃累積を追加検証。死亡slot即returnを撤去し、membership guardは維持。Node 17/17 PASS。
- 製品修正commit：`c734015a7fd4271036e7a2c92844b7fc27f678b2`、fixture commit：`351e456ce031c180e4982b72b3e0d71644924b75`、No.332 test：`0f45db85a2cc1155e985ec7ce4615e42e635d1c3`、report：`0ff95771b8d829ffbb6792f9b3c0944fe5ae6bc4`、JSON：`a1e41acd7f09f393eae98e8bfa2ec34e7917b884`。No.331 harnessも17項目へ追従：`1a1e856695b358b3a5ffae47975892e229cd6b83`。
- 次はapplyAttackResolutions全体の同時damage順序と複数blocker／複数区画／複数弓兵イベントの組合せ。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.332追加検証チェックポイント（2026-12-15）

- applyAttackResolutions()の実順序（通常攻撃を先に適用、その後friendlyFire）で、同一tickに倒れたblockerの後列へ誤射損害が届くことを確認。全18/18 PASS。
- 追加ケースcommit：`786112470934adda2775812a00f6845a9efb4ad1`。No.331/332 production-source test harness更新：`97409adbd90aa7e562ab3b8ec8c7c6f9a04fef78`／`132db7a1416ee49039db3a56e14a449926974cfe`。No.332 report/JSON/roadmap/audit updated in subsequent commits.
- 次は複数blocker・複数区画・複数弓兵イベントの交差条件と、通常攻撃／friendlyFireの同時損害順序を広げる。


## No.333追加チェックポイント（2026-12-15）

- 結果：[No.333レポート](333-multi-blocker-sections.md)／[Node回帰テスト](../../tests/no333-multi-blocker-sections.test.js)／[結果JSON](data/no333-multi-blocker-sections-node-2026-12-15.json)。
- 複数部隊の最前blocker選択、撃破後の次回判定での後方部隊切替、複数区画の別slot選択を追加。既存ケースと合わせ20/20 PASS。製品コード変更なし。
- fixture追加commit：`2543fd8873506aae243bd52f3820990875069431`。No.331/332 harnessを20ケースへ更新：`0eadc7642cbe72dc8e5fccb9a0f640adf851a74c`／`235053d171fc3687a7a40549cc7cba6090d2239b`。No.333 test：`e5ca708e6dc2eb80fab1fb20389a6bbe8586fb66`、report：`b870e2817ad3cd10bf8f45a46ae4e7624ec834ba`、JSON：`6074851b49a8c3196337bc2313f3bedee6ed5b29`。
- 次は複数弓兵が同じblocker slotを共有する条件で攻撃順反転のHP／slot座標一致を検証し、射線変化・移動・再形成を統合する。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## No.334追加チェックポイント（2026-12-15）

- 結果：[No.334レポート](334-friendly-fire-event-order.md)／[Node回帰テスト](../../tests/no334-friendly-fire-event-order.test.js)／[結果JSON](data/no334-friendly-fire-event-order-node-2026-12-15.json)。
- 同じblocker slotへのfriendlyFire event（pressure10／6）のbatch順序を反転。slot HP・次rank HP・sectionPressure・sectionDisorderは1e-9許容誤差内で一致。Node 21/21 PASS。
- 製品コード変更なし。test case commit：`b1bb7c5807cd72d5ce7e2d791a01a97bc8fb62c3`、float tolerance fix：`8eb353627117e5a8502ce557257ec061e0a30356`。No.331/332/333 harness更新：`cf54fdf8161b76c6146ee2d9ce41736141269606`／`875225f6c503025c991c7a7d9502671438bf868d`／`5fd5633e0dd071e2b00203d77979cf0d4e2539c8`。No.334 test：`e633d0087ce5aaca4cdb4c125830806de87b7f9c`、report：`932145160dd457e9e7c52808092fb909564a38a6`、JSON：`22ee14b0b4ea6a5e91cf514020fc4ed88ed8ea84`。
- 次は異なるblocker unit／異なるsectionが混在する条件とresolveCombatTick()の両陣営batch反転。
- M1統合Chromium E2Eは未完了。人間による初見プレイテストは引き続きスキップ。


## 操作改善・陣形スタンプ追加チェックポイント（2026-12-15）

- 仕様：[マウス描画補助・陣形スタンプ](../design/mouse-drawing-and-formation-stamps.md)。
- 移動／陣形共通の通常自由線、Shift直線、Ctrl複数節点折れ線を追加要件として定義。
- Ctrl折れ線はダブルクリック／Enter確定、Esc／pointercancel取消。既存routeDraft／formationPreviewのcommit/cancelへ接続する。
- 四角・楔・円スタンプ、ホイール拡縮、横幅／縦幅の独立ハンドル、角の比率維持ハンドルを定義。
- **状態：仕様追加のみ。実装・ブラウザ操作検証は未完了。** 次は入力状態機械の実装から開始する。既存の移動速度ホイール、routeEdit、formation resizeとの競合を重点確認する。


## No.337実装チェックポイント（2026-12-15）

- 製品コード：`integrated-simulator.html`。Shift直線、Ctrl折れ線、四角／楔／円スタンプ、プレビューwheel拡縮、角4＋辺4ハンドルを追加。
- Ctrl折れ線：移動は味方兵士を最初にCtrlクリックしてanchorを確定、以降Ctrlクリックで節点追加。陣形はキャンバス上のCtrlクリックで節点追加。ダブルクリック／Enterで確定、Esc／pointercancel／モード変更／resetで破棄。
- Shiftは描画中に有効化するとstraight状態を保持し、pointerup時にShiftを離していても直線を維持。
- テスト：[No.337レポート](337-mouse-drawing-stamps.md)、[Nodeテスト](../../tests/no337-mouse-drawing-stamps.test.js)、[結果JSON](data/no337-mouse-drawing-stamps-node-2026-12-15.json)。局所6/6 PASS。
- 主な製品commit：`09cfab88acdb97c10f88995b562bf51cc2d58948`、`1cd1c479aa0e89a5331f6681cfb442c284cb68ae`、`436c5c5aa31de005708159f02de5f3e1056e8198`。楔スタンプloop修正：`c88aea5b63349d002f667303cec423b512ac861d`。
- **未完了：** 実ブラウザのpointer操作・実際の兵士配置・route予約競合E2E。次工程で優先検証する。


## No.337実装補正チェックポイント（2026-12-15）

- 最新製品commit：`fa8c6b7e1418c2ad8754835dfd2d1afbf4c1e52c`。スタンプボタンからサイズ変更モードへ自動移行。
- Ctrl折れ線はダブルクリック／Enterでのみ確定（非Ctrlクリックで早期確定しない）。Shift直線は描画中に有効化後、pointerupまで維持。
- 楔スタンプのループ変数を修正。production helper抽出で関数構文10/10、動作・静的結線9/9 PASS。Nodeテストファイル構文もPASS。
- No.337のNodeレポートは7/7 PASS。実canvas pointer操作と兵士slot配置のE2Eは未完了。次に実ブラウザ検証経路を再試行する。


## No.337競合ガード補正チェックポイント（2026-12-15）

- 最新製品commit：`a4f39173e1e6628bd3056ec22874d3c633885a25`。
- routeDraftが存在する間はCtrl折れ線を開始できず、既存の未確定移動指示を上書きしない。
- 陣形ライン追加／Ctrl折れ線は現在のformationPreview.linesを基準にし、プレビュー中の既存ラインを維持する。
- pointercancel／reset／モード切替で折れ線下書きを破棄。
- No.337 harness：9/9 PASS（helper生成、拡縮、ハンドル、入力配線、競合ガード）。実ブラウザE2Eは未完了。


## No.337検証環境表記訂正（2026-12-15）

- 9/9はfunctions.execのV8環境で実製品関数を抽出実行した結果。Node.jsでテストファイルを実行した結果ではない。
- Node用テストファイルは作成・構文検査済みだが、Node実行は未実施。実ブラウザE2Eも未完了。
- 以降はproduction-helper extraction harness 9/9 PASSとして扱う。


## No.338追加チェックポイント（2026-12-15）

- 製品修正commit：`700dce563e4c5ce8af6981863036c71a378b01d3`。
- 陣形ライン追加・点編集・ライン移動・サイズ変更の操作開始時にoriginalLines／hadPreviewを保存。pointercancelでは既存プレビューを復元し、既存プレビューがない場合は今回の下書きだけを破棄。
- Ctrl折れ線開始より前にreformState.active guardを移動し、戦闘中再編と入力経路が競合しないよう修正。
- レポート：[No.338](338-formation-pointercancel-rollback.md)、回帰テスト：[no338-formation-pointercancel-rollback.test.mjs](../../tests/no338-formation-pointercancel-rollback.test.mjs)、結果：[JSON](data/no338-formation-pointercancel-rollback-2026-12-15.json)。production-source静的検査7/7＋抽出関数動作ハーネス4/4 PASS。
- これは実ブラウザpointer eventのE2Eではない。次はChromium実canvasで既存プレビューあり／なしの取消、Shift/Ctrl描画、スタンプ配置・resize、routeDraft／globalMovePending競合を確認する。


## No.339追加チェックポイント（2026-12-15）

- 製品修正commit：`61463357ac28114772c10cac061774771f1fb93c`。
- integrated-simulator.htmlの`runSlotHealthTests()`末尾に不足していた閉じ括弧を追加。従来の`Unexpected token ')'`を解消。
- production source V8構文検査：対象関数単体PASS、inline script全体（186,379 bytes）PASS、2/2。
- レポート：[No.339](339-integrated-simulator-syntax-fix.md)、回帰テスト：[no339-integrated-simulator-syntax.test.mjs](../../tests/no339-integrated-simulator-syntax.test.mjs)、結果：[JSON](data/no339-integrated-simulator-syntax-2026-12-15.json)。
- **未完了：** 実ブラウザの初期化・canvas pointer event・Workerを含むE2E。次はNo.337/338操作を実ブラウザで確認する。
