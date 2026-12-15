# No.310：実transformFormationSlotsによる回転検証（2026-12-15）

## 目的

No.309の静的回転比較を進め、現行integrated-simulator.htmlのupdateSectionGeometry()とtransformFormationSlots()をそのまま抽出して実行する。回転後のslot位置・sectionAngles・剛体距離が期待どおりか、身体遮蔽と盾面方向候補がどう変化するかを確認する。

## 使用関数

製品mainから次の2関数をそのままテストページへ抽出した。

- updateSectionGeometry()
- transformFormationSlots()

makeFormation()はNo.305と同じslot生成式を使用。遮蔽計測は射線候補の診断用であり、製品攻撃関数を置き換えるものではない。

## 条件

- 盾部隊S：(215,130)、標準5区画×3列、15slot
- 回転角：0、45、90、135、180度
- oldPoseからunit.angleを変更し、transformFormationSlots()を実行
- 変換後slot位置を、同じ中心・角度で生成した静的参照形状と比較
- 105組のslot間距離、slot ID/HP/alive、sectionAnglesを検査
- 別条件として中心(215,130)→(240,150)、角度0→90度のtranslation+rotationも検査

**Chromium 144.0.7559.96 + Playwright page.set_content：7/7 PASS、pageerror 0件。**

## 結果

| 回転角 | 身体代表線 | 身体slot線 | 盾面代表線 | 盾面slot線 | 静的形状との差 | 距離誤差 |
|---:|---:|---:|---:|---:|---:|---:|
| 0° | 5/5 | 225/225 | 0/5 | 0/225 | 0 | 0 |
| 45° | 5/5 | 225/225 | 0/5 | 0/225 | 4.0e-14 | 3.6e-14 |
| 90° | 5/5 | 216/225 | 0/5 | 9/225 | 0 | 0 |
| 135° | 5/5 | 225/225 | 5/5 | 166/225 | 4.0e-14 | 3.0e-14 |
| 180° | 5/5 | 225/225 | 5/5 | 225/225 | 0 | 0 |

translation+rotationでも、変換後slot位置は中心(240,150)・90度の静的参照形状と1e-8以内で一致した。

## 判断

1. transformFormationSlots()は、slotをoldPose基準のローカル座標へ戻し、新unit.angle・unit.x/yへ剛体変換している。検証した全角度で静的参照形状とほぼ完全一致。
2. slot間距離は浮動小数点誤差程度しか変わらず、slot ID・HP・aliveも維持された。
3. updateSectionGeometry()は前列と後列の位置からsectionAnglesを再計算し、回転後角度へ追従した。
4. 身体遮蔽は代表線5/5、slot線216〜225/225を維持。盾面方向候補は0度0/225から180度225/225へ変化した。
5. ただし、これはtransformFormationSlots()単体の検証であり、globalMoveWorker・経路追従・旋回速度制限・formationLag・formBuff解除・実戦tickは含まない。製品コード・製品値は変更していない。

## 次工程

1. globalMoveWorkerの出力とtransformFormationSlots()の接続、route pivot・角速度制御を検証。
2. 旋回速度が大きい場合のformationLag/formBuff解除と、遮蔽の一時開口が一致するか確認。
3. 移動中にshield frontGuardと身体遮蔽の両方がどう変化するか検証。
4. M1統合Chromium E2Eは別ゲートとして維持。人間による初見プレイテストは行わない。

**結論：** 現行transformFormationSlots()の剛体変換は、回転・平行移動とも幾何的に安定している。次はworkerを含む移動経路全体の検証へ進む。
