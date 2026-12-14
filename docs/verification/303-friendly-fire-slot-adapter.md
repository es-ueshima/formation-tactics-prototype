# No.303：即時圧力方式の味方誤射slot接続候補（2026-12-15）

## 目的

現行のfindFriendlyFireBlockerは味方部隊中心を見て遮蔽を判定する。一方、applyFriendlyFireDamageはすでにblocker.slot?.idをapplySectionDamageへ渡せる形になっているが、現行blockerはslotを返さない。

No.302で暫定第一候補とした「即時圧力は維持し、味方誤射だけ具体slotへ接続する」案を、既存slot損害配分と組み合わせて検査する。

## 候補仕様

- 射線始点：現行方式を維持し、攻撃部隊中心。
- 射線終点：現行方式を維持し、対象区画中心。
- 遮蔽候補：同陣営の他部隊に属する生存slot。
- 遮蔽判定：射線分上のslot中心との距離8px未満。
- 遮蔽slot選択：線分上の射手から最も近いslot。完全同距離はslotId順で決定。
- 敵側圧力：現行どおり遮蔽時0.35倍を維持。
- 味方誤射：現行どおり圧力の0.18倍を維持し、blocker.slot.sectionとblocker.slot.idで指定slotへ損害。
- 指定slotが死亡した後の余剰損害は、既存applySectionDamageの次rank配分に任せる。
- 盾面防御はこの候補には追加しない。現行の味方誤射係数を変えずに、遮蔽対象の特定だけを変える。

## 検査結果

独立ページ：[No.303テストページ](../../no303-friendly-fire-slot-adapter.html)

**Chromium 144 + Playwright page.set_content：10/10 PASS、pageerror 0件。**

検査した内容：
1. 部隊中心が射線外でも実slotが射線上なら特定。
2. 部隊中心が射線上でもslotが外なら遮蔽しない。
3. 最初に射線を横切るslotを返す。
4. 死亡slotを除外。
5. 同距離slotの選択順を固定。
6. 0.18倍損害を具体slotへ適用し、余剰損害を次rankへ。
7. slot所属区画と区画HPの同期。
8. 別区画slotへの誤配分防止。
9. 現行中心近似のfalse positive再現。
10. 現行中心近似のfalse negative再現。

結果JSON：[No.303 Chromium結果](data/no303-friendly-fire-slot-adapter-chromium-2026-12-15.json)

## 判断

候補ロジックは成立した。特に現行方式では、部隊中心が射線付近にいるだけで遮蔽扱いするfalse positiveと、部隊中心は外れていても実slotが射線を横切るfalse negativeの両方が起きる。slot単位の判定でこの2つを分けられる。

この候補は、個別矢オブジェクト・飛翔時間・矢ごとのDPSを製品へ導入しない。即時圧力方式のまま、味方誤射の損害先だけを具体化するため、ゲームの主役を兵士個人ではなく陣形・配置に置く設計とも整合しやすい。

ただし、テストページは独立fixtureであり、製品コードの合格ではない。**次工程で統合HTMLへ最小変更として接続し、実際のbuildAttackResolution→applyAttackResolutionsの回帰とslot HP同期を確認する。** 製品コードへ接続した後も、0.35／0.18の係数は今回の作業では変更しない。

## 制約

- 射手slotからの個別射線ではなく、現行の攻撃部隊中心→対象区画中心という抽象射線を維持する。
- 8pxはNo.267の兵士半径6px＋矢半径2pxの仮定を再利用した値で、製品値として確定していない。
- 複数射手の圧力を単一区画へ集約する現行仕様は維持。矢1本ごとの命中・飛翔は表現しない。
- 統合HTML、実ブラウザの製品Canvas・Worker・フルマッチは未実施。
