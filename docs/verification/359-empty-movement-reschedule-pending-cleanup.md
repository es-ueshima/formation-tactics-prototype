# No.359：経路なし再予約による古いpending残留の修正

日付：2026-12-15  
対象：`integrated-simulator.html`、`tests/browser/no355-formation-workflow.spec.mjs`  
区分：M4移動予約状態遷移／M1ブラウザ回帰シナリオ

## 発見した問題

`requestGlobalMoveSchedule()` は既存の予約Workerを停止してtask IDを更新した後、再計算対象に経路が存在するかを確認していた。しかし、経路がない場合の早期returnで `globalMovePending` を解除していなかった。

この順序では、予約中のdraftを持つ状態で別の再予約要求が入り、その要求の入力に経路がなければ、Workerは停止済みなのにpendingだけが残る。commit／cancelボタンも予約中のdisabled状態に残り、再生開始もpending guardに阻まれる可能性がある。

## 修正

- 既存Workerを停止した直後に `globalMovePending=null` とし、新しいtaskへ状態を引き継がないようにした。
- 入力経路がない場合はpendingを明示解除する。
- 未確定の `routeDraft` が残っている場合はdraft自体を破棄せず、確定／取消ボタンを再度有効化する。
- 既存経路もdraftもない場合は予約scheduleを解除し、「移動経路がありません。予約を解除しました。」と表示する。
- 以前の予約が再生中状態を保持していた場合は、経路なしの早期returnでも再生状態を復元する。
- Workerのtask ID三重照合、onerror、通常成功／衝突処理は変更していない。

## 検証

- 実際の `requestGlobalMoveSchedule()` をソースから抽出し、空経路・既存pendingあり・draftあり・wasRunningありの条件で実行：1/1 PASS。
  - pending解除
  - 旧Worker停止
  - routeDraft保持
  - commit／cancelボタン再有効化
  - 再生状態復元
  - schedule解除
- 統合HTML inline script全体：V8構文コンパイル PASS。
- Playwrightハーネス：非同期関数として構文コンパイル PASS。
- ブラウザテストに、実Canvasでdraft作成→予約pending→経路なし再予約→pending解除・draft保持・ボタン復元を検査するケースを追加。
- 実Chromium E2E／実Worker通信：未実施。

## 次工程

No.360で、予約キャンセル・再予約・速度変更・兵種／将軍変更のイベントが、pending中のdraftと既存経路をどのように保持／置換するかを状態遷移表で監査する。
