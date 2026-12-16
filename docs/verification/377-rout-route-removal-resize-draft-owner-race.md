# No.377 — 敗走・経路消失と再予約／リサイズの競合

## 結論

**pending中のdraft所有部隊が敗走した後にCanvasリサイズが発生すると、敗走部隊へdraft routeを再付与する経路があったため修正した。** また、敗走と手動route解除が混在した場合の中断理由判定に誤りがあり、合わせて修正した。

## 発見した問題と修正

### 1. 敗走済みdraft ownerがリサイズ後に復活する

- 通常のWorker応答時にmovement snapshotの変化を検知すると、`replanLatestGlobalMove()` がdraft ownerの敗走を確認し、draftを破棄する。
- しかしCanvas `resize()` はpending draftを保持して座標変換し、そのまま `requestGlobalMoveSchedule(draft)` へ渡していた。
- そのため、pending中にdraft ownerが敗走し、Worker応答前にresizeが起きると、Worker成功時のdraft確定処理が敗走部隊へrouteを再付与する可能性があった。
- 修正：`requestGlobalMoveSchedule()` の入口でdraft ownerが存在し、味方で、敗走しておらず、現在のunitsに所属することを検証する。無効なdraftは破棄し、routeDraftと確定／取消ボタン状態も解除して、残存部隊だけを予約する。
- resizeからの再予約もこの共通ガードを通るため、他の再予約経路でも同じ契約を守る。

### 2. 敗走と手動route解除が混在した場合の理由判定

- 全予約対象が無効になった場合の `allRouted` 判定が `some()` だったため、一部部隊だけが敗走し、別部隊が手動route解除されたケースでも「敗走による全軍中断」と誤分類する。
- 修正：予約対象の全てが敗走／不在の場合にだけ `rout-no-valid-routes` とし、それ以外の混合ケースは `route-removed` として中断記録する。

## 回帰テスト

1. Aのdraft routeとBの確定routeを予約。Aが敗走した直後にCanvasをリサイズし、旧Workerを破棄。新Worker入力がBだけであること、draftが破棄されること、Worker成功後もAにrouteが付与されないことを検査。
2. A/Bの確定routeで既存scheduleを作成後、新しい予約Workerをpendingにする。Aのrouteを手動解除し、Bを敗走させた状態で古いWorker応答を返す。最新状態で再評価され、pendingが残らず、scheduleがcompleteではなくinterrupted／route-removedになることを検査。

## 変更ファイル

- `integrated-simulator.html`
  - requestGlobalMoveSchedule入口でdraft ownerを検証。
  - 混在したroute無効化理由の判定を `some()` から `every()` へ修正。
  - ブラウザ回帰テスト用にdraft設定APIを追加。
- `tests/browser/no355-formation-workflow.spec.mjs`
  - 敗走済みdraft owner＋resizeのケース。
  - 手動route解除＋別部隊敗走＋pending Worker応答のケース。

## 検証

- 統合HTML inline script：V8構文コンパイル PASS
- 移動Worker：V8構文コンパイル PASS
- Playwrightハーネス：V8構文コンパイル PASS
- ソース契約監査：11/11 PASS
- **実Chromium／実WorkerのPlaywright E2Eは未実施。** 構文・ソース監査のPASSであり、実ブラウザ実行の成功を示すものではない。

## 次工程

No.378では、pending中のdraft owner以外の部隊が敗走・route解除された場合、draftの維持と再予約対象が正しく分離されるかを検証する。さらに、Worker失敗／onerrorが状態変化後に届いた場合にも、古いdraftやscheduleが復活しないことを確認する。
