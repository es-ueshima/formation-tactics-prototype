# No.410：失敗draft取消・再予約中reset後の状態整合性（2026-12-17）

## 目的
No.409で自然完了後の新route予約が失敗した際に保持されるdraftについて、取消またはresetした後のschedule・pending Worker・到着markerの整合性を確認する。

## 追加ケース
- **410A：blocked後のdraft取消**
  - C-only routeを自然完了させ、新route draftのWorkerを失敗させる。
  - draft取消後にpending／draftが消え、blocked／worker-error scheduleは旧完了metadataなしで維持されることを確認。
  - 失敗Workerから遅延successを返してもblocked状態・routeなし・routeCompletedAt=nullが変更されないことを確認。
- **410B：再試行pending中のreset**
  - C-only routeを自然完了させ、新routeのretry Workerをpendingにする。
  - resetでWorker／pending／draft／schedule／route／routeCompletedAtを初期化する。
  - terminate済みWorkerから遅延successを返してもreset後の初期状態を維持することを確認。

## 結果
- No.355 browser workflow harnessへ2ケース・**44 assertion**追加。
- 製品コード変更なし。既存のcancel generation guardとreset cleanupで成立することを確認。
- HTML inline script／Worker／Playwright harnessの構文チェックを実施。
- 実Chromium E2Eは未実施。追加assertionはブラウザ上で未実行。

## 対象
- `integrated-simulator.html`
- `tests/browser/no355-formation-workflow.spec.mjs`

## 次の検証：No.411
取消後に同じ部隊へ新しいrouteを描き直した場合、取消前のblocked metadata・到着marker・旧Worker世代を引き継がず、新規scheduleとして確定・自然完了できることを確認する。
