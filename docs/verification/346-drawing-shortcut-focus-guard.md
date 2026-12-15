# No.346：描画ショートカットと入力フォーカスの競合

## 対象
陣形編集のCtrl折れ線／Shift直線と、画面上の入力欄・ボタン・選択欄にフォーカスがある状態でのキーボード操作。

## 発見
Enter／Escapeの折れ線ショートカットがdocument全体で処理されていた。陣形プリセット名入力欄などにフォーカスしたままEnter／Escapeを押しても、編集中の折れ線を確定／取消してしまう。ボタンにフォーカスしたキーボード操作も同様に巻き込む可能性がある。

## 修正
keydown handlerの先頭で、イベント対象がinput／textarea／select／button／contenteditable内ならショートカット処理を行わずreturnする。Canvas上の操作中など、フォーム系コントロール以外からのEnter／Escapeは従来どおり折れ線確定／取消に使える。

## 回帰確認
- [x] 入力欄・選択欄・ボタン・contenteditableでショートカットを抑止するガードを追加
- [x] Ctrl折れ線の開始／節点追加分岐を維持
- [x] Shift直線のラッチ動作を維持
- [x] Enter／ダブルクリック確定を維持
- [x] Escape／pointercancel取消を維持
- [x] スタンプ選択時のモード遷移で未確定ドラフトを破棄する既存挙動を確認

production source auditは9/9 PASS。製品inline script全体の構文コンパイルも確認済み。

## 検証の限界
これは製品ソースを対象とした静的監査とショートカット条件の局所確認であり、実ブラウザでのキーボードフォーカス移動、Canvas pointer event、描画・確定・戦闘反映までのE2Eではない。実ブラウザE2Eは未完了。

## 製品変更
Commit: `b5c8f625129ceb96925daf38d780c055419868da`

## 次工程
No.347では、陣形の描画→スタンプ／折れ線編集→サイズ調整→配置確定→プリセット保存／呼び出しを同じ部隊で連続実行した場合の状態遷移と、routeDraft／globalMovePendingとの相互排他を検証する。
