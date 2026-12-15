# No.348：移動指示予約中の陣形確定ガード

## 発見
CanvasのpointerdownはglobalMovePending中に拒否される一方、すでに表示済みの陣形プレビューに対する「配置を確定」ボタンは有効なままだった。移動Workerが現在の兵士slot座標から経路を予約している最中に陣形を確定すると、Workerが計算した予約と確定後のslot配置が異なる状態になる可能性がある。

## 修正
confirmFormationPreview()でglobalMovePendingを確認し、移動指示の予約中は配置確定を拒否する。予約完了後に再操作するよう状態メッセージを表示する。既存の折れ線ドラフト中ガードを先に評価する。

## 検証
- [x] globalMovePending中の配置確定を拒否：production関数抽出ハーネスPASS
- [x] プレビューがない場合は従来どおり何もしない：PASS
- [x] Canvas pointerdownのpendingガードを確認
- [x] 部隊選択変更時にcancelFormationPreview()を呼び、ドラフト／プレビューを破棄する既存動作を確認
- [x] inline script全体のV8構文コンパイルPASS
- [x] production source audit 3/3 PASS

## 限界
Workerの実通信中にボタンを操作するChromium E2Eは未実施。予約完了後の移動軌道と新しい陣形slotの統合挙動も未確認。

## 製品変更
Commit: `4c4a948e567ebbfc5b8c842e54be09c8ad24287c`

## 次工程
No.349では、陣形編集と移動中／再編中の操作可否をまとめて監査し、UI上で押せるのに内部処理が拒否するだけの不整合や、状態遷移後に残る古いプレビューを洗い出す。
