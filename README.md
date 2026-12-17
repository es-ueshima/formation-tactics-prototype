# Formation Tactics Prototype

陣形ゲームの操作・戦闘検証用ブラウザプロトタイプです。

## 公開方法（GitHub Pages / Actions不使用）

1. Repository の Settings → Pages を開く
2. Build and deployment の Source を Deploy from a branch にする
3. Branch を main、Folder を /(root) にして Save
4. 公開URL: https://es-ueshima.github.io/formation-tactics-prototype/

GitHub Actions の workflow は使用しません。main ブランチへのコミットが公開内容に反映されます。

## 開発ロードマップ

- **[α版完成ロードマップ v3（2026-12-17）](docs/verification/MASTER-ROADMAP-2026-12-17.md)**：今後の実行計画の正本。フェーズ0〜5の順に進めます。
- [検証記録一覧](docs/verification/README.md)

## 検証ページ

- [簡易3対3検証ページ（v0.4）](https://es-ueshima.github.io/formation-tactics-prototype/)
- [統合シミュレーター（兵士単位配置・前線変形・再編・敵AI・兵種・将軍）](https://es-ueshima.github.io/formation-tactics-prototype/integrated-simulator.html)

トップページの `index.html` は簡易3対3版です。戦闘・再編の統合検証は `integrated-simulator.html` を直接開いてください。
- [検証記録一覧](docs/verification/README.md)
- [No.296：戦術ループ・操作経路監査](docs/verification/296-tactical-loop-fun-test.md)
- [ゲームデザイン研究・近接競合比較](docs/design/game-design-research-and-formation-game-review-2026-12-06.md)
- [検証205：独立3対3の一連試合](docs/verification/205-3vs3-match-flow.md)
- [検証206：既存統合3対3の一連試合・8条件比較](docs/verification/206-integrated-3v3-batch.md)
- [検証207：予備部隊Cの到着・支援遮断AI](docs/verification/207-reserve-support-arrival.md)
- [検証225：面白さの講義フレーム適用・戦闘中陣形変更](docs/verification/225-fun-framework-and-combat-reform.md)
- [検証226：戦闘中再編の安全経路探索改善](docs/verification/226-combat-reform-safe-route-search.md)
- [検証227：再編停止・前の陣形への復帰・再指示](docs/verification/227-combat-reform-stop-return-reorder.md)
- [検証228：接敵アンカーの偏り・前線の空白](docs/verification/228-anchor-distribution-and-frontline-gaps.md)
- [検証229：敵の追撃・側面接触と再編中の時間競争](docs/verification/229-enemy-pressure-during-combat-reform.md)
- [検証230：認知→計画→実行→結果の情報表示](docs/verification/230-reform-information-feedback-loop.md)
- [検証231：将軍の個性と陣形戦術への影響](docs/verification/231-general-archetypes-and-tactical-identity.md)
- [検証232：将軍4タイプの仮数値と局面別バランス](docs/verification/232-general-numeric-balance-matrix.md)
- [検証233：将軍×兵種×陣形の組み合わせ](docs/verification/233-general-troop-formation-synergy.md)
- [検証234：混成編成と将軍選択](docs/verification/234-general-mixed-army-composition.md)
- [検証235：敵将軍の特徴と対抗策](docs/verification/235-enemy-general-readability-and-counters.md)
- [検証236：将軍の選択画面・戦闘中フィードバック](docs/verification/236-general-selection-and-feedback-ui.md)
- [検証237：敵AIの将軍別行動方針](docs/verification/237-enemy-general-ai-policy.md)
- [検証238：既存敵AIへの将軍方針接続レビュー](docs/verification/238-enemy-ai-target-state-architecture.md)
- [検証239：将軍別敵AIの独立3対3バトル](docs/verification/239-general-ai-battle-prototype.md)
- [検証240：4将軍別AIの同一戦場比較](docs/verification/240-general-ai-battle-comparison.md)
- [検証241：配置・支援状態を変えた将軍別AI](docs/verification/241-general-ai-layout-and-support-variation.md)
- [検証242：敵将軍の行動兆候表示](docs/verification/242-enemy-general-observation-cues.md)
- [検証243：将軍の数値補正とAI行動方針](docs/verification/243-general-stats-and-ai-behavior.md)
- [検証244：将軍別の複数部隊命令方針](docs/verification/244-general-multi-unit-command-policy.md)
- [検証245：敵将軍の観察情報を重要度順に整理](docs/verification/245-enemy-observation-priority.md)
- [検証246：将軍補正の強さと兵種・陣形の必須化](docs/verification/246-general-bonus-strength-and-combo-dominance.md)
- [検証247：自軍将軍の選択と敵将軍との対戦](docs/verification/247-player-general-selection-and-matchups.md)
- [検証248：将軍別AIの実ブラウザ確認](docs/verification/248-general-ai-browser-test-blocked.md)
- [敵将軍AI方針比較テスト](general-ai-policy-test.html)
- [将軍別敵AI 3対3バトルテスト](general-ai-battle-test.html)
- [戦闘中陣形変更テスト](combat-reform-ui-test.html)
- [3対3試合シミュレータ](no205-3vs3-match-flow-test.html)
- [過去の検証計画・履歴](docs/verification/ROADMAP.md)
- [検証001：v0.4 基本戦闘ロジック](docs/verification/001-v0.4-basic-battle.md)
- [検証002：正面拘束＋側面迂回＋予備部隊](docs/verification/002-front-fix-flank-reserve.md)
- [検証003：迂回経路・接触中の移動・経路編集](docs/verification/003-flank-route-movement.md)
- [検証004：穴の通過と突破後の効果](docs/verification/004-breakthrough-effect.md)
- [検証005：敵の対抗反応](docs/verification/005-enemy-response.md)
- [検証006：前線変形の戦術的意味](docs/verification/006-frontline-deformation.md)
- [検証007：部隊間の支援・間隔・孤立](docs/verification/007-support-spacing-isolation.md)
- [検証008：予備部隊と戦線の立て直し](docs/verification/008-reserve-and-reform.md)
- [検証009：陣形の幅・形状・兵数密度](docs/verification/009-formation-width-shape.md)
- [検証010：敗走・回復・再編](docs/verification/010-rout-recovery-reform.md)
- [検証011：操作の理解しやすさ・画面情報](docs/verification/011-ui-readability.md)
- [検証012：兵種差](docs/verification/012-troop-types.md)
- [検証013：地形](docs/verification/013-terrain.md)
- [検証014：先端指定による陣形移動・旋回時の変形](docs/verification/014-leading-tip-formation-turning.md)

検証ページの実装・操作説明はこのREADMEに記載し、実施した検証の詳細は `docs/verification/` に時系列で蓄積します。過去のNo.番号は履歴参照用です。今後の作業順はα版完成ロードマップ v3に従い、必要性と完了条件を定義してから記録します。

## 操作（v0.4）

- 青い部隊をクリックして選択
- B：陣形を描く。空いている戦場をドラッグして前列の形を指定
- 移動経路：空いている戦場をドラッグして経路を指定。部隊の現在位置から移動する
- 経路線上の任意の場所をドラッグすると、その位置に編集点を追加して経路を曲げられる
- 幅 C：陣形の中心を基準に、描いた形を保ったまま幅を変更
- 速度：1x / 2x / 4x。停止・再開は別ボタン
- リセットで3対3の初期状態に戻す

## 戦闘ロジック（v0.4）

- 自軍3部隊・敵軍3部隊。全て同じ歩兵能力で、兵種差はまだない
- 敵軍は最も近い自軍部隊へ接近し、接触するとその相手を追い続ける
- 接触距離に入ると双方の結束度が低下し、実際の前線が局所的に押し戻される
- 命令した陣形（破線）と、戦闘で変形した実際の前線（実線）を別々に表示
- 接触がなくなると、実際の前線は命令した形へ徐々に戻り、結束度も少し回復
- 正面・側面・背面の向きで受ける損害が変化。正面=1.0倍、側面=1.55倍、背面=2.1倍
- 結束度が尽きた部隊は敗走し、その部隊の前線表示が消えて戦線に穴ができる
- 自軍部隊が敗走した敵部隊の位置を越え、穴を通過すると「突破」と表示。片側の全ての部隊が敗走すると勝敗が決まる
- 部隊の結束度バー、接触中の組数、敗走数、ゲーム速度を表示

## 現在の簡略化・未実装

- 戦闘は部隊中心間距離を使った簡略モデル。兵士一人ずつの押し合いではない
- 変形は前線の局所的な押し戻し。側面の包囲、部隊の分断、支援関係の伝播は未実装
- 敵AIは接近と接触対象の固定のみ。陣形変更・予備投入・撤退判断は未実装
- 敗走部隊は表示上その場に残り、戦闘対象から外れる。実際に逃げていく移動は未実装
- 旋回の時間、明示的な向き変更、兵種、士気、地形は未実装
- 勝敗は全滅条件のみ。戦線維持や突破による勝利条件は未実装

## 検証について

- [No.297：陣形戦術マトリクス（完了）](docs/verification/297-formation-tactics-matrix.md)
- [No.298：通常プレイUI・操作負荷](docs/verification/298-play-ui-and-input-load.md)

検証済み項目、結果、検証方法、未確認事項は[検証記録一覧](docs/verification/README.md)と各レポートに記録します。Canvas/DOMを模擬したロジック試験と、実ブラウザでの手動確認は区別して記録します。


- [検証274：予測着弾点・遮蔽先の発射時固定](docs/verification/274-predicted-impact-snapshot.md)
- [検証ページ：No.274 予測着弾点](no274-predicted-impact-snapshot.html)
- [検証273：標的切替時の速度履歴リセット](docs/verification/273-target-switch-velocity-reset.md)
- [検証ページ：No.273 標的切替](no273-target-switch-velocity-reset.html)
- [検証272：同時射撃・遮蔽解決順の決定性](docs/verification/272-simultaneous-arrow-resolution.md)
- [検証ページ：No.272 同時射撃解決](no272-simultaneous-arrow-resolution.html)
- [検証271：射線上の味方スロット特定](docs/verification/271-friendly-ray-slot-identification.md)
- [検証ページ：No.271 射線上の味方スロット](no271-friendly-ray-slot-identification.html)
- [検証270：兵士スロット損耗の統合データ契約監査](docs/verification/270-slot-damage-integration-contract.md)\n- [検証ページ：No.270 スロット損耗契約](no270-slot-damage-integration-contract.html)\n- [検証269：盾スロット損耗と遮蔽穴の時間変化](docs/verification/269-shield-slot-degradation.md)\n- [検証ページ：No.269 盾スロット損耗](no269-shield-slot-degradation.html)\n- [検証268：盾面方向・射角・身体遮蔽の分離](docs/verification/268-shield-facing-angle-separation.md)\n- [検証ページ：No.268 盾面方向・射角](no268-shield-facing-angle-separation.html)\n- [検証267：兵士スロット単位の味方遮蔽](docs/verification/267-slot-level-projectile-blocking.md)
- [検証266：兵士スロット・盾列の遮蔽幾何](docs/verification/266-shield-slot-geometry.md)
- [検証265：盾スクリーン・味方遮蔽・誤射の比較](docs/verification/265-shield-screen-friendly-fire-comparison.md)
- [検証264：混成3対3・弓兵個別矢＋近接即時圧力方式の比較](docs/verification/264-3v3-mixed-arms-comparison.md)
- [検証263：3対3弓兵戦闘・即時圧力方式と個別矢方式の比較](docs/verification/263-3v3-bow-combat-comparison.md)
- [検証262：個別矢アダプターの標的履歴・飛翔状態テスト](docs/verification/262-projectile-adapter-state-tests.md)
- [検証261：統合戦闘の標的選択と速度履歴の接続監査](docs/verification/261-projectile-target-selection-integration-audit.md)
- [検証260：速度推定窓・位置ノイズ・検出閾値](docs/verification/260-projectile-velocity-estimation-noise-window.md)
- [検証259：速度変化検出と標的切替時の速度履歴](docs/verification/259-projectile-lead-velocity-change-and-target-switch.md)
- [検証258：弓兵の先読み時間上限と標的急変時の命中率](docs/verification/258-projectile-lead-horizon-sensitivity.md)
- [検証257：標的の停止・反転・旋回時の先読み安定性](docs/verification/257-projectile-leading-maneuver-stability.md)
- [2026-12-14継続作業チェックポイント](docs/verification/CONTINUATION-2026-12-14.md)
- [検証256：移動標的・盾列・味方遮蔽を含む個別矢比較](docs/verification/256-moving-target-projectile-and-shield-interception.md)

- [検証276：全陣営スロットの最初の接触点](docs/verification/276-first-contact-all-slots.md)
- [検証ページ：No.276 最初の接触点](no276-first-contact-all-slots.html)
- [検証275：飛翔中の動的遮蔽・実衝突](docs/verification/275-inflight-dynamic-blocking.md)
- [検証ページ：No.275 飛翔中の動的遮蔽](no275-inflight-dynamic-blocking.html)

- [検証277：盾面防御・同時矢損害](docs/verification/277-slot-damage-shield-facing.md)
- [検証ページ：No.277 盾面防御・同時矢損害](no277-slot-damage-shield-facing.html)

- [検証278：個別損耗から区画・前線崩壊への伝播](docs/verification/278-section-collapse-propagation.md)
- [検証ページ：No.278 区画崩壊・前線伝播](no278-section-collapse-propagation.html)

- [検証279：slot HP・セーブ互換契約](docs/verification/279-slot-hp-save-compatibility.md)
- [検証ページ：No.279 slot HP・セーブ互換](no279-slot-hp-save-compatibility.html)

- [検証280：Workerのslot HP互換](docs/verification/280-worker-slot-hp-compatibility.md)
- [検証ページ：No.280 Worker slot HP互換](no280-worker-slot-hp-compatibility.html)

- [検証281：統合シミュレーターへの個別HP接続](docs/verification/281-integrated-slot-hp.md)
- [検証ページ：No.281 統合slot HPテスト](no281-integrated-slot-hp-tests.html)

- [検証282：個別HPの長時間・保存整合性](docs/verification/282-slot-hp-stress-tests.md)
- [検証ページ：No.282 個別HPストレステスト](no282-slot-hp-stress-tests.html)


## 現行の実行ロードマップ

残課題・優先順位・完成判定の正本は [統合残課題ロードマップ v2（2026-12-14）](docs/verification/MASTER-ROADMAP-2026-12-14.md) を参照してください。過去のNo.別レポートは検証履歴として保持します。

- [統合残課題ロードマップ v2（現行の正本）](docs/verification/MASTER-ROADMAP-2026-12-14.md)
- [M1：Chromium E2E実行ランナー・準備記録](docs/verification/M1-browser-e2e-runner.md)
- [M1：ローカルPlaywright実行スクリプト](scripts/run-integrated-e2e.py)

- [No.300：個別矢の統合解決契約](docs/verification/300-arrow-resolution-contract.md)
- [No.300：候補解決器テストページ](no300-arrow-resolution-contract.html)

- [No.301：部隊中心近似とslot単位遮蔽の幾何比較](docs/verification/301-shield-screen-geometry-comparison.md)
- [No.301：比較テストページ](no301-shield-screen-geometry-comparison.html)

- [No.302：即時圧力とslot遮蔽の攻撃予算比較](docs/verification/302-attack-budget-comparison.md)
- [No.302：比較テストページ](no302-attack-budget-comparison.html)

- [M2：即時圧力方式へのslot単位味方誤射接続](docs/verification/M2-friendly-fire-slot-integration.md)

- [M3：突破回廊・敵の実通過検証](docs/verification/M3-breakthrough-corridor-and-traversal.md)


## 現行ロードマップ・直近の検証

- [統合残課題ロードマップ v2（M0〜M8）](docs/verification/MASTER-ROADMAP-2026-12-14.md)：現在の実行計画の正本。
- [M2攻撃・味方誤射・slot HPデータ契約監査](docs/verification/M2-attack-data-contract-audit.md)：現行攻撃経路と未解決点。
- [No.303：代表射線と射手slot別の複数射線比較](docs/verification/303-multi-ray-shield-geometry.md)
- [No.303比較ページ](no303-multi-ray-shield-geometry.html)
- [継続作業チェックポイント](docs/verification/CONTINUATION-2026-12-14.md)

- [No.304：現行formationSlots形状での代表射線・複数射線比較](docs/verification/304-real-formation-slot-ray-comparison.md)
- [No.304比較ページ](no304-real-formation-slot-ray-comparison.html)

- [No.305：実攻撃解決式による味方誤射・盾slot損耗](docs/verification/305-live-slot-attrition.md)
- [No.305比較ページ](no305-live-slot-attrition.html)

- [No.306：複数弓兵の相互遮蔽・同tick誤射集約](docs/verification/306-multi-archer-crossfire.md)
- [No.306比較ページ](no306-multi-archer-crossfire.html)

- [No.307：盾frontGuardと身体遮蔽の分離](docs/verification/307-shield-frontguard-body-occlusion.md)
- [No.307比較ページ](no307-shield-frontguard-body-occlusion.html)

- [No.308：身体遮蔽ルール候補の比較](docs/verification/308-body-occlusion-candidates.md)
- [No.308比較ページ](no308-body-occlusion-candidates.html)

- [No.309：盾部隊の回転と遮蔽slotの変化](docs/verification/309-shield-rotation-occlusion.md)
- [No.309比較ページ](no309-shield-rotation-occlusion.html)

- [No.310：実transformFormationSlotsによる回転検証](docs/verification/310-transform-formation-slots-rotation.md)
- [No.310比較ページ](no310-transform-formation-slots-rotation.html)

- [No.311：moveBlue高速旋回とformBuff](docs/verification/311-moveblue-high-speed-formbuff.md)
- [No.311比較ページ](no311-moveblue-high-speed-formbuff.html)

- [No.312：globalMoveWorkerとmain moveBlueの軌道一致](docs/verification/312-worker-main-route-parity.md)
- [No.312比較ページ](no312-worker-main-route-parity.html)

- [No.313：3部隊同時route予約とmain開始時刻](docs/verification/313-three-route-delay-integration.md)
- [No.313比較ページ](no313-three-route-delay-integration.html)

- [No.314：部隊routed時のglobalMoveSchedule再予約](docs/verification/314-routed-global-move-replan.md)
- [No.314比較ページ](no314-routed-global-move-replan.html)

- [No.315：既存移動中の新規route追加](docs/verification/315-add-route-during-movement.md)
- [No.315比較ページ](no315-add-route-during-movement.html)

- [No.316：衝突draftと既存route維持](docs/verification/316-blocked-draft-preserves-existing-routes.md)
- [No.316比較ページ](no316-blocked-draft-preserves-existing-routes.html)

- [No.317：複数waypoint・off-center anchorのroute追加](docs/verification/317-multi-waypoint-offcenter-anchor.md)
- [No.317比較ページ](no317-multi-waypoint-offcenter-anchor.html)

- [No.318：既存route線の任意点編集](docs/verification/318-edit-existing-route-line.md)
- [No.318比較ページ](no318-edit-existing-route-line.html)

- [No.319：route endpoint編集とpointercancel](docs/verification/319-endpoint-edit-pointercancel.md)
- [No.319比較ページ](no319-endpoint-edit-pointercancel.html)

- [No.321：Workerエラー・起動失敗時のroute安全性](docs/verification/321-worker-failure-paths.md)
- [No.321 Node回帰テスト](tests/no321-worker-failure-paths.test.js)

- [No.322：routeEdit完了とpending Worker失敗の競合](docs/verification/322-route-edit-pending-error.md)
- [No.322 Node回帰テスト](tests/no322-route-edit-pending-error.test.js)

- [No.323：routeEditとpending予約の入力順序](docs/verification/323-route-edit-pending-order.md)
- [No.323 Node回帰テスト](tests/no323-route-edit-pending-order.test.js)

- [No.324：部隊敗走・軍全体敗北・時間切れ評価の境界](docs/verification/324-victory-thresholds.md)
- [No.324 Node回帰テスト](tests/no324-victory-thresholds.test.js)

- [No.325：支援切断を狙う敵AIの目標変更・復帰](docs/verification/325-support-cut-target.md)
- [No.325 Node回帰テスト](tests/no325-support-cut-target.test.js)

- [No.326：支援切断AIの目標変更後の移動方向](docs/verification/326-support-cut-movement.md)
- [No.326 Node回帰テスト](tests/no326-support-cut-movement.test.js)

- [No.327：支援圧力0.55倍の実攻撃式への影響](docs/verification/327-support-pressure-factor.md)
- [No.327 Node回帰テスト](tests/no327-support-pressure-factor.test.js)

- [No.328：複数攻撃者のcrowdFactorと支援倍率の合成](docs/verification/328-crowd-factor-support-composition.md)
- [No.328 Node回帰テスト](tests/no328-crowd-factor-support-composition.test.js)

- [No.329：6兵種×将軍×敵難易度での支援圧力倍率](docs/verification/329-support-pressure-matrix.md)
- [No.329 Node回帰テスト](tests/no329-support-pressure-matrix.test.js)

- [No.330：弓兵friendly fireと支援圧力の複合条件](docs/verification/330-friendly-fire-support-composition.md)
- [No.330 Node回帰テスト](tests/no330-friendly-fire-support-composition.test.js)

- [No.331：friendly fire損害のslot反映・区画HP同期](docs/verification/331-friendly-fire-slot-damage.md)
- [No.331 Node回帰テスト](tests/no331-friendly-fire-slot-damage.test.js)

- [No.332：friendly fireで射線blockerが死亡するまでの時間](docs/verification/332-friendly-fire-blocker-time.md)
- [No.332 Node回帰テスト](tests/no332-friendly-fire-blocker-time.test.js)

- [No.333：複数弓兵によるfriendly fire blocker損耗速度](docs/verification/333-multi-archer-blocker-time.md)
- [No.333 Node回帰テスト](tests/no333-multi-archer-blocker-time.test.js)

- [No.334：同一tickのfriendly fire重複incidentによる射線外損害](docs/verification/334-friendly-fire-stale-incident.md)
- [No.334 Node回帰テスト](tests/no334-friendly-fire-stale-incident.test.js)

- [No.335：friendly fire slot capと通常攻撃overflowの分離](docs/verification/335-friendly-fire-cap-isolation.md)
- [No.335 Node回帰テスト](tests/no335-friendly-fire-cap-isolation.test.js)

- [No.336：支援部隊の離脱・代替・敗走による圧力切替](docs/verification/336-support-reallocation-pressure.md)
- [No.336 Node回帰テスト](tests/no336-support-reallocation-pressure.test.js)

- [No.331：弓兵friendly fireのslot損害・区画HP同期とoverflow修正](docs/verification/331-friendly-fire-overflow.md)
- [No.331 production-source Node回帰テスト](tests/no331-friendly-fire-overflow.test.js)

- [No.332：同一tick内のblocker死亡と複数弓兵の誤射損害](docs/verification/332-same-tick-friendly-fire.md)
- [No.332 Node回帰テスト](tests/no332-same-tick-friendly-fire.test.js)

- [No.333：複数部隊・複数区画のfriendly-fire blocker選択](docs/verification/333-multi-blocker-sections.md)
- [No.333 Node回帰テスト](tests/no333-multi-blocker-sections.test.js)

- [No.334：複数弓兵のfriendly-fire event順序反転](docs/verification/334-friendly-fire-event-order.md)
- [No.334 Node回帰テスト](tests/no334-friendly-fire-event-order.test.js)


- [No.337：マウス修飾描画・陣形スタンプ](docs/verification/337-mouse-drawing-stamps.md)
- [No.337 Node回帰テスト](tests/no337-mouse-drawing-stamps.test.js)

- [No.338：陣形操作のpointercancel復元・再編中入力ガード](docs/verification/338-formation-pointercancel-rollback.md)
- [No.338 回帰テスト](tests/no338-formation-pointercancel-rollback.test.mjs)

- [No.339：統合シミュレーターのJavaScript構文エラー修正](docs/verification/339-integrated-simulator-syntax-fix.md)
- [No.339 構文回帰テスト](tests/no339-integrated-simulator-syntax.test.mjs)

- [No.384：連続再計画中の再生状態保持](docs/verification/384-playback-state-across-replans.md)
- [No.384 回帰テスト（No.355 browser workflow harness）](tests/browser/no355-formation-workflow.spec.mjs)

- [No.385：候補置換・競合・Worker例外・リサイズ時の再生状態](docs/verification/385-playback-state-replacement-resize.md)

- [No.386：連続リサイズ・既存経路・paused・Worker再試行](docs/verification/386-resize-retry-playback-state.md)

- [No.387：連続リサイズ中の旧Worker応答・draft取消](docs/verification/387-stale-worker-and-draft-cancel-after-resize.md)

- [No.388：自然完了・手動解除・敗走と候補draft予約](docs/verification/388-existing-route-terminal-state-during-draft.md)
- [No.389：複数既存経路の部分終了と残存経路の再計画](docs/verification/389-partial-terminal-routes-replanning.md)
- [No.390：部分再計画後の最終経路終了とschedule終端記録](docs/verification/390-terminal-state-after-partial-replan.md)
- [No.391：終端済みschedule後の新規移動予約分離](docs/verification/391-fresh-schedule-after-terminal-state.md)


- [No.392：終端済みschedule後の旧Worker世代競合](docs/verification/392-stale-worker-generations-after-terminal-schedule.md)

- [No.393：最新Worker成功直後の経路終端判定](docs/verification/393-terminal-state-immediately-after-schedule-success.md)


- [No.394：複数部隊の同一更新内における終端状態混在](docs/verification/394-mixed-terminal-routes-same-tick.md)


- [No.395：混在終端後の残存route再計画中に発生する状態変化](docs/verification/395-mixed-terminal-replan-state-race.md)

- [No.396：混在終端状態からの最新Worker失敗とblocked収束](docs/verification/396-mixed-terminal-latest-worker-failure.md)

- [No.397：blocked状態からの新規route確定による復帰](docs/verification/397-recovery-from-blocked-movement-schedule.md)

- [No.398：blocked後のroute確定失敗とdraft再試行](docs/verification/398-blocked-route-failure-draft-retry.md)

- [No.399：blockedからの再試行中における取消・部隊切替・reset](docs/verification/399-blocked-retry-cancel-switch-reset.md)

- [No.400：blocked再試行の取消・部隊切替後における再予約失敗](docs/verification/400-blocked-retry-replacement-failure.md)

- [No.401：blocked状態からのdraftなし再予約と全route解除](docs/verification/401-blocked-schedule-retry-without-draft.md)

- [No.402：敗走・手動解除を自然完了と誤判定しない](docs/verification/402-rout-and-manual-removal-not-natural-completion.md)

- [No.403：一部route無効化後の残存route再予約](docs/verification/403-surviving-routes-after-partial-invalidation.md)

- [No.404：複数世代の残存route再予約競合](docs/verification/404-multi-generation-survivor-replan-race.md)

- [No.405：最新残存route Worker失敗後のclean blocked収束](docs/verification/405-latest-survivor-worker-failure-clean-blocked.md)

- [No.406：最新Worker失敗後のblocked状態からの再予約復帰](docs/verification/406-recovery-from-latest-worker-blocked-state.md)

- [No.407：blocked復帰後のC-only route時間進行・自然完了](docs/verification/407-recovered-c-only-route-natural-completion.md)

- [No.408：自然完了後に確定した新routeの独立性](docs/verification/408-fresh-route-after-natural-completion.md)

- [No.409：自然完了後の新route失敗・draft保持・再試行](docs/verification/409-fresh-route-failure-draft-retry.md)


- No.410：失敗draft取消・再予約中reset後の状態整合性を追加（2ケース・54 assertion）。実Chromium E2Eは未実施。詳細は [検証記録](docs/verification/410-cancel-failed-draft-and-reset-pending-retry.md)。


- No.411：失敗draft取消後の同一部隊route再描画を追加（1ケース・52 assertion）。実Chromium E2Eは未実施。詳細は [検証記録](docs/verification/411-redraw-route-after-failed-draft-cancel.md)。


- No.412：移動中routeの再編集後、最新routeだけを再予約・自然完了する回帰ケースを追加（1ケース・43 assertion）。HTML／Worker／Playwright構文PASS、実Chromium E2E未実施。詳細は [検証記録](docs/verification/412-edit-route-before-natural-completion.md)。


- No.413：移動中routeの再編集予約がWorker error／no-safe-orderで失敗した場合の既存route維持・draft保持・取消／再試行を追加（2ケース・81 assertion）。製品コード変更なし。構文PASS、実Chromium E2E未実施。詳細は [検証記録](docs/verification/413-moving-route-edit-failure-and-retry.md)。


- No.414：移動中route再編集pending中に別部隊route解除／編集中部隊敗走が起きた場合のsnapshot再計画を追加（2ケース・49 assertion）。無効route／draftの復活なし。製品コード変更なし。構文PASS、実Chromium E2E未実施。詳細は [検証記録](docs/verification/414-pending-route-edit-state-invalidation.md)。
