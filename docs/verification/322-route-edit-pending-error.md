# No.322：routeEdit完了とpending Worker失敗の競合（2026-12-15）

## 発見

既存routeを編集中（routeEditあり、routeDraft未作成）に移動／旋回速度を変更すると、onchangeやwheel処理がrouteDraftなしでrequestGlobalMoveSchedule(null, false)を開始する場合がある。

そのWorker応答待ちの間にpointerupすると、pointerup handlerはrouteDraftを作成し、確定・取消ボタンを有効化する。しかし、その後pending中のWorkerが失敗すると、worker.onerror/catchは古いpending.draft（null）だけを見てボタンをdisabled=trueに戻してしまう。新しく作られたrouteDraftが画面に残る一方で、確定・取消操作ができなくなる。

## 修正

integrated-simulator.htmlのworker.onerrorとWorker constructor catchのボタン状態を、pending.draft／ローカルdraftではなく、その時点の最新のrouteDraftから決めるように変更。

```js
const hasDraft=!!routeDraft;
$('commitRoute').disabled=!hasDraft;
$('cancelRouteDraft').disabled=!hasDraft;
```

製品修正commit：`d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`

## 結果

**Node.js v22.16.0：4/4 PASS。**

1. routeEdit中の速度変更でdraftなしのWorker予約を開始し、その後pointerupでrouteDraftを作成。Worker error後も確定・取消ボタンが有効。
2. 同じ競合でWorker constructorが失敗しても、確定・取消ボタンが有効。
3. 現在routeDraftが存在しない場合は、両ボタンをdisabledのまま維持。
4. pending解除後、作成済みrouteDraftはcommit可能な状態を維持。

## 判断

- pending requestが開始した時点のdraft snapshotは、後続pointerupによって作られた最新routeDraftを表さない。
- 失敗時のUI復旧は、request開始時のpending.draftではなく、現在のrouteDraftを参照する必要がある。
- 製品コードを2分岐修正。経路予約・衝突判定ロジック自体は変更なし。

## 制約

- pointerup／worker.onerror／constructor catchの分岐を再現したbranch-level Node harness。実canvas pointer event、実Worker、DOMを含むE2Eではない。
- Chromium起動はこの環境で完了せず。実ブラウザ統合確認は未完了。

## 次工程

1. routeEdit中の速度変更・pointercancel・pointerupの順序を組み合わせ、routeDraft／既存route／runningの整合を追加検証。
2. pending中にrouteDraftが既にある場合の連続commit/cancel操作を検証。
3. 実canvas pointer操作＋実Worker通信の統合E2Eへ進む。
4. 人間による初見プレイテストは行わない。

**結論：** pending request開始後に新しく作られたrouteDraftの操作ボタンが、Worker失敗で誤って無効化される不具合を修正。4/4 PASS。
