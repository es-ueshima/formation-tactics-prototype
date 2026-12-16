# No.390：部分再計画後の最終経路終了とschedule終端記録

## 目的
No.389でA/Bの終了後にCだけを再計画した状態から、最後の残存経路Cも自然完了・手動解除・敗走する連続遷移を検証する。新scheduleの完了／中断状態、理由、時刻が正しく記録され、後続のupdate呼び出しで書き換わらないことを確認する。

## 回帰テスト
- [x] A自然完了＋B手動解除後、Cだけを再計画
- [x] C自然完了で新scheduleをcompleteへ遷移
- [x] completedAtが終了判定時のelapsedと一致
- [x] complete後の再updateでcompletedAt・routeIdsが不変
- [x] C手動解除でinterrupted／route-removedを記録
- [x] interruptedAtが中断判定時のelapsedと一致
- [x] 手動解除後の再updateで理由・時刻が不変
- [x] C敗走でinterrupted／rout-no-valid-routesを記録
- [x] 敗走時に空のWorkerを起動しない
- [x] 敗走後の再updateで理由・時刻が不変
- [x] 部分再計画直後の新scheduleに旧終端時刻・理由が混入しない

## 結果
既存のupdateGlobalMovementSchedule()は、部分再計画で残ったCのrouteCompletedAtが新scheduleのstartElapsed以降であれば自然完了として扱い、全経路完了時にcompletedAtを記録する。手動解除はroute-removed、最後の対象部隊の敗走はrout-no-valid-routesとして中断される。いずれも終端後はactive=falseとなり、繰り返しのupdateで終端時刻・理由は変化しない。製品コード変更は不要。

## 検査
- [x] HTML inline script構文 PASS
- [x] 移動Worker構文 PASS
- [x] Playwright harness構文 PASS
- [x] ソース契約監査13/13 PASS
- [ ] 実Chromium E2E（未実行）

## 次
No.391：終端済みscheduleの後に新しいrouteを追加・再予約した場合、前回のcomplete／interruptedAt／reasonが新scheduleへ持ち越されず、新しいroute集合・開始時刻で独立したscheduleになることを確認する。
