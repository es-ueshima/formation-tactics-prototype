# No.353：陣形編集モード／スタンプの共通ロック

## 発見
陣形プリセット呼び出しはNo.352で移動経路の編集中・予約中を拒否するようになったが、ライン追加／修正／サイズ変更モードへの切替はsetFormationMode()内でrouteDraftを暗黙に取消していた。routePolylineDraft・routeEdit・drag・globalMovePendingが残る場合も編集モードへ移れる可能性があった。また、スタンプ生成関数自体には移動経路状態・戦闘中再編のガードがなく、ボタン経由以外から呼ばれた場合の保護が不足していた。

## 修正
- setFormationMode()でmove以外のモードへ移る際、routeDraft／routePolylineDraft／routeEdit／drag／globalMovePendingのいずれかがあれば切替を拒否。既存移動操作を勝手に取消さない。
- 選択中部隊のreformState.activeがtrueなら陣形編集モードへの切替を拒否。
- createFormationStamp()にも移動経路状態と再編状態の独立ガードを追加。UI経由・関数直接呼び出しの両方で保護する。

## 検証
- [x] 移動経路プレビュー中の編集モード切替拒否：PASS
- [x] 戦闘中再編時の編集モード切替拒否：PASS
- [x] 移動経路編集中のスタンプ生成拒否：PASS
- [x] 戦闘中再編時のスタンプ生成拒否：PASS
- [x] production function extraction harness：4/4 PASS
- [x] production source audit：4/4 PASS
- [x] inline script全体のV8構文コンパイル：PASS

## 限界
実ブラウザで各ボタンを押し、拒否メッセージ・ボタン状態・プレビュー維持を確認するE2Eは未実施。Node.jsテストファイルは追加したがNode実行はしていない。

## 製品変更
Commit: `c638472150b230a8b6bf0fd238c919e4d378e059`

## 次工程
No.354では、陣形ラインの手描き／Ctrl折れ線／スタンプ／プリセットのすべてで、同一の選択部隊・再編状態・移動予約状態が守られるかを最終統合監査する。特に「UI操作が拒否されたのに、古いプレビューだけ残る」状態を確認する。
