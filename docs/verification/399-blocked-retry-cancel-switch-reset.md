# No.399：blockedからの再試行中における取消・部隊切替・reset

## 目的
No.397〜398で確認したblocked状態からのroute再試行について、Worker pending中にユーザーがdraftを取消した場合、別部隊へ切り替えた場合、戦闘をresetした場合の整合性を確認する。

## 対象
- `integrated-simulator.html` の `cancelRouteDraft`／部隊選択イベント／`reset`
- `tests/browser/no355-formation-workflow.spec.mjs`

## ケースA：draft取消
1. Bの既存routeを予約し、Worker errorでblocked状態にする。
2. Bの新draftを確定して候補Workerをpendingにする。
3. draftを取消し、候補Workerがterminateされ、task generationが無効化されることを確認。
4. 既存のB live routeは維持されるため、draft取消後にB-onlyの再予約Workerが起動することを確認。
5. 旧候補Workerの遅延successは新pending／blocked scheduleを変更せず、再予約Worker successだけがB-only scheduleを確定することを確認。

## ケースB：部隊切替
1. 同じくblocked状態からBの新draftを確定。
2. Cへ部隊選択を切り替える。
3. 選択イベントがowner-bound draftを取消し、候補Workerを無効化することを確認。
4. Bの既存routeは残るため、B-only再予約が行われる。選択中の部隊はCのまま。
5. 旧候補Workerの遅延successが再予約pendingへ干渉しないことを確認。

## ケースC：reset
1. blocked状態からBの新draftを確定し、候補Workerをpendingにする。
2. resetを実行。
3. Worker terminate、pending／draft／scheduleの全消去、選択部隊Aへの復帰、部隊オブジェクトの再生成を確認。
4. 旧Workerの遅延successがreset後のBにrouteを設定しないことを確認。

## 結果
- 追加ケース：3
- 追加assertion：39
- draft取消・部隊切替では、候補Workerの世代を無効化し、draftだけを破棄。既存B routeは維持され、必要なB-only再予約へ移行する。
- resetでは、Worker／pending／draft／scheduleを全て破棄し、新しい部隊オブジェクトへ旧Worker応答が作用しない。
- 製品コード変更なし。既存の取消処理、部隊選択時の取消、reset時のtask generation更新で要件を満たす。

## 構文・ソース監査
- HTML inline script：1件、構文PASS
- Worker JavaScript：構文PASS
- Playwright harness：構文PASS
- cancel／unit switch／resetのgeneration invalidation contract：PASS

## 未実施
実Chromium E2Eは未実施。ここでのPASSは構文検査と追加した回帰テストのソース契約確認であり、実ブラウザ実行結果ではない。

## 次工程
No.400では、取消・部隊切替後に再予約された既存routeがさらに失敗した場合、draft取消前のcandidate状態やblocked metadataを復活させず、最新のroute集合に対して安定してblockedへ収束するかを確認する。
