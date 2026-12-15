# No.365 — 複数部隊の移動予約・敗走再予約の整合性

## 判定

**Workerの最終到着時刻計算と、敗走後の再予約フローに不整合は確認されなかった。製品ロジック変更なし。**

## 検証した内容

### 1. 複数部隊の出発遅延と最終到着時刻

Workerの計画結果 end は、各部隊について delay[i] + duration[i] の最大値として算出される。移動経路がない部隊は所要時間0・遅延0として扱われる。

交差するA/Bの経路を使うWorker実行シナリオをPlaywrightハーネスへ追加し、以下を確認する。

- A/Bの出発遅延が異なること
- schedule.end が max(delay + duration) と一致すること
- 経路を持たないCが routeIds に含まれないこと

### 2. 移動中に部隊が敗走した場合

updateGlobalMovementSchedule() は、予約対象部隊の routed 状態が予約時の routedFlags と変わった場合に再予約を要求する。buildGlobalMoveInput() は敗走済み部隊のrouteをWorker入力から除外する。

ブラウザハーネスへ次のケースを追加。

1. A/Bに移動予約を作成。
2. Aが敗走した状態で更新処理を呼ぶ。
3. 再予約Worker入力でA.routeがnull、B.routeが残ることを確認。
4. 再予約応答後のschedule.routeIdsがBだけであることを確認。
5. Bも敗走した場合、全経路が無効になるためscheduleが解除され、status='complete' と誤表示しないことを確認。

### 3. 製品コード変更

なし。検証APIに updateGlobalMovementSchedule を公開したのみ。ゲーム本体の予約・移動ロジックは変更していない。

## 検証状況

- Worker実装のV8実行：2スロットfixtureでA=0秒／B=0.5秒、15スロット相当のブラウザfixture形状でA=1.5秒／B=0秒を確認
- 15スロット相当fixtureの所要時間はA/Bとも5.55秒、schedule.endは7.05秒で max(delay＋duration) と一致
- Workerの end：最大遅延＋所要時間と一致
- HTML inline script構文：確認対象
- Worker script構文：確認対象
- Playwrightハーネス構文：確認対象
- 実Chromium／実Worker E2E：未実施
- 人間による初見プレイテスト：対象外

## 次の確認候補

No.366では、予約中に部隊が敗走・撃破・選択変更など複数の状態変化を同tickで受けた場合の再予約回数と、古い予約の無効化を監査する。