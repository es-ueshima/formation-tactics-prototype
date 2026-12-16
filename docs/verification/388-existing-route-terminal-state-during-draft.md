# No.388：自然完了・手動解除・敗走と候補draft予約

## 目的
既存の移動予約中に候補draftを予約した後、既存経路が自然完了・手動解除・敗走した場合を確認する。候補draft取消後に旧scheduleが誤って消去されたり、complete/interruptedを取り違えたりしないことを検証する。

## 回帰テスト
- [x] 候補draft予約中にAが自然完了：旧Workerを無効化し、B draftのみを再計画・確定
- [x] A自然完了後にB draft取消：旧scheduleをcompleteとして閉じ、遅延した候補Worker成功で復活させない
- [x] A手動解除後にB draft取消：scheduleをinterrupted / route-removedとして記録
- [x] A敗走後にB draft取消：scheduleをinterrupted / rout-no-valid-routesとして記録
- [x] 取消後も初期runningを復元

## 発見・修正
- 候補draft取消時、既存scheduleがactiveでも単純な再予約要求を行い、経路がなくなるとscheduleをnullにしてしまう問題を修正。
- 取消後は既存scheduleの状態更新を優先し、自然完了ならcomplete、手動解除・敗走ならinterruptedを確定する。
- scheduleの一部が自然完了した場合は、残存経路だけを再計画する。
- 製品コードを更新。

## 検査
HTML inline script・Worker・Playwright harness構文検査はすべてPASS。自然完了マーカー・部分完了時の残存経路再計画・手動解除／敗走の中断判定・取消後の旧Worker無効化などソース監査11/11 PASS。実Chromium E2Eは未実行。

## 次
No.389：複数既存経路のうち一部だけが自然完了・手動解除・敗走した場合の残存schedule再計画と、完了済み部隊の再混入防止を検証する。
