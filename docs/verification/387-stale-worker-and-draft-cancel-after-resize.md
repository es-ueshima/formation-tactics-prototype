# No.387：連続リサイズ中の旧Worker応答・draft取消

## 目的
連続リサイズで置き換えられたWorkerの遅延success/errorが最新予約を壊さないこと、リサイズ後のdraft取消で既存経路だけが再予約されることを確認する。

## 回帰テスト
- [x] A既存経路＋B候補draftの予約中に連続リサイズ。旧世代Workerのsuccessとerrorを最新予約中に逆順で発火させても、最新予約・draftを維持
- [x] リサイズ後に候補draftを取消。旧Workerのerror/successが遅れて到着してもB経路を復活させず、A既存経路のみを再予約
- [x] 初期running状態を最新予約成功後に復元

## 判定
Workerのtask ID照合とcancel時の世代更新により、旧世代応答は無視される。draft取消時は既存経路のみで再予約される。製品コードの追加変更は不要。

## 検査
HTML inline script・Worker・Playwright harnessの構文検査とソース監査を実施。実Chromium E2Eは未実行。

## 次
No.388：既存経路の自然完了・手動解除・敗走が、候補draftの再予約中および取消直後に発生する場合のschedule完了／中断状態を確認する。
