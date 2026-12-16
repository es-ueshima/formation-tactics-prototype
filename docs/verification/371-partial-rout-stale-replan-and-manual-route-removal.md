# No.371 — 部分敗走後の再予約競合と経路手動解除

## 判定

**製品コードを修正。** 移動経路がnullになったことだけで正常到着と判断していたため、手動解除でもscheduleがcompleteになる余地があった。正常到着をmoveBlue()が実際に終端旋回を終えた場合に限って記録するよう変更した。

## 製品変更

- moveBlue()が最終角度への整定を完了した瞬間に、unit.routeCompletedAtへelapsedを記録してからrouteをnullにする。
- 新しいWorker予約がrouteを採用するとき、古いrouteCompletedAtをnullへ戻す。
- updateGlobalMovementSchedule()は予約開始時刻以降のrouteCompletedAtが確認できた場合だけcompleteとする。
- routeが途中で手動解除された場合はstatus='interrupted'／reason='route-removed'とし、画面にも「移動予約中断」と表示。
- 部分敗走の再予約中に全対象が敗走した場合、古いWorkerを無効化し、全経路なしの中断状態を保持。route解除と敗走はreasonを分ける。

## 追加した回帰シナリオ

1. A敗走後、Bだけの再予約がpending中にBも敗走する。
2. 古いB向けWorker成功応答を遅れて返しても採用されず、pendingが残らず、予約は敗走中断となる。
3. 生存部隊のrouteを手動でnullにした場合、自然到着とは扱わずroute-removedで中断する。
4. 既存の自然完了ケースはrouteCompletedAtを明示し、完了判定が実際の到着イベントに依存することを検査する。

## 検証結果

- HTML inline script構文コンパイル：PASS
- Worker script構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- ソース監査：8項目PASS
- 実Chromium／実Worker E2E：未実施
- 人間による初見プレイテスト：対象外

## 次工程

No.372では、routeCompletedAtの保存・シナリオ読込・リセット・新規指示での初期化を監査する。過去の完了時刻が別の試合や新規経路に漏れないことを確認する。
