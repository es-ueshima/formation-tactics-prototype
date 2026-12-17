# No.397：blocked状態からの新規route確定による復帰

## 目的
Worker errorでblockedになり、残存routeの`globalStartAt`がInfinityになった状態から、ユーザーがrouteを編集・再確定したとき、新規scheduleとして正常復帰できることを確認する。

## 検証ケース
1. Bだけrouteを持つ状態でschedule Workerを起動し、Worker errorを発生させる。
2. blocked／worker-error、pendingなし、B routeの`globalStartAt=Infinity`を確認。
3. Bのroute draftを新規作成して確定し、新しいWorkerを起動。
4. 旧Worker世代から遅延successを送る。新しいpendingとblocked scheduleが変化しないことを確認。
5. 最新Worker successでB-only scheduleを確定する。

## 判定結果
- 新規draft確定時に前のWorker世代が無効化され、最新pendingに置き換わる。
- 旧Worker successはtask ID guardで無視され、最新pendingを消さずblocked scheduleも復活させない。
- 最新success後は`active=true`／`status='scheduled'`／`routeIds=['B']`の新scheduleになる。
- 新scheduleに旧`reason='worker-error'`、`completedAt`、`interruptedAt`は残らない。
- `startElapsed`が新規設定され、Bの`globalStartAt`はInfinityから有限値へ更新される。
- route draftはsuccess時に消費される。
- 製品コード変更なし。既存のdraft commit、task generation guard、success時のschedule再生成で成立。

## 回帰テスト
`tests/browser/no355-formation-workflow.spec.mjs`へ1ケース・22 assertionを追加。

## 静的検査
- integrated-simulator.html inline script構文：PASS（1 script）
- integrated-global-movement-worker.js構文：PASS
- Playwright harness構文：PASS
- source contract audit：14/14 PASS

## 未実施
実Chromium E2Eはこの検証では実行していない。上記は構文検査とソース契約監査であり、実ブラウザ実行結果ではない。

## 次工程
No.398では、blocked後の新規route確定がWorkerからno-safe-orderを返された場合とWorker起動例外の場合を確認し、draftの編集可能性・blocked状態・再試行可能性が破綻しないことを検証する。
