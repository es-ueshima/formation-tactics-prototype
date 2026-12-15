# No.320：Worker pending中の再予約・cancel・stale response（2026-12-15）

## 目的

Worker応答待ちに速度変更などでrequestGlobalMoveSchedule()を再実行した場合、元のrunning状態が引き継がれるか確認する。またcancelRouteDraft()がpending Workerを無効化し、既存routeを再予約できるか検証する。

## 発見：再予約時にrunning意図が失われる

修正前のrequestGlobalMoveSchedule()は、pending Workerをcancelした後に`wasRunning=running`を読む。最初のrequestはrunning=trueから始まるためpending.wasRunning=trueだが、request中はrunning=false。速度変更などで再requestすると、新しいpending.wasRunningもfalseとなり、成功後にrunningへ復帰しない。

## 修正

integrated-simulator.htmlのrequestGlobalMoveSchedule()冒頭を次へ変更。

```js
const resumeWasRunning=!!(globalMovePending&&globalMovePending.wasRunning);
if(globalMovePending)cancelGlobalMoveWorker();
globalMoveTaskId++;
const taskId=globalMoveTaskId,wasRunning=running||resumeWasRunning,input=buildGlobalMoveInput(draft);
```

既存pendingのresume意図を退避し、新requestへ引き継ぐ。元からpausedだった場合はfalseのまま維持する。

製品修正commit：`0133d8ac865a1fb01cb896c0274444b6a8fc3277`

## 結果

**Chromium 144.0.7559.96 + Playwright：9/9 PASS、pageerror 0件。**

### Case 1：running中の速度変更再予約
- 初回pending.wasRunning=true。
- 2回目requestもwasRunning=trueを継承。
- 旧Workerをterminate。旧Worker responseを遅れて送ってもtaskId不一致で無視。
- 新Worker responseでdraftをcommitし、running=trueへ復帰。

### Case 2：pending中cancelRouteDraft
- pending Workerをterminate、taskIdを進め、draftを破棄。
- 既存routeがあるためdraftなしで再予約を開始。
- 旧Worker responseは無視。新Worker response後にrunning=trueへ復帰。

### Case 3：元からpaused
- 初回request時wasRunning=false。
- 再requestもfalseを継承し、成功後もpausedを維持。

## 判断

1. pending再予約時のrunning意図喪失を修正。
2. taskIdによる古いWorker responseの無効化は維持。
3. cancelRouteDraftはdraftを破棄し、既存routeだけ再予約する。
4. 元からpausedのケースを誤って再生しない。
5. 製品変更はrequestGlobalMoveSchedule()冒頭の1箇所のみ。

## 制約

- Worker応答はFakeWorkerで手動送信。実Workerのterminate後message raceはブラウザの実Workerで未検証。
- 速度変更イベントはrequestGlobalMoveSchedule(globalMovePending.draft||null,false,true)を直接呼んで再現。
- UIの実スライダー操作・実canvas操作は未実施。

## 次工程

1. Worker.onerror・Worker起動失敗時にpendingが解除され、既存routeが安全に維持されるか検証。
2. 実Worker通信とUI停止・再開を含む統合Chromium E2Eへ進む。
3. 人間による初見プレイテストは行わない。

**結論：** pending中の再予約でrunning意図を引き継ぐ修正を行い、再予約・cancel・stale response・paused維持を確認した。
