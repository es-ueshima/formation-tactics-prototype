# No.311：moveBlue実移動・高速旋回とformBuff（2026-12-15）

## 目的

No.310で確認したtransformFormationSlots単体から進み、現行mainのmoveBlue()・transformFormationSlots()・updateFormationBuff()を組み合わせて実行する。高速旋回と低速旋回で、pivot anchor、slot配置、formationLag、formBuffがどう変化するかを比較する。

## 使用関数・条件

現行integrated-simulator.htmlから次の関数を抽出して使用した。

- moveBlue()
- transformFormationSlots()
- updateSectionGeometry()
- updateFormationBuff()
- turnAngle()

一般shield部隊S（中心215,130、15slot）にformationTemplateを設定。anchor=(0,30)、pivot=(215,160)、移動先=(300,220)、finalAngleはrouteの終端方向から算出。1tick=1/60秒。将軍補正はmove=1/turn=1のstub、shieldのspeed=.88/turn=.85は現行値を使用。

- 高速：moveSpeed=200、turnSpeed=3
- 低速：moveSpeed=50、turnSpeed=.5

**Chromium 144.0.7559.96 + Playwright page.set_content：8/8 PASS、pageerror 0件。**

## 結果

| 条件 | tick | isTurning tick | 高速旋回警告 | 最大formationLag | formBuff |
|---|---:|---:|---:|---:|---|
| 高速 | 37 | 22 | 10 | 0.000000px | 全期間true |
| 低速 | 139 | 0 | 0 | 0.000000px | 全期間true |

両方ともroute完了。pivot anchor位置誤差は2.84e-14px以下。

## 重要な発見

高速旋回ではisTurningが22tick発生し、moveBlue()は「高速旋回中。陣形の区間が向き直るまで一時的に変形します」という警告を10回出した。しかし、transformFormationSlots()が毎tick全slotを剛体変換し、updateFormationBuff()はformationTemplateとの平均lagを計算するため、formationLagは0、formBuffは一度も解除されなかった。

つまり、現在の実装は高速旋回中でも陣形全体を完全な剛体として回転させる。警告文が示す「一時的な変形」や、旋回速度に応じた陣形効果解除は実際には発生していない。

## 判断

1. pivot anchorを起点とした移動は維持され、unit中心ではなく指定anchorをroute上で移動させる処理は正常。
2. 高速・低速ともslot間の剛体形状は維持され、formationLagは0。formBuffも維持。
3. これはNo.310の回転変換と同じ性質であり、速度を上げてもslotが遅れて追従する現象は現在の関数構成では起きない。
4. 以前の設計方針である「高速移動・急旋回では一時的に陣形効果を失う」を満たしていない可能性が高い。速度しきい値だけで全体解除するか、旋回時に一時的な追従lagを与えるかは、実装前に比較が必要。
5. 製品コード・製品値は変更していない。

## 制約

- 現行mainのmoveBlue/transformFormationSlots/updateFormationBuffを組み合わせた独立ハーネス。統合HTML全体やglobalMoveWorkerの予約処理は未実行。
- 将軍補正は固定値stub。実際のプレイヤー将軍・routeの複数部隊干渉・敵AI・戦闘tickは未実施。
- 一つのshield部隊・一つのpivot routeのみ。

## 次工程

1. globalMoveWorkerのsimulateRoute()結果とmainのmoveBlue()実行を同じrouteで比較し、予約時間・終端姿勢が一致するか確認。
2. 高速旋回時に意図的な追従lagを作る候補と、速度しきい値でformBuffを解除する候補を比較。
3. lagの発生中に身体遮蔽・盾面方向・前線接触がどの程度変わるか検証。
4. M1統合Chromium E2Eは別ゲートとして維持。人間による初見プレイテストは行わない。

**結論：** 現行moveBlueはpivot移動・剛体回転を正しく行うが、高速旋回による一時変形・formBuff解除は実装されていない。設計要件との不一致候補としてM2残課題に追加する。
