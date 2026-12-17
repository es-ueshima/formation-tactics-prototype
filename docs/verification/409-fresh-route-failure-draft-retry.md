# No.409：自然完了後の新route失敗・draft保持・再試行

日付：2026-12-17

## 目的

自然完了済みscheduleの後に確定した新route予約がWorker onerrorまたはno-safe-orderで失敗しても、前scheduleの完了情報を復活させず、新route draftを保持して再試行できることを確認する。再試行成功後は新しいscheduleとして実移動・自然完了まで進むことを確認する。

## 追加した回帰ケース

### No.409A：Worker onerror後のdraft再試行

- C-only scheduleを実際に移動させ、complete／completedAt有限値／routeCompletedAt有限値まで自然完了
- Cに2本目のroute draftを作成・確定し、Worker onerrorを発生
- pendingが解除され、scheduleがblocked／worker-error／active=false／routeIds=[]へ遷移することを確認
- 前scheduleのcompletedAt／interruptedAtを引き継がず、Cのrouteは未確定のまま、draftとrouteCompletedAt=nullを保持
- 予約前のrunning状態が復元されることを確認
- 同じdraftを再確定し、Worker successでC-only／scheduledの新scheduleへ復帰
- 新しいstartElapsed、終端metadataの初期化、draft消費、旧Worker遅延successの無効化を確認
- Cが2本目のrouteを実際に移動し、再び自然完了することを確認

### No.409B：no-safe-order後のdraft再試行

- 同じ自然完了済みC-only scheduleを初期状態として作成
- 新route予約をno-safe-orderで失敗させ、blocked／no-safe-order／routeIds=[]へ遷移することを確認
- 前scheduleのcompletedAt／interruptedAtを引き継がず、draftとrouteCompletedAt=nullを保持
- 同じdraftの再確定でC-only／scheduledの新scheduleへ復帰
- 旧Worker遅延successを無効化し、Cの2本目のrouteの実移動・自然完了まで確認

## 製品コード修正

Worker onerrorのdraftあり経路では、旧scheduleをblockedへ置き換えず、自然完了済みのscheduleが残る問題を修正した。

- Worker onerror時はdraftの有無にかかわらず、旧scheduleをblocked／worker-error／routeIds=[]へ置き換える
- 残存live routeがある場合はglobalStartAtをInfinityへ戻し、未予約状態を明示
- routeDraft自体は保持し、UIの確定・取消操作を再び有効化
- retry success時には通常の新schedule生成経路へ戻る

## 変更・検査結果

- No.355 browser workflow harnessへ2ケース・76 assertionを追加
- 製品コード：Worker onerror時のschedule終端状態更新を修正
- HTML inline script構文：PASS
- Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施（76 assertionの実行PASSを意味しない）

## 次の検証

No.410では、自然完了後の新route失敗で保持されたdraftを取消またはresetした場合に、blocked schedule・pending Worker・旧完了markerが整合し、旧Worker応答で状態が復活しないことを確認する。
