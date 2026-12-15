# No.352：移動経路編集中の陣形プリセット呼び出し競合

## 発見
移動Ctrl折れ線の作成中、移動経路プレビュー(routeDraft)の未確定中、経路上の点をドラッグしている(routeEdit)最中、または移動予約(globalMovePending)中でも、陣形プリセット呼び出しボタンが操作できた。loadFormationPreset()は陣形プレビューを生成するだけで、移動側の編集中状態を確認していなかった。これにより、移動折れ線と陣形プレビューが同時に存在し、Enter／確定ボタンの操作対象が分かりにくくなる。

## 修正
loadFormationPreset()の先頭でrouteDraft・routePolylineDraft・routeEdit・drag・globalMovePendingを確認する。いずれかが存在する場合はプリセットを読み込まず、移動経路を確定／取消し、予約完了後に再操作するよう案内する。既存の移動指示や編集中データを勝手に破棄しない。

## 検証
- [x] routeDraft中のプリセット呼び出し拒否：production function extraction harness PASS
- [x] routePolylineDraft中のプリセット呼び出し拒否：production function extraction harness PASS
- [x] guard成立時にプリセット選択欄を読まず、プレビューを生成しない：PASS
- [x] mode switchで既存draftを掃除する既存処理を確認：PASS
- [x] production source audit 3/3 PASS
- [x] inline script全体のV8構文コンパイルPASS

## 限界
実ブラウザで移動折れ線を作成しながらプリセットボタンを押すE2E、Worker予約中の競合、プリセット保存後のリロード永続化は未確認。Node.jsテストファイルは追加したがNode実行はしていない。

## 製品変更
Commit: `52048fabd97800f88930939068277ef4bb7b2518`

## 次工程
No.353では、スタンプ・プリセット・手描き陣形ラインの生成経路が同じ陣形編集ロック（再編中／移動予約中／未確定移動経路）を守るかを調査する。編集を開始する前のガードと、配置確定直前のガードを分けて確認する。
