# M2：攻撃・味方誤射・slot HPデータ契約の監査（2026-12-14）

## 対象と証拠の区分

- 対象製品ソース：integrated-simulator.html
- 監査時の製品HTML blob SHA：6ddea566c9e15f0d33632d7128f2e8cefc42230f
- 照合資料：No.271、272、275、276、277、281、282
- 今回の作業：ソース静的監査。製品コードは変更していない。
- V8／DOMモックの独立候補モデルのPASSは、統合製品コードのPASSとして扱わない。

## 1. 現行製品コードで確認できた攻撃経路

### 1-1. 近接・槍・弓の共通経路

現行コードはattackPairs()で攻撃者と対象の生存soldierSlotsを組み合わせ、兵種のreach以内にあるslot pairを作る。

兵種プロファイルの射程は次のとおり。

| 兵種 | reach | ranged |
|---|---:|---|
| 通常歩兵 | 14 | false |
| 盾歩兵 | 14 | false |
| 槍歩兵 | 22 | false |
| 弓兵 | 130 | true |
| 軽騎兵 | 14 | false |
| 騎兵 | 14 | false |

buildAttackResolution()は攻撃可能な敵部隊のうち、部隊中心距離が最も近い1部隊を攻撃対象にし、区画ごとの接触方向・接触数から圧力を計算する。

弓兵はranged=trueにより前線押し戻し対象から除外される。また、ペア距離24未満ではbowMelee=.45となり、近接時の圧力を落とす。したがって現行の弓は「reach 130の即時圧力攻撃＋近接時の弱体化」であり、矢の飛翔状態を持つ攻撃ではない。

### 1-2. 現行の味方誤射・遮蔽

現行findFriendlyFireBlocker()は次の近似を使っている。

- 射線の始点：射手部隊の中心座標
- 射線の終点：敵部隊の対象区画中心
- 遮蔽候補：同陣営の他部隊の中心座標
- 遮蔽条件：射線分上で、味方部隊中心からの距離が24px未満
- 遮蔽先の戻り値：部隊と線分上の点。slotIdは返さない。

applyFriendlyFireDamage()は遮蔽位置に最も近い味方区画を選び、applySectionDamage()をpreferredIdsなしで呼び出す。preferredIdsがない場合、同区画の前列slotから損害が配分される。

したがって、現行製品コードは「射線上に味方部隊がいる」ことを近似しているだけで、**実際に射線を横切った兵士slotを特定していない。** No.281の統合HP接続後も、この近似は残っている。

### 1-3. slot HPとの接続

通常攻撃の攻撃ペアはdefender slot IDを保持し、applyAttackResolutions()からapplySectionDamage()へpreferredIdsを渡す。そのため、近接・槍・弓の敵側損害は接触slot優先の損害配分へ接続されている。

ただし、味方誤射だけはslotIdを保持せず、最寄り区画の前列slotへ損害を与える。この経路だけ、slot単位の射線・衝突情報が欠けている。

## 2. 個別矢・遮蔽候補資料との不一致

No.271〜277は、独立モデルで次の候補を検証している。

| 資料 | 独立検証の到達点 | 製品コードへの接続 |
|---|---|---|
| No.271 | 射手slotから着弾点への線分で、最初の味方slotを特定。9/9 PASS | 未接続 |
| No.272 | 同tick開始時の生存slotをsnapshot化し、全矢の遮蔽先を確定後に損害を一括適用。6/6 PASS | 未接続 |
| No.275 | 飛翔中の現在座標で動的遮蔽を再判定。4/4 PASS | 未接続 |
| No.276 | 味方・敵全slotの最初の接触を選び、誰にも触れなければミス。5/5 PASS | 未接続 |
| No.277 | 盾面正面50度以内の損害0.68倍、同時矢、slot／区画HP同期。9/9 PASS | 未接続 |

これらはV8・DOMモック等の独立候補試験であり、統合製品コード・実Chromium E2Eの合格ではない。

## 3. 現時点のデータ契約上の問題

1. 射線の始点が部隊中心で、具体的な射手slotではない。
2. 終点が対象区画の現在中心で、発射時の予測着弾点を保持していない。
3. 遮蔽候補が味方部隊中心で、生存slot全体ではない。
4. 遮蔽結果にslotIdがなく、slot HPの具体的な損耗先を指定できない。
5. 矢の飛翔状態がなく、飛翔中に味方が射線へ入る／射線外へ移動する変化を扱えない。
6. 同tick複数矢の遮蔽先snapshot・損害集約ルールが製品攻撃解決に接続されていない。
7. 盾面防御候補（正面50度・0.68倍）が製品の盾frontGuard=.68と似た値を持つが、角度条件は製品側に接続されていない。値が似ているだけで同一仕様とは扱わない。

## 4. M2での実行順

### M2-A：現行近似の回帰基準を固定

- [ ] 通常歩兵・盾・槍・弓の各攻撃経路でslot HPと区画HPの合計が一致するか確認。
- [ ] 味方誤射が現行の前列slot近似に流れる条件を固定し、変更前後比較の基準にする。
- [ ] 攻撃者・標的・部隊・slotの配列順を逆転しても同じ結果になるか確認。
- [ ] 同時攻撃解決の前後順を逆転してもHP・圧力・座標が一致するか再確認。

### M2-B：弓兵の攻撃モデルを比較して決定

次の二案を同一条件で比較する。まだ製品コードへ個別矢を接続しない。

- 案A：現行の即時圧力方式を維持し、射手slot／対象slotを使った射線判定とslot単位の味方誤射を追加する。
- 案B：No.271〜277の候補を統合し、矢オブジェクト・飛翔時間・予測着弾点・動的遮蔽・最初の接触・同時矢の一括損害を実装する。

比較指標：
- 弓兵の役割が画面から読み取れるか
- 味方誤射が実際の射線と一致するか
- 盾の正面・側面・背面が異なる結果になるか
- 移動・再編中の味方が射線へ入った場合の挙動
- 同tick／同一slotへの複数矢の決定性
- 3対3でのCPU負荷・矢の同時数・長時間のメモリ増加
- 現行方式と比べて戦術判断に新しい価値が生まれるか

### M2-C：選択した方式を製品コードへ接続

- [ ] 射線の始点・終点・遮蔽slotId・損害先slotIdのデータ契約を一本化。
- [ ] 盾面防御と身体遮蔽を分離。
- [ ] slot HP・区画HP・死亡slot除外・セーブ互換を維持。
- [ ] 既存の近接・槍・弓・味方誤射の回帰テストを統合。
- [ ] No.281 17項目・No.282 4項目と実戦固定tickを再実行。
- [ ] 統合Chromium E2Eで攻撃・遮蔽・死亡・前線穴を確認。

## 5. 今回の結論

個別slot HPは通常攻撃の敵側損害へ接続済みだが、味方誤射だけは部隊中心・区画中心の近似が残る。個別矢・動的遮蔽の独立検証結果は豊富だが、製品コードへ接続した証拠はない。

したがってM2は、いきなり矢オブジェクトを実装するのではなく、まず現行方式と個別矢方式を同条件で比較する。ゲームの核である「陣形・配置・移動が戦術になる」ことに新しい価値を加えず、単に内部処理だけを複雑にするなら案Aを優先する。

**今回、製品コードは変更していない。**

## 6. No.300：候補解決器の統合契約テスト（2026-12-15）

No.271/272/275/276/277に分散していた候補規則を、独立した1つの解決器へまとめた。詳細：[No.300レポート](300-arrow-resolution-contract.md)、[テストページ](../../no300-arrow-resolution-contract.html)、[Chromium結果JSON](data/no300-arrow-resolution-contract-chromium-2026-12-15.json)。

- Chromium 144 + Playwright page.set_content：14/14 PASS、pageerror 0件。
- 最初の接触slot、射線外除外、発射元部隊除外、同距離の決定性、飛翔中の味方進入・離脱、死亡後の開口、同tick snapshot、配列順不変、盾面防御分離、slot HP／区画HP同期、ゼロ長線分を確認。
- 初回試験で盾正面の向き期待値と損害量にテスト側の誤りがあり修正。ゼロ長線分はNo.271の契約に合わせて衝突なしとした。

**重要：** これは独立候補解決器のブラウザ実行であり、integrated-simulator.htmlの製品コード、Canvas、製品Worker、No.281/282を実行したものではない。製品コード・製品パラメータは変更していない。

## 7. 次に解くべきM2の比較課題

No.263〜267の比較は固定条件1回で、矢のダメージ換算が仮値、現行圧力と個別矢で攻撃粒度が異なる。特にNo.267は盾スクリーン下で個別矢10,800射中10,794射が味方slotに遮蔽され、敵命中は6射（0.06%）だった。これは「盾が強すぎる」と確定する値ではなく、固定配置・射線・間隔に依存する幾何結果である。

次は製品実装へ急がず、同じslot配置・攻撃量基準で次の条件を比較する。

1. 盾スクリーンの区画間隔12/16/24px。
2. 入射角0/15/30/45/60/75度。
3. 中央slot損耗で局所的な射線の穴が開く条件。
4. 盾の正面・側面・背面（身体遮蔽率は同じ、被害軽減のみ別）。
5. 移動中に味方が射線へ入る／外れる条件。

比較指標は敵slot損害、味方誤射slot損害、遮蔽率、区画HP、slot死亡と開口までの時間。現行方式の0.35倍圧力残存と個別矢の物理衝突は同じ仕様ではないため、単純な勝敗・残存率だけで優劣を決めない。

## 8. No.301：現行部隊中心遮蔽とslot遮蔽の同一幾何比較（2026-12-15）

No.268と同じ15レイ配置を使い、現行の部隊中心24px近似とslot中心8px判定を比較した。詳細：[No.301レポート](301-shield-screen-geometry-comparison.md)、[テストページ](../../no301-shield-screen-geometry-comparison.html)、[Chromium結果JSON](data/no301-shield-screen-geometry-comparison-chromium-2026-12-15.json)。

- 54条件・810 ray rows（18幾何条件×15レイを盾面3方向で反復）、ユニークな幾何レイ270本。
- slot判定は103/270本（38.1%）、部隊中心近似は54/270本（20.0%）。
- 18幾何条件中10条件で結果が異なり、すべてslot判定の方が遮蔽数が多い。
- 盾面の向きは身体遮蔽数を変えず、被害倍率だけを変える不変条件を確認。
- Chromium 144 + Playwright page.set_contentで4/4 PASS、pageerror 0件。

これは静的幾何比較であり、戦闘ダメージ・矢の飛翔・HP損耗・勝敗比較ではない。部隊中心24pxの比較モデルも、現行攻撃解決全体の完全再現ではない。製品コード・製品値は未変更。

**M2への示唆：** 個別矢方式を採用するかどうかと、味方誤射の対象をslot単位で正確にするかどうかは分離して判断する。即時圧力方式を維持したままslot単位の遮蔽・誤射損害だけを導入する案も比較対象に加える。

## 9. No.302：同一攻撃予算での3方式比較（2026-12-15）

No.301の幾何条件を使い、現行中心近似、slot遮蔽＋即時圧力、slot遮蔽＋個別矢物理停止の3方式を、同じ15射・1射1.0の正規化攻撃予算で比較した。詳細：[No.302レポート](302-attack-budget-comparison.md)、[テストページ](../../no302-attack-budget-comparison.html)、[Chromium結果JSON](data/no302-attack-budget-comparison-chromium-2026-12-15.json)。

| 方式 | 敵側損害/条件 | 味方損害/条件 |
|---|---:|---:|
| 現行中心近似＋0.35残圧 | 13.050 | 0.540 |
| slot遮蔽＋0.35残圧 | 11.281 | 1.030 |
| slot遮蔽＋個別矢物理停止 | 9.278 | 0.916 |

54条件・810正規化射撃。Chromium 144 + Playwright page.set_contentで5/5 PASS、pageerror 0件。

**M2の暫定方向：** 個別矢を採用するかと、味方誤射の対象slotを特定するかは分離する。現行の即時圧力リズムと0.35残圧を維持しつつ、遮蔽slotを特定して0.18損害をそのslotへ適用する案Aを、製品統合前の第一候補とする。ただし、実際の統合HTML攻撃式・slot HPを使ったフルtick比較はまだ未実施であり、製品実装の決定ではない。

## 10. 統合HTMLへ候補Aを接続（2026-12-15）

No.302で暫定第一候補とした「即時圧力＋slot単位遮蔽＋slot単位味方誤射」をintegrated-simulator.htmlへ接続した。実装記録：[M2 slot誤射統合](M2-friendly-fire-slot-integration.md)。

- findFriendlyFireBlockerは部隊中心近似から、生存slotの射線距離判定へ変更。8px以内で最初に射線を横切るslotを選ぶ。
- blocker.slot.sectionを味方誤射の損害区画に使い、blocker.slot.idを既存applySectionDamageへ渡す。
- 敵側0.35残圧、味方誤射0.18、即時圧力、攻撃頻度は維持。
- 統合HTMLの実関数とrunFriendlyFireSlotTestsをV8で抽出実行。buildAttackResolutionと既存slot HP配分を含む12/12 PASS。周辺依存の一部はテストstub。
- Playwright統合ランナーにも12項目の回帰を追加。

**未確認：** Chromiumで統合HTMLを読み込んだ実行、No.281/282、実際の3対3戦闘。したがってM2は未完了。8pxの製品適合性も未確定。


## 11. No.303：代表射線と射手slot別の複数射線比較（2026-12-15）

結果：[No.303レポート](303-multi-ray-shield-geometry.md)／[比較ページ](../../no303-multi-ray-shield-geometry.html)／[Chromium結果JSON](data/no303-multi-ray-shield-geometry-chromium-2026-12-15.json)。

- 合成5区画×3列の弓兵15slot・敵15slotを用い、代表射線5本と射手slot→対象slotの225本を比較。
- 盾列全面は代表線5/5遮蔽に対して、複数射線は145/225（64.4%）。
- 中央1区画欠損は代表線4/5、複数射線86/225（38.2%）。
- 横11pxずれは代表線0/5だが、複数射線132/225（58.7%）。代表線が部分遮蔽を見逃す例。
- 中央3区画欠損では複数射線18/225（8.0%）。
- Chromium + Playwright page.set_contentで6/6 PASS、pageerror 0件。

**判定：** 代表線は遮蔽を区画単位で二値化し、部分遮蔽や横ずれを十分に表現できない可能性がある。ただし、今回の幾何は合成配置であり、実formationSlots・実攻撃解決・ダメージ・勝敗・CPU負荷を検証していない。製品コード・製品値は未変更。次は現行mainの実formationSlotsを使って同じ比較を行う。


## 12. No.304：現行formationSlots形状での射線比較（2026-12-15）

結果：[No.304レポート](304-real-formation-slot-ray-comparison.md)／[比較ページ](../../no304-real-formation-slot-ray-comparison.html)／[Chromium結果JSON](data/no304-real-formation-slot-ray-comparison-chromium-2026-12-15.json)。

- 現行mainのsectionLocal、5区画×3列、列depth、陣営向き、slot生存抽出、sectionCenter、findFriendlyFireBlockerの代表線判定式を独立ページへ再現。ユニット中心は比較用に配置し直している。
- 弓兵15slot→敵15slotの225射線を評価。Chromium 144.0.7559.96で8/8 PASS、pageerror 0件。
- 全面盾列は代表線5/5、複数射線225/225（100%）。
- 中央1区画欠損は代表線4/5、複数射線166/225（73.8%）。
- 中央3区画欠損は代表線0/5、複数射線38/225（16.9%）。
- 横11px/22pxずれは代表線5/5のまま、複数射線96.0%/88.0%。
- 中央前列slotを1人失っても、他列が残るため遮蔽数は変わらなかった。
- 225射線×15遮蔽slotの1回評価は2,000回平均約0.176ms（slot生成込み。低性能端末や複数部隊の保証ではない）。

**No.303の訂正：** 合成配置で出た「横11pxずれで代表線0/5」は、現行formationSlots形状では再現しなかった。合成配置固有の結果であり、一般化しない。一方、代表線では部分遮蔽率の差を表せない点は残る。製品コード・製品値は未変更。


## 13. No.305：実攻撃解決式での味方誤射・盾slot損耗（2026-12-15）

結果：[No.305レポート](305-live-slot-attrition.md)／[比較ページ](../../no305-live-slot-attrition.html)／[Chromium結果JSON](data/no305-live-slot-attrition-chromium-2026-12-15.json)。

- 現行mainからattackPairs、findFriendlyFireBlocker、buildAttackResolution、applyFriendlyFireDamage、applySectionDamage、slot HP同期を抽出したChromiumハーネスで600秒・36,000tickを実行。
- A弓兵15slot、B盾兵14slot（gapExpand=36、先頭区画2列）、X敵15slot。A→Xの攻撃ペア143組。
- Chromium 144.0.7559.96 + Playwright page.set_contentで11/11 PASS、pageerror 0件。
- 600秒でBは14slot中8slot死亡、HP合計500→223.5。中央隣接区画2つが0HP、中央区画は23.536HP。代表線遮蔽は5/5→1/5、複数slot射線は215/225→89/225。
- 420秒時点で遮蔽イベントが5区画分から1区画分へ低下。遮蔽slot死亡後は同区画の次列slotへ切り替わる。
- 同一位置・同一HPでtroopTypeだけshield→infantryへ変更し、600秒を再実行。最終HP、slot HP/alive、blocker IDが完全一致。

**重要な仕様確認：** 現行findFriendlyFireBlockerはtroopTypeや盾面角度を参照しない。通常歩兵も盾兵も同じ身体遮蔽として味方射線を遮る。shieldのfrontGuard=.68は敵から受ける正面損害係数であり、味方誤射の身体遮蔽や被害軽減へは適用されていない。製品コード・製品値は未変更。


## 14. No.306：複数弓兵の相互遮蔽・同tick誤射集約（2026-12-15）

結果：[No.306レポート](306-multi-archer-crossfire.md)／[比較ページ](../../no306-multi-archer-crossfire.html)／[Chromium結果JSON](data/no306-multi-archer-crossfire-chromium-2026-12-15.json)。

- No.305と同じ現行main由来のattackPairs、buildAttackResolution、findFriendlyFireBlocker、applyFriendlyFireDamage、applySectionDamageを使用。2弓兵・盾兵B・敵Xで600秒を2配置×units順2通り実行。
- Chromium 144.0.7559.96 + Playwright page.set_contentで8/8 PASS、pageerror 0件。
- 近接配置C=(150,160)：A/C攻撃pair143/128。friendlyFire event216,483。被遮蔽unit別eventはB185,095、A15,694、C15,694。A/C各1slot、B11slot死亡。
- ずらし配置C=(130,190)：A/C攻撃pair143/20。event188,326は全てBが受け、A/Cは損耗なし。B12slot死亡。
- 2配置ともunits配列順を逆転しても、全ユニットのHP・全slot状態・イベント集計が一致。

**判定：** 弓兵同士も味方slotとして射線を遮り、配置次第で相互誤射が発生する。弓兵を離すと相互誤射を避けられる一方、Cの攻撃pair数は128→20へ減少。射手の配置そのものに戦術的なトレードオフが生まれる可能性がある。製品コード・製品値は未変更。


## 15. No.307：盾frontGuardと身体遮蔽の分離（2026-12-15）

結果：[No.307レポート](307-shield-frontguard-body-occlusion.md)／[比較ページ](../../no307-shield-frontguard-body-occlusion.html)／[Chromium結果JSON](data/no307-shield-frontguard-body-occlusion-chromium-2026-12-15.json)。

- 現行buildAttackResolution、attackPairs、findFriendlyFireBlockerを使い、正面・側面・背面の攻撃をshield/infantryで比較。Chromium 7/7 PASS。
- shield/infantryの受圧力合計比は正面0.7838、背面0.8933、側面0.9315。
- 各区画の実測比は`1 - frontRatio * (1 - 0.68)`と一致。frontGuard=.68は正面と判定された接触方向だけに作用。
- shieldのsectionAnglesを反転しても身体遮蔽blocker IDは不変。troopTypeをinfantryに変更しても不変。

**判定：** frontGuardは敵から受ける正面圧力を減らす。一方、身体遮蔽はslot位置だけで決まり、盾の向き・兵種に依存しない。現行の身体遮蔽は全兵士共通で、盾固有の遮蔽ではない。製品コード・製品値は未変更。


## 16. No.308：身体遮蔽ルール候補の比較（2026-12-15）

結果：[No.308レポート](308-body-occlusion-candidates.md)／[比較ページ](../../no308-body-occlusion-candidates.html)／[Chromium結果JSON](data/no308-body-occlusion-candidates-chromium-2026-12-15.json)。

- 全兵士の身体遮蔽（現行）、盾兵のみ、盾面が射手を向く場合のみ、の3候補を比較。
- 味方矢が敵向き盾の背後から来る場合：all-body 225/225、shield-only 225/225、shield-front 0/225。
- 通常歩兵が射線上の場合：all-body 225/225、shield-only 0/225。
- 敵矢が盾正面から来る場合：3候補すべて225/225。盾を反転するとshield-frontだけ0/225。
- Chromium 144.0.7559.96で6/6 PASS、pageerror 0件。

**判定：** 身体遮蔽と盾面防御は同じルールにしない方がよい。all-bodyは身体が射線を遮るルール、frontGuard/盾面は方向依存の防御効果として分離する。最終採用は未決。製品コード・製品値は未変更。


## 17. No.309：盾部隊の回転と遮蔽slotの変化（2026-12-15）

結果：[No.309レポート](309-shield-rotation-occlusion.md)／[比較ページ](../../no309-shield-rotation-occlusion.html)／[Chromium結果JSON](data/no309-shield-rotation-occlusion-chromium-2026-12-15.json)。

- 盾部隊のslot位置とsectionAnglesを-90°〜180°の10角度で回転。Chromium 6/6 PASS。
- 身体遮蔽は代表線5/5を維持し、slot別は216〜225/225。回転だけでは大きな射線開口は発生しなかった。
- 遮蔽担当slot IDは回転角によって変化。
- 盾面方向候補は0°で0/225、120°で96/225、150°で217/225、180°で225/225。

**判定：** 回転によって身体遮蔽の担当slotは変わるが、身体遮蔽そのものは大きく失われない。この配置では盾面方向の方が回転角へ強く依存する。固定位置の静的回転であり、実移動worker・旋回速度・隊列変形は未検証。製品コード・製品値は未変更。


## 18. No.310：実transformFormationSlotsによる回転検証（2026-12-15）

結果：[No.310レポート](310-transform-formation-slots-rotation.md)／[比較ページ](../../no310-transform-formation-slots-rotation.html)／[Chromium結果JSON](data/no310-transform-formation-slots-rotation-chromium-2026-12-15.json)。

- integrated-simulator.htmlからupdateSectionGeometry()・transformFormationSlots()をそのまま抽出し、0/45/90/135/180度の回転を実行。Chromium 7/7 PASS。
- slot位置は静的参照形状と1e-8以内で一致、slot間距離も浮動小数点誤差程度。slot ID/HP/alive維持。
- translation+rotation（215,130,0°→240,150,90°）も静的参照形状と一致。
- 身体遮蔽は代表線5/5、slot別216〜225/225。盾面方向候補は0°0/225→180°225/225。

**判定：** transformFormationSlots単体の剛体変換は安定。globalMoveWorker・route追従・旋回速度制限・formationLag・formBuff解除・実戦tickは未検証。製品コード・製品値は未変更。


## 19. No.311：moveBlue高速旋回とformBuff（2026-12-15）

結果：[No.311レポート](311-moveblue-high-speed-formbuff.md)／[比較ページ](../../no311-moveblue-high-speed-formbuff.html)／[Chromium結果JSON](data/no311-moveblue-high-speed-formbuff-chromium-2026-12-15.json)。

- 現行moveBlue、transformFormationSlots、updateSectionGeometry、updateFormationBuff、turnAngleを抽出して組み合わせ実行。Chromium 8/8 PASS。
- 高速（moveSpeed=200、turnSpeed=3）：37tick、isTurning22tick、警告10回、最大formationLag約0、formBuffは全期間true。
- 低速（50、0.5）：139tick、isTurning0tick、警告0回、最大lag約0、formBuffは全期間true。
- pivot anchor誤差は2.84e-14px以下。両routeとも完了。

**重要な未実装候補：** moveBlueは高速旋回警告を出すが、transformFormationSlotsが毎tick剛体回転し、updateFormationBuffはtemplateとのlagを0と判定する。そのため高速旋回でも一時変形・formBuff解除が起きない。以前の設計方針「高速旋回時は陣形効果を一時解除」と不一致の可能性。製品コード・製品値は未変更。


## 20. No.312：globalMoveWorkerとmain moveBlueの軌道一致（2026-12-15）

結果：[No.312レポート](312-worker-main-route-parity.md)／[比較ページ](../../no312-worker-main-route-parity.html)／[Chromium結果JSON](data/no312-worker-main-route-parity-chromium-2026-12-15.json)。

- workerのsimulateRoute()とmainのmoveBlue()/transformFormationSlots()を同じroute・速度で実行。4 routeすべて4/4 PASS。
- anchor=(0,0)/(0,30)/(0,-32)/(18,0)、単一・複数waypointを含む。
- worker/mainのsample数・durationが一致。全sampleのunit中心・全slot位置の最大誤差は2.34e-13px以下。

**判定：** 単独routeのworker予測とmain実移動は一致。globalMoveWorkerの3部隊同時plan()、delay、globalStartAt、複数route衝突回避は未検証。製品コード・製品値は未変更。


## 21. No.313：3部隊同時route予約とmain開始時刻（2026-12-15）

結果：[No.313レポート](313-three-route-delay-integration.md)／[比較ページ](../../no313-three-route-delay-integration.html)／[Chromium結果JSON](data/no313-three-route-delay-integration-chromium-2026-12-15.json)。

- worker plan()の3部隊予約delayをmain buildGlobalMoveInput()/moveBlue()/transformFormationSlots()へ反映。Chromium 5/5 PASS。
- 修正前、delay=.5秒のB/Cは0.5秒時点で1tick先行。軌道誤差B4.32px、C2.93px。A-B最小間隔もworker26.03pxに対しmain23.95px。
- moveBlue()の開始条件を`elapsed<=m.globalStartAt+1e-9`へ修正。update()がelapsedを先に加算するため、scheduled start時刻のtickではまだ初期位置を維持する。
- 修正後、3部隊すべてのworker/main軌道誤差は5.12e-13px以下。pair別最小間隔も一致（A-B26.03、A-C128.45、B-C34.51px）。
- 製品変更：integrated-simulator.htmlのmoveBlue()開始判定1箇所。commit `d194d9c26e4cb2a82b1cf6016ea49c587c34b162`。

**判定：** delay適用の1tick先行を解消。今回の交差routeでworker衝突予測とmain実移動が一致。別route形状・routed再予約・既存route追加は引き続き未検証。


## 22. No.314：部隊routed時のglobalMoveSchedule再予約（2026-12-15）

結果：[No.314レポート](314-routed-global-move-replan.md)／[比較ページ](../../no314-routed-global-move-replan.html)／[Chromium結果JSON](data/no314-routed-global-move-replan-chromium-2026-12-15.json)。

- 現行updateGlobalMovementSchedule/buildGlobalMoveInput/moveBlue/transformFormationSlotsとworker planを使用。Chromium 7/7 PASS。
- 3部隊の初回plan後、1秒時点でCをroutedへ変更。updateGlobalMovementSchedule()が再予約要求を1回発行し、そのtickの移動をスキップ。
- 再planはA/Bの現在位置・残りrouteを使用。CはrouteIdsから除外されるが、静止障害物としてworker計算に残る。
- 再予約後のA/B/C最大軌道誤差は4.13e-13px以下。pair別最小間隔もworker/mainで一致。
- requestGlobalMoveScheduleのWorker通信だけ同期stub。製品コード変更なし。

**判定：** routed状態変化後の再予約と残部隊の軌道整合は、今回の3部隊routeで成立。


## 23. No.315：既存移動中の新規route追加（2026-12-15）

結果：[No.315レポート](315-add-route-during-movement.md)／[比較ページ](../../no315-add-route-during-movement.html)／[Chromium結果JSON](data/no315-add-route-during-movement-chromium-2026-12-15.json)。

- 現行buildGlobalMoveInput、requestGlobalMoveSchedule成功callback、moveBlue、transformFormationSlots、worker planを使用。Chromium 7/7 PASS。
- A/B移動中（1秒経過）に停止中のCへdraft routeを追加。初回routeIdsはA/B、再予約後はA/B/C。
- 新plan delayはA/B/Cすべて0秒。Cのdraftはcommitされ、A/Bの既存routeも維持。
- A/B/Cのworker/main最大軌道誤差は1.03e-12px以下。pair別最小間隔も一致。
- Worker通信だけFakeWorker。製品コード変更なし。

**判定：** 既存route進行中の新規route追加は、今回の3部隊条件で既存routeを維持して再予約・完了できた。衝突して予約失敗するdraftの扱いは未検証。


## 24. No.316：衝突draftと既存route維持（2026-12-15）

結果：[No.316レポート](316-blocked-draft-preserves-existing-routes.md)／[比較ページ](../../no316-blocked-draft-preserves-existing-routes.html)／[Chromium結果JSON](data/no316-blocked-draft-preserves-existing-routes-chromium-2026-12-15.json)。

- 現行buildGlobalMoveInput/requestGlobalMoveScheduleの失敗callback、moveBlue、worker planを使用。Chromium 9/9 PASS。
- A/B移動中にCのdraftをAの終点へ重ね、workerはno-safe-orderを返す。conflict C-A、slot距離4.25px（clearance6px未満）。
- 既存scheduleはcandidate-blockedとなり、routeIds A/B・globalStartAt A=0/B=.5秒を維持。
- C.routeはcommitされずdraftが残り、commit/cancel操作とrunning状態は復帰。
- A/Bは元のworker軌道どおり完了。最大誤差3.70e-13px。製品コード変更なし。

**判定：** 衝突draftだけを拒否し、既存routeを維持する失敗処理は今回の条件で成立。


## 25. No.317：複数waypoint・off-center anchorのroute追加（2026-12-15）

結果：[No.317レポート](317-multi-waypoint-offcenter-anchor.md)／[比較ページ](../../no317-multi-waypoint-offcenter-anchor.html)／[Chromium結果JSON](data/no317-multi-waypoint-offcenter-anchor-chromium-2026-12-15.json)。

- 現行buildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsとworker planを使用。Chromium 9/9 PASS。
- A/B移動中にCへanchor=(0,30)、waypoint=(250,330)→(400,230)のrouteを追加。delayはA/B/Cすべて0秒。
- A/B既存route維持、C draft commit。全slot軌道のworker/main最大誤差1.40e-12px以下。
- 移動中anchorとroute.pivotの誤差5.68e-14px。終端anchorは最終waypointから1.19px（既存の4px到着判定内）。
- Worker通信だけFakeWorker。製品コード変更なし。

**判定：** 複数waypointとoff-center anchorを含むroute追加でも、worker/mainの軌道は一致。


## 26. No.318：既存route線の任意点編集（2026-12-15）

結果：[No.318レポート](318-edit-existing-route-line.md)／[比較ページ](../../no318-edit-existing-route-line.html)／[Chromium結果JSON](data/no318-edit-existing-route-line-chromium-2026-12-15.json)。

- 現行pointerdown/move/up相当のrouteEdit処理、simplifyRoutePoints、prepareRouteDraftForCommit、buildGlobalMoveInput/requestGlobalMoveSchedule/moveBlue/transformFormationSlotsとworker planを使用。Chromium 10/10 PASS。
- 既存routeを30tick進め、線上(260,130)を掴んで(260,170)へ移動。segment index0に新点を挿入。
- preview中は元route points・anchor・pivotを維持。commit成功後に新routeへ置換。
- 編集後のworker/main最大軌道誤差は1e-12px未満。anchor/pivot追従も一致。
- Worker通信だけFakeWorker。製品コード変更なし。

**判定：** 既存route線上の中間点挿入・移動・preview保持・commit・移動整合は成立。endpoint編集・pointercancelは未検証。


## 27. No.319：route endpoint編集とpointercancel（2026-12-15）

結果：[No.319レポート](319-endpoint-edit-pointercancel.md)／[比較ページ](../../no319-endpoint-edit-pointercancel.html)／[Chromium結果JSON](data/no319-endpoint-edit-pointercancel-chromium-2026-12-15.json)。

- 現行routeEdit相当処理、prepareRouteDraftForCommit、requestGlobalMoveSchedule、moveBlue、worker planを使用。Chromium 11/11 PASS。
- endpoint(400,130)を既存pointとしてhitし、(420,120)へ移動。inserted=false、index1。
- 1回目のpointercancelではrouteEditだけを破棄し、元route points・routeDraftを維持。
- 2回目のendpoint編集をcommitし、worker/main最大軌道誤差4.01e-13px。anchor/pivotも一致。
- Worker通信だけFakeWorker。製品コード変更なし。

**判定：** endpoint直接編集とpointercancelの元route保持は成立。再予約中の再入力・cancel競合は未検証。


## 28. No.321：Workerエラー・起動失敗時のroute安全性（2026-12-15）

結果：[No.321レポート](321-worker-failure-paths.md)／[Node回帰テスト](../../tests/no321-worker-failure-paths.test.js)／[結果JSON](data/no321-worker-failure-paths-node-2026-12-15.json)。

- requestGlobalMoveSchedule()のworker.onerror/catch分岐をbranch-level harnessで検証。Node.js 7/7 PASS。
- draftありの候補予約失敗では既存schedule・routeを維持し、draftを未確定で保持。
- draftなし／forceInvalidate=trueではscheduleをblockedにし、全route.globalStartAtをInfinityへ。
- stale taskIdのerror callbackは状態を変更しない。
- Worker constructor失敗も同じ維持／停止分岐を確認。
- 製品コード変更なし。DOM/canvas/実Workerを含む統合E2Eではない。Chromium起動は環境内で完了せず。

**判定：** Worker errorと起動失敗の分岐に想定外の状態遷移は見つからず。次はpending中のdraft再入力・commit/cancel競合と、予約中のrouteEdit入力抑止を確認。


## 29. No.322：routeEdit完了とpending Worker失敗の競合（2026-12-15）

結果：[No.322レポート](322-route-edit-pending-error.md)／[Node回帰テスト](../../tests/no322-route-edit-pending-error.test.js)／[結果JSON](data/no322-route-edit-pending-error-node-2026-12-15.json)。

- routeEdit中に速度変更でdraftなし予約がpendingになり、その後pointerupでrouteDraftが作られる競合を発見。
- Worker error／constructor failureがpending.draft=nullを見てcommit/cancelボタンを無効化し、最新routeDraftを操作不能にする。
- 両失敗分岐のボタン状態を最新routeDraftから導出するよう修正。Node harness 4/4 PASS。
- 製品修正commit `d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`。DOM/canvas/実Worker統合E2Eではない。

**判定：** pending開始後に生成されたrouteDraftの操作不能問題を修正。次はrouteEdit中の速度変更・pointercancel・pointerup順序と連続commit/cancelを検証する。


## 30. No.323：routeEditとpending予約の入力順序（2026-12-15）

結果：[No.323レポート](323-route-edit-pending-order.md)／[Node回帰テスト](../../tests/no323-route-edit-pending-order.test.js)／[結果JSON](data/no323-route-edit-pending-order-node-2026-12-15.json)。

- routeEdit中の速度変更による既存route予約と、pointerup／pointercancel／commit／cancelの順序を確認。Node harness 4/4 PASS。
- pending中の二重commitはguardで防止。先行予約完了後のcommit、pending中cancelによる既存route再予約、pointercancelによるdraft未生成を確認。
- 製品コード変更なし。DOM/canvas/実Worker統合E2Eではない。

**判定：** routeEdit/pendingの入力順序に追加の状態不整合なし。実HTML統合E2Eを再試行し、続いてM2の戦闘・陣形未検証項目へ戻る。


## 31. No.324：部隊敗走・軍全体敗北・時間切れ評価の境界（2026-12-15）

結果：[No.324レポート](324-victory-thresholds.md)／[Node回帰テスト](../../tests/no324-victory-thresholds.test.js)／[結果JSON](data/no324-victory-thresholds-node-2026-12-15.json)。

- 部隊敗走4/5区画、3/5区画の非即時敗走、2/3部隊敗走、残存35%以下＋2部隊崩壊12秒、タイマー解除、時間切れスコア±5境界を検証。Node 8/8 PASS。
- 部隊敗走と軍全体敗北は別条件で成立。
- 製品コード変更なし。固定条件の境界テストであり、勝敗バランス・実戦納得感の証明ではない。

**判定：** 勝敗条件の境界に矛盾なし。次は接触→損耗→突破→敗走の同一tick系列と、危機表示の状態一致へ進む。


## 32. No.325：支援切断を狙う敵AIの目標変更・復帰（2026-12-15）

結果：[No.325レポート](325-support-cut-target.md)／[Node回帰テスト](../../tests/no325-support-cut-target.test.js)／[結果JSON](data/no325-support-cut-target-node-2026-12-15.json)。

- supportUnitFor/supportUnitForAnySectionとsupportCutAI分岐の目標変更を検証。Node 4/4 PASS。
- Aの後方支援Bがいると敵XはBを狙い、Bが離脱または敗走するとAへ戻る。
- 製品コード変更なし。目標変更後の実移動・再ターゲット速度は未検証。

**判定：** 支援接続を狙う／切断後に前線へ戻る条件は成立。次は敵の連続軌道と支援効果・危機表示を同一tickで照合する。


## 33. No.326：支援切断AIの目標変更後の移動方向（2026-12-15）

結果：[No.326レポート](326-support-cut-movement.md)／[Node回帰テスト](../../tests/no326-support-cut-movement.test.js)／[結果JSON](data/no326-support-cut-movement-node-2026-12-15.json)。

- 支援選択・敵目標切替・移動stepの向きを確認。Node 4/4 PASS。
- 支援Bが存在するとXはBへ向かい、支援切断・敗走後はAへ戻る方向へ進む。
- 製品コード変更なし。実update(dt)全体、接触割り込み、AI判断周期は未検証。

**判定：** 支援目標の選択と移動方向は整合。次は実update(dt)の判断周期と支援効果・危機表示の同期を確認。


## 34. No.327：支援圧力0.55倍の実攻撃式への影響（2026-12-15）

結果：[No.327レポート](327-support-pressure-factor.md)／[Node回帰テスト](../../tests/no327-support-pressure-factor.test.js)／[結果JSON](data/no327-support-pressure-factor-node-2026-12-15.json)。

- buildAttackResolution()とsupportUnitFor()の式をNode harnessへ転記。Node 4/4 PASS。
- 支援あり／なしの圧力比は0.55（45%減）。支援部隊の敗走・105px圏外で補正解除。対象区画HP0では攻撃圧力なし。
- 製品コード変更なし。実戦tick・AI移動・全兵種交差は未検証。

**判定：** 0.55倍は実攻撃式に適用され、支援条件が切れると1.0へ戻る。倍率の強弱は機会費用・勝率比較と併せてM5/M6で評価。


## 35. No.328：複数攻撃者のcrowdFactorと支援倍率の合成（2026-12-15）

結果：[No.328レポート](328-crowd-factor-support-composition.md)／[Node回帰テスト](../../tests/no328-crowd-factor-support-composition.test.js)／[結果JSON](data/no328-crowd-factor-support-composition-node-2026-12-15.json)。

- buildAttackResolution()の集中攻撃式を同一条件で1〜4攻撃者比較。Node 4/4 PASS。
- 1人時比で2人1.379倍、3人1.579倍、4人1.702倍。crowdFactorにより線形増加せず逓減。
- 支援0.55倍は2人集中時にも乗算で適用。
- 製品コード変更なし。全兵種・側面・将軍の網羅ではない。

**判定：** 集中は有利だが人数比例ではなく逓減。次は支援切替の実tick同期と兵種／将軍マトリクスへ進む。


## 36. No.329：6兵種×将軍×敵難易度での支援圧力倍率（2026-12-15）

結果：[No.329レポート](329-support-pressure-matrix.md)／[Node回帰テスト](../../tests/no329-support-pressure-matrix.test.js)／[結果JSON](data/no329-support-pressure-matrix-node-2026-12-15.json)。

- 6兵種×プレイヤー将軍4×敵将軍4×敵難易度3＝288条件を比較。Node 288/288 PASS。
- 全条件で支援あり／なしの圧力比0.55。最大誤差1.11e-16。今回の固定正面接触では全条件で圧力>0。
- Friendly-fire blockerはnull stub。地形・実AI移動・全接触配置は未検証。
- 製品コード変更なし。

**判定：** 支援倍率は兵種・将軍・難易度に依存せず一貫。次は支援切替の同一tick同期と弓兵friendly fireとの複合条件へ進む。


## 37. No.330：弓兵friendly fireと支援圧力の複合条件（2026-12-15）

結果：[No.330レポート](330-friendly-fire-support-composition.md)／[Node回帰テスト](../../tests/no330-friendly-fire-support-composition.test.js)／[結果JSON](data/no330-friendly-fire-support-composition-node-2026-12-15.json)。

- 弓兵の射線blockerと対象の後方支援を同時に検証。Node 4/4 PASS。
- 射線クリア1.0、blockerあり0.35、blocker＋支援あり0.1925（0.35×0.55）。
- friendly-fire incident pressureは対象側支援の有無で変わらない。
- 製品コード変更なし。applyFriendlyFireDamage()のslot HP反映は未検証。

**判定：** fireFactorとsupportFactorは乗算合成。次は誤射損害のslot／区画HP同期とblocker移動・死亡時の再判定を確認。


## 38. No.331：friendly fire損害のslot反映・区画HP同期（2026-12-15）

結果：[No.331レポート](331-friendly-fire-slot-damage.md)／[Node回帰テスト](../../tests/no331-friendly-fire-slot-damage.test.js)／[結果JSON](data/no331-friendly-fire-slot-damage-node-2026-12-15.json)。

- applyFriendlyFireDamage/applySectionDamage/ensureSlotHealthの分岐を検証。Node 4/4 PASS。
- 射線を遮った味方Yの前衛slotが損傷。区画HP・sections表示用HPはslot合計と一致し、圧力・乱れも増加。
- blocker移動・敗走後はfriendlyFire判定解除。NaN damageは拒否。
- 製品コード変更なし。実update(dt)同一tick連続は未検証。

**判定：** 誤射損害のslot反映と区画HP同期は成立。次は実update(dt)で射撃→blocker損傷→死亡→射線開通の連続tickを確認。


## 39. No.332：friendly fireで射線blockerが死亡するまでの時間（2026-12-15）

結果：[No.332レポート](332-friendly-fire-blocker-time.md)／[Node回帰テスト](../../tests/no332-friendly-fire-blocker-time.test.js)／[結果JSON](data/no332-friendly-fire-blocker-time-node-2026-12-15.json)。

- 固定位置で1/60秒tickを繰り返し、弓兵X→盾歩兵Aの射線を塞ぐ味方Y row0へ誤射損害を適用。Node 1/1 PASS。
- Y row0死亡まで11,575tick＝192.9秒。row1/2は8px射線判定外でblockerなしとなり、Aへの圧力係数0.35→1.0。
- 製品コード変更なし。AI移動・複数射手・実update(dt)は未検証。

**判定：** friendly fireは長期chip damageとして射線を開く。単射手では約3分13秒を要するため、即時解除手段ではない。


## 40. No.333：複数弓兵によるfriendly fire blocker損耗速度（2026-12-15）

結果：[No.333レポート](333-multi-archer-blocker-time.md)／[Node回帰テスト](../../tests/no333-multi-archer-blocker-time.test.js)／[結果JSON](data/no333-multi-archer-blocker-time-node-2026-12-15.json)。

- 1〜3射手で同一blockerへ誤射損害を適用。Node 2/2 PASS。
- blocker row0死亡は1射手11,575tick（192.9秒）、2射手5,788tick（96.5秒）、3射手3,859tick（64.3秒）。ほぼ射手数に反比例。
- 同一tickの複数incidentは順次apply。死亡後の後続incidentが通常overflow配分へ進む可能性を次に検証。
- 製品コード変更なし。固定位置のbranch-level test。

**判定：** 複数射手はblocker排除を大きく加速。次は同一tickのstale blocker／overflowが射線外後列へ損害を与えるかを確認。


## 41. No.334：同一tickのfriendly fire重複incidentによる射線外損害（2026-12-15）

結果：[No.334レポート](334-friendly-fire-stale-incident.md)／[Node回帰テスト](../../tests/no334-friendly-fire-stale-incident.test.js)／[結果JSON](data/no334-friendly-fire-stale-incident-node-2026-12-15.json)。

- 2射手が同じblocker row0を指す同一tickで、row0死亡後のstale incidentがrow1へoverflow損害を与える問題を再現。
- applyFriendlyFireDamage()でblocker slotの生存・所属を再確認し、damageを残HPでcap。死亡済みslotへのstale incidentを無視。Node 2/2 PASS。
- 次tickでblocker消失・friendlyFire 0件・弓圧力0.35→1.0を確認。
- 製品修正commit `5479031676932ddae7ce1f5b13364d69049859cf`。実update(dt)/Worker E2Eではない。

**判定：** 射線外後列へ誤射損害がoverflowする不具合を修正。次はNo.331〜333回帰と通常攻撃damageへの非影響を確認。


## 42. No.335：friendly fire slot capと通常攻撃overflowの分離（2026-12-15）

結果：[No.335レポート](335-friendly-fire-cap-isolation.md)／[Node回帰テスト](../../tests/no335-friendly-fire-cap-isolation.test.js)／[結果JSON](data/no335-friendly-fire-cap-isolation-node-2026-12-15.json)。

- 通常applySectionDamage()とfriendly-fire専用applyFriendlyFireDamage()を比較。Node 3/3 PASS。
- 通常攻撃はpreferred前衛slot死亡後も後列へoverflow（既存挙動維持）。
- friendly fireはblocker slot残HPでcap。死亡済みblockerへのstale incidentは無視し、後列HP・圧力・乱れを変更しない。
- 製品コード追加変更なし。No.334修正の回帰確認。

**判定：** No.334修正はfriendly fireに限定され、通常攻撃の後列overflowは維持。M5の誤射損害ロジックを閉じる。


## 43. No.336：支援部隊の離脱・代替・敗走による圧力切替（2026-12-15）

結果：[No.336レポート](336-support-reallocation-pressure.md)／[Node回帰テスト](../../tests/no336-support-reallocation-pressure.test.js)／[結果JSON](data/no336-support-reallocation-pressure-node-2026-12-15.json)。

- buildAttackResolution()を再実行し、支援B離脱→C代替→C敗走の圧力を比較。Node 4/4 PASS。
- 圧力比は0.55→1.0→0.55→1.0。支援状態は各攻撃解決時に再評価される。
- 製品コード変更なし。実update(dt)・AI移動・表示同期は未検証。

**判定：** 支援切断・代替・敗走による圧力切替は次の攻撃解決で反映。次は実update(dt)同tick同期へ。


## 38. No.331：弓兵friendly fireのslot損害・区画HP同期とoverflow修正（2026-12-15）

結果：[No.331レポート](331-friendly-fire-overflow.md)／[Node回帰テスト](../../tests/no331-friendly-fire-overflow.test.js)／[結果JSON](data/no331-friendly-fire-overflow-node-2026-12-15.json)。

- 内部runFriendlyFireSlotTests()を実際のintegrated-simulator.htmlから抽出してNodeで実行。15/15 PASS。
- 既存の1ケースが失敗し、blocker slot HPでrequestedDamageを事前capしていたため余剰ダメージが次rankへ渡らない不具合を発見。
- capを除去しapplySectionDamage()へ全量を渡すよう修正。誤射損害の区画HP・pressure・disorder同期、死亡済み／古いslot参照の拒否も確認。
- テスト関数をwindow.runFriendlyFireSlotTestsとして公開。製品コード修正commit：`9a594b08d90a95eb1895bc55124d61214d0151b2`。テスト公開・3ケース追加commit：`7fdc6a47de6eae1ec4b0091edf984f1345714eb8`。

**判定：** 余剰誤射ダメージ消失を修正し15/15 PASS。Canvas/Worker/実ブラウザtickは未検証。


## 39. No.332：同一tick内のblocker死亡と複数弓兵の誤射損害（2026-12-15）

結果：[No.332レポート](332-same-tick-friendly-fire.md)／[Node回帰テスト](../../tests/no332-same-tick-friendly-fire.test.js)／[結果JSON](data/no332-same-tick-friendly-fire-node-2026-12-15.json)。

- No.331の15項目に、同一tickでblockerが倒れた後の次rankへの損害引継ぎ、同じblockerへの複数射撃累積を追加。Node 17/17 PASS。
- applyFriendlyFireDamage()の死亡slot即returnを撤去。ただしformationSlotsへのmembership guardは維持。build時のblockerが同一tick中に倒れた場合、applySectionDamage()が残存rankへdamageを渡す。
- 製品修正commit：`c734015a7fd4271036e7a2c92844b7fc27f678b2`。fixture commit：`351e456ce031c180e4982b72b3e0d71644924b75`。

**判定：** 同一tick内のblocker死亡・複数射撃で誤射損害が消失する問題を修正。実AI／Worker E2Eは未検証。


## 40. No.332追加検証：applyAttackResolutions()の実順序（2026-12-15）

No.332の17項目に、applyAttackResolutions()が通常攻撃を適用した後にfriendlyFireを適用する実際の順序を通す1項目を追加。通常攻撃で同一tick中にblocker slotが死亡しても、friendlyFire damageが次rankへ引き継がれることを確認。production source extraction harness 18/18 PASS。No.332レポート／Nodeテスト／結果JSONを18件へ更新。

**判定：** 通常攻撃→friendlyFireの現在の解決順序で、今回のblocker死亡ケースは損害消失なし。


## 41. No.333：複数部隊・複数区画のfriendly-fire blocker選択（2026-12-15）

結果：[No.333レポート](333-multi-blocker-sections.md)／[Node回帰テスト](../../tests/no333-multi-blocker-sections.test.js)／[結果JSON](data/no333-multi-blocker-sections-node-2026-12-15.json)。

- 射線上のnear/far複数部隊で最前部隊を選び、near撃破後の次回判定でfarへ切替。PASS。
- 同一対象の上側／下側区画から別々のblocker slotを選択。PASS。
- 既存18項目と合わせproduction source extraction harness 20/20 PASS。
- 製品コード変更なし。

**判定：** 複数部隊・複数区画のblocker選択は期待通り。実AI移動・Worker E2Eは未検証。


## 42. No.334：複数弓兵のfriendly-fire event順序反転（2026-12-15）

結果：[No.334レポート](334-friendly-fire-event-order.md)／[Node回帰テスト](../../tests/no334-friendly-fire-event-order.test.js)／[結果JSON](data/no334-friendly-fire-event-order-node-2026-12-15.json)。

- 同じblocker slotに対する圧力10／6の2 eventを、batch順序を反転して比較。Node 21/21 PASS。
- blocker slot HP0、次rank HP8.12、sectionPressure1.8、sectionDisorder1.296で一致（許容誤差1e-9）。
- 初回のJSON完全一致は浮動小数点丸め差で失敗したため、数値許容誤差で比較し直してPASS。
- 製品コード変更なし。

**判定：** 同じblocker slotへ集まる2 eventは今回の条件で順序依存なし。
