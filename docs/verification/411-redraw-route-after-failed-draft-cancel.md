# No.411：失敗draft取消後の同一部隊route再描画（2026-12-17）

## 目的
No.410で失敗draftを取り消した後、同じC部隊に新しいrouteを描き直す場合に、旧blocked情報・完了marker・旧Worker世代を引き継がず、新しい移動予約として確定・自然完了できることを検証する。

## ケース
1. C-only routeを確定し、実移動・自然完了まで進める。
2. 次のC routeをdraftとして確定し、Worker errorでblockedにする。
3. draftを取消し、route／routeCompletedAtが空であることを確認。
4. 同じCに別のrouteを描き直し、commitする。
5. 新Worker pending中に旧Workerからsuccessを返し、新しい予約を上書きできないことを確認。
6. 新Worker success後にC-only scheduled scheduleとなり、移動・自然完了することを確認。

## 結果
- No.355 browser workflow harnessへ1ケース・**52 assertion**追加。
- 製品コード変更なし。既存のdraft取消・Worker世代guard・schedule更新で成立することを確認。
- HTML inline script／Worker／Playwright harnessの構文チェックを実施。
- 実Chromium E2Eは未実施。追加assertionはブラウザ上で未実行。

## 次の検証：No.412
新route確定後、自然完了前にユーザーがrouteを再編集した場合、進行中scheduleの旧経路情報が無効化され、最新routeのみで再予約・完了することを確認する。
