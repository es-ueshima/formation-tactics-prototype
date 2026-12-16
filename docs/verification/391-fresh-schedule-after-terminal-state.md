# No.391：終端済みschedule後の新規移動予約分離

## 目的
complete／interruptedで終端した移動scheduleの後に新しいrouteを追加し、再予約した場合、前回の終端状態・時刻・理由が新scheduleへ混入しないことを確認する。

## 回帰テスト
- [x] 旧scheduleがcompleteになった後、新しいB routeだけで再予約
- [x] 新scheduleはactive／scheduledとなりrouteIdsはBのみ
- [x] completedAt／interruptedAt／reason／lastErrorを引き継がない
- [x] 新routeのrouteCompletedAtをnullへ戻す
- [x] 新scheduleのstartElapsedを新規予約時点で設定
- [x] 旧scheduleがinterrupted／route-removedになった後、新しいC routeだけで再予約
- [x] 新scheduleはactive／scheduledとなりrouteIdsはCのみ
- [x] 前回のinterruptedAt／reason／completedAt／lastErrorを引き継がない
- [x] 新routeのrouteCompletedAtをnullへ戻す
- [x] 新scheduleの開始時刻が旧中断時刻以降

## 結果
requestGlobalMoveSchedule()のWorker成功時にglobalMoveScheduleを新しいオブジェクトで構築し、現在有効なrouteIds、最新のWorker計画、予約時点のelapsed、routedFlagsだけを格納する。新routeのrouteCompletedAtもnullへ初期化される。complete後・interrupted後のどちらも旧終端メタデータを継承しない。製品コード変更は不要。

## 検査
- [x] HTML inline script構文 PASS
- [x] 移動Worker構文 PASS
- [x] Playwright harness構文 PASS
- [x] ソース契約監査15/15 PASS
- [ ] 実Chromium E2E（未実行）

## 次
No.392：新規schedule予約中に別のroute状態変化・再予約・古いWorker応答が重なった場合、新scheduleの開始時刻と終端メタデータが最新世代のWorker応答だけで確定するかを検証する。
