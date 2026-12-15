# No.349：戦闘中再編と陣形編集ロックの一貫性

## 発見
Canvasの直接編集はformationPointerDown()で戦闘中再編を拒否していたが、スタンプボタンやプリセット呼び出しはpreviewFormationLines()を通じてプレビューを作れる状態だった。また、プレビュー作成後に再編が開始した場合、配置確定側にも再編ガードがなかった。

## 修正
- previewFormationLines()で選択部隊のreformState.activeを確認し、再編中はプレビューを作らない。
- confirmFormationPreview()でも確定直前に再編状態を再確認し、プレビュー作成後に再編が始まったケースも拒否。
- 既存のformationPointerDown()ガードは維持。

## 検証
- [x] 再編中のプレビュー生成拒否：production関数抽出ハーネスPASS
- [x] 再編中の配置確定拒否：production関数抽出ハーネスPASS
- [x] pointerdown既存ガードの維持：source audit PASS
- [x] production source audit 3/3 PASS
- [x] inline script全体のV8構文コンパイルPASS

## 限界
再編Workerの状態遷移と実ボタン操作を含むブラウザE2Eは未実施。再編停止直後に再度スタンプ／プリセットを使う実操作も未確認。

## 製品変更
Commit: `95b1595b8977b5dd14b2aa1d0e93ed12d95d820e`

## 次工程
No.350では、陣形操作の入力状態を一度整理し、未確定のrouteDraft・formationPreview・各polylineDraftが、モード切替／部隊切替／リセット／Worker pendingの各操作で残留しないかを状態遷移表に沿って確認する。
