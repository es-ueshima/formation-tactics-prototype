# No.408：自然完了後に確定した新routeの独立性

日付：2026-12-17

## 目的

C-only scheduleが自然完了した後、同じCに新しいrouteを確定した場合、前scheduleのcompletedAt／routeCompletedAt／routeIdsなどの終端情報を引き継がず、新しい時間基準で移動・自然完了できることを確認する。

## 追加した回帰ケース

### No.408A：自然完了後の新route確定

- Cだけに初回routeを設定し、C-only scheduleを作成
- Worker success後に時間を進め、Cが実際に移動して初回scheduleを自然完了
- 初回scheduleがcomplete／active=false／completedAt有限値、Cのrouteがnull、routeCompletedAtが有限値であることを確認
- Cに別のroute draftを作成して確定
- commit時点で旧routeCompletedAtがnullへクリアされ、新しいWorker予約がpendingになることを確認
- 新Worker success後、新scheduleがC-only／active／scheduledで、startElapsedが新しい予約時点のelapsedと一致することを確認
- 新scheduleにcompletedAt／interruptedAt／reasonが引き継がれないことを確認
- 旧Workerから遅延応答を返しても新scheduleが上書きされないことを確認
- 再び時間を進め、Cが2本目のrouteでも物理移動し、routeCompletedAtとcompletedAtが初回より新しい値で自然完了することを確認

## 変更・検査結果

- No.355 browser workflow harnessへ1ケース・34 assertionを追加
- 製品コード変更なし。commitRouteDraftの到着marker初期化、schedule新規作成、旧Worker世代の応答ガード、2回目の自然完了を回帰対象化
- HTML inline script構文：PASS
- Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施（34 assertionの実行PASSを意味しない）

## 次の検証

No.409では、自然完了後の新route予約がWorker失敗またはno-safe-orderとなった場合に、前scheduleの完了情報を復活させず、draft保持・再試行・最終的な新schedule成功まで状態が一貫するかを確認する。
