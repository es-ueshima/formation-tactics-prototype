# No.412：移動中routeの再編集と最新経路への切替

日付：2026-12-17

## 目的
routeを確定して実際に移動を始めた後、自然完了前に同じ部隊のrouteを描き直して確定した場合、旧schedule／旧Worker応答に引きずられず、最新routeだけが予約・実行・自然完了することを確認する。

## 追加した検証
No.355 browser workflow harnessに1ケース・42 assertionを追加。

1. Cに初回routeを設定し、Worker予約後にsimulationを再開して20 tick実移動させる。
2. 移動途中のCの現在位置を新routeのpivotとして、別方向のroute draftを作成・確定する。
3. 再予約pending中は旧live routeが残り、simulationが一時停止し、draftが保持されることを確認する。
4. 旧Workerをterminate後に遅延successさせても、最新pending／draft／scheduleが変化しないことを確認する。
5. 最新Worker successでdraftを消費し、C-only scheduleと新しいroute geometryを確定。running状態を復元する。
6. 再開後にCが最新routeの終点へ移動し、routeが消失、routeCompletedAtとschedule.completedAtが記録されて自然完了することを確認する。

## 結果
- No.355 harnessに1ケース・42 assertionを追加。
- 製品コード変更なし。既存のWorker task generation guardとdraft commit処理で期待状態へ遷移する構成。
- HTML inline script／Worker／Playwright harnessの構文チェック：PASS。
- 実Chromium E2E：未実施。42 assertionのブラウザ実行結果は未確認。

## 次の検証：No.413
移動中routeの再編集予約が失敗（Worker error／no-safe-order）した場合、旧routeを誤って再開・完了させず、編集draftの保持・取消・再試行が正しく行われることを確認する。
