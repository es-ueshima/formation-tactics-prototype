# No.389：複数既存経路の部分終了と残存経路の再計画

## 目的
A/B/Cの複数経路が同じscheduleに属する状態で、一部だけが自然完了・手動解除・敗走した場合を確認する。残存経路だけを再計画し、終了済み・敗走済み部隊が新scheduleへ再混入しないことを検証する。

## 回帰テスト
- [x] A自然完了＋B手動解除：CだけをWorkerへ渡し、再予約後のrouteIdsもCのみ
- [x] A自然完了＋B敗走：CだけをWorkerへ渡し、再予約後のrouteIdsもCのみ
- [x] A自然完了＋B手動解除＋C敗走：新Workerを起動せず、scheduleをinterruptedとして閉じる
- [x] 完了マーカーを持つAのrouteCompletedAtを再計画時に消さない
- [x] 終了・敗走した部隊の経路が後続scheduleへ再混入しない

## 結果
現行のupdateGlobalMovementSchedule()とrequestGlobalMoveSchedule()の経路抽出は、routeが存在し、かつroutedでない部隊だけをWorker入力へ含める。混在した終了状態でも残存Cのみが再予約され、全経路終了時は空のWorkerを起動せず中断状態へ収束することを回帰シナリオで固定した。製品コード変更は不要。

## 検査
- [x] HTML inline script構文 PASS
- [x] Worker構文 PASS
- [x] Playwright harness構文 PASS
- [x] ソース契約監査11/11 PASS
- [ ] 実Chromium E2E（未実行）

## 次
No.390：部分再計画後の残存経路がさらに自然完了・手動解除・敗走する連続遷移と、scheduleの完了／中断理由・時刻の一貫性を確認する。
