# No.323：routeEditとpending予約の入力順序（2026-12-15）

## 目的

No.322で修正した「routeEdit中の速度変更予約→pointerup→Worker失敗」競合について、成功時・commit時・cancel時・pointercancel時の状態遷移も確認する。

## 結果

**Node.js v22.16.0：4/4 PASS。**

1. draftなしの既存route再予約中にpointerupするとrouteDraftが生成されるが、commitRouteDraft()はglobalMovePendingが残る間は二重予約を開始しない。
2. 既存routeの予約完了後はrouteDraftをcommitでき、新しいpending requestが開始する。
3. pending中にcancelRouteDraft()を実行するとdraftを破棄し、taskIdを進め、既存routeだけを再予約する。
4. pointerup前にpointercancelした場合はrouteEditだけが破棄され、routeDraftは生成されない。

## 判断

- commit guardにより、先行するWorker予約中の二重commitは防止される。
- 先行予約の完了後にdraftをcommitできる。
- cancelは古いWorker応答を無効化し、既存routeのみを再予約する。
- pointercancelは未確定draftを作らない。
- 新たな製品不具合は確認されず、製品コード変更なし。

## 制約

- pointerup/pointercancel・commit guard・cancelRouteDraftの状態遷移を模したNode harness。DOM/canvas pointer capture/実WorkerのE2Eではない。
- Worker success callbackの全処理や実際のroute移動軌道は別検証が必要。

## 次工程

1. No.322修正を含む実HTMLの統合テストを再試行し、実canvas pointer eventとWorker通信を確認する。
2. それが実行できない間は、M2の戦闘・陣形挙動の未検証項目へ戻り、モデルの一貫性を確認する。
3. 人間による初見プレイテストは行わない。

**結論：** routeEdit/pendingのcommit・cancel・pointercancel順序に新しい状態不整合は見つからず、4/4 PASS。
