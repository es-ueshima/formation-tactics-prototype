# No.398：blocked後のroute確定失敗とdraft再試行

## 目的
No.397で確認したblocked状態からの復帰について、再確定した候補route自体が安全な順序を持たない場合と、Workerの起動時に例外が発生する場合を確認する。失敗しても未確定draftを失わず、編集・再試行できることを検証する。

## 対象
- `integrated-simulator.html` の `requestGlobalMoveSchedule` success／failure／onerror／constructor catch
- `tests/browser/no355-formation-workflow.spec.mjs`

## ケースA：no-safe-order後の編集・再試行
1. Bのroute draftを確定し、Workerから `ok:false, reason:'no-safe-order'` を返す。
2. pendingが解除され、scheduleが `blocked / no-safe-order`、`active:false`、空のrouteIdsになることを確認。
3. 候補routeがunitのlive routeへ誤って反映されず、Bのdraftが編集可能な状態で残ることを確認。
4. Bのdraftを別経路に編集して再確定し、Worker successでB-onlyの新scheduleへ復帰することを確認。

## ケースB：Worker constructor例外後の編集・再試行
1. 先にB-only scheduleのWorkerを失敗させ、`blocked / worker-error` を作る。
2. Bの新規draftを確定する際、Worker constructorが例外をthrowするようにする。
3. pendingが残らず、既存のblocked scheduleが壊れず、Bのdraftが保持されることを確認。
4. Workerを正常なfakeへ戻し、draftを編集して再確定。successでB-onlyの新scheduleへ復帰することを確認。

## 結果
- 追加ケース：2
- 追加assertion：31
- `no-safe-order` はblocked状態へ収束し、candidate draftはlive routeへ適用されず、draft UIを再度確定可能にする。
- Worker constructor例外は既存のblocked metadataを上書きせず、draftを保持する。pendingも残さない。
- 両ケースとも編集後の再試行が成功し、B-only scheduleへ復帰。新しいrouteの `globalStartAt` は有限値となり、成功時にdraftは消費される。
- 製品コード変更なし。既存の失敗処理・draft保持・再試行経路で要件を満たす。

## 構文・ソース監査
- HTML inline script：1件、構文PASS
- Worker JavaScript：構文PASS
- Playwright harness：構文PASS
- failure branch／draft保持／constructor catchのsource contract：PASS

## 未実施
実Chromium E2Eはこの検証では実行していない。Playwright harnessの実ブラウザ実行結果ではなく、構文検査とテストケース追加・ソース契約確認の結果である。

## 次工程
No.399では、blockedからの再試行中にdraftを取消・部隊切替・resetした場合のpending／Worker世代／既存scheduleの整合性を確認する。
