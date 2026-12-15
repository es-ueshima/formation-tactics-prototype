# No.369 — 移動予約の一時停止・正常完了・敗走中断の区別

## 判定

**製品コードを修正。** 通常の一時停止は予約を維持し、戦闘中再編の開始は既存の移動予約を解除する。一方、移動予約中の全部隊が敗走して再予約対象がなくなった場合、従来は「経路なし」としてscheduleを単にnullへ消しており、正常完了と異なる中断状態を記録・表示できていなかった。

## 修正内容

`requestGlobalMoveSchedule(null, true)` の経路なし分岐で、直前のscheduleがactiveであり、予約対象のいずれかが消失または敗走している場合は、次の状態を保存する。

- `active: false`
- `status: 'interrupted'`
- `interruptedAt: elapsed`
- `reason: 'rout-no-valid-routes'`

画面ステータスも「移動予約中断」とし、敗走によって移動対象がなくなったことを通知する。通常の手動経路解除など、敗走によらない経路なし要求は従来どおりscheduleを解除する。正常完了はNo.367の `status: 'complete'`／`completedAt` を維持する。

## 追加した回帰シナリオ

1. Aの移動予約をWorker成功で確定。
2. 手動一時停止後もscheduleがactive／scheduledのまま残ることを確認。
3. Aを敗走状態にしてrouteをnull化し、更新処理を実行。
4. scheduleがinterrupted／inactiveとなり、interruptedAtと理由が記録されることを確認。
5. completedAtが設定されず、画面に「移動予約中断」と表示されることを確認。

また、ソース監査で再編開始時の既存予約解除、通常の経路なし要求のschedule解除を維持していることを確認。

## 検証結果

- 製品HTML inline script全体のV8構文コンパイル：PASS
- Worker script構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- 状態・表示・通常解除のsource audit：6/6 PASS
- 実Chromium／実Worker E2E：未実施
- 人間による初見プレイテスト：対象外

## 次工程

No.370では、移動予約中に一部隊だけが敗走し、他部隊の経路が残るケースで、残存部隊の再予約・順序・delay・完了判定が一貫するかを検証する。
