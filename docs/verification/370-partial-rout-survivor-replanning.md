# No.370 — 複数部隊移動中の部分敗走と残存部隊の再予約

## 判定

**現行製品コードの追加修正は不要。** 予約対象の一部隊が敗走してrouteを失うと、予約時のroutedFlagsとの差分を検知して再予約へ進む。buildGlobalMoveInput()は敗走済み部隊のrouteをnullとしてWorkerへ渡し、残存部隊のrouteだけを再計画する。Worker成功時はrouteIds／order／delays／durations／endを新しい応答で構築し直す。

## 追加した回帰シナリオ

1. A・Bの2部隊に経路を設定し、同じ移動予約をWorker成功で確定。
2. Bの移動が残っている状態でAだけを敗走させ、Aのrouteをnull化。
3. updateGlobalMovementSchedule()から再予約が起動し、Worker入力で有効なrouteを持つのがBだけであることを確認。
4. 新Worker応答後、scheduleがscheduled／routeIds=[B]となり、返却されたorder・delay・duration・endへ置換されることを確認。
5. 部隊Aの敗走だけではscheduleをinterrupted／completeにせず、Bの自然到着時にcompleteへ遷移することを確認。

## 検証結果

- 製品HTML inline script全体のV8構文コンパイル：PASS
- Worker script構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- ソース監査：部分敗走検知、敗走部隊のWorker入力除外、残存部隊route保持、新schedule置換、残存部隊自然完了の結線を確認
- 実Chromium／実Worker E2E：未実施
- 人間による初見プレイテスト：対象外

## 残る注意

今回のケースはfake Worker応答を用いたPlaywrightシナリオとして追加した段階であり、実ブラウザでの実行結果ではない。また、Workerが返すorder配列の意味とdelayの妥当性は、実Worker統合E2Eで別途確認する。

## 次工程

No.371では、部分敗走の再予約中に残存部隊も敗走する、または残存部隊の経路が手動解除されるケースを検査する。古いWorker応答が割り込んでも、最終状態が中断・解除として一貫し、正常完了と誤表示しないことを確認する。
