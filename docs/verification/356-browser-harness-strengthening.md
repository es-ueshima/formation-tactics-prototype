# No.356 — ブラウザ統合ハーネスの操作検証強化

## 結果

**ハーネス修正・ソース整合性監査完了／実Chromium E2Eは未実行。**

No.355のPlaywrightテストを製品HTMLと照合し、以下を確認した。

- `window.__generalBattleTest` は製品HTMLに存在し、`getState()` と `getSoldierSlotsByUnitId()` を公開している。
- プリセット保存キーは `formation-tactics-presets-v1` で一致。
- 保存成功時にプリセットselectの新規項目が自動選択される実装である。
- Shift直線はpointerdown時点の `e.shiftKey` を `formationDrag.straight` に保持するため、修正前のテストも成立する可能性は高いが、Shiftをドラッグ全体で保持する方式に変更し、入力状態を明確化した。

## テスト強化

`tests/browser/no355-formation-workflow.spec.mjs` を更新。

1. プリセット保存後、selectの選択値が `0` になることを検証。
2. Ctrl折れ線はプレビュー表示だけでなく確定まで実行し、部隊AのformationPointCountが増加することを検証。
3. Shift直線はキーボードShiftをpointerdownからpointerupまで保持し、確定後にformationLineCountが増加することを検証。

これにより、プレビューが出たというだけでなく、実際に陣形データへ反映されたことをassertする。

## 実行状況・制約

この実行環境にはChromium実行ファイルとPython Playwrightは存在する一方、Node.js用Playwrightは未導入。さらにGitHubからリポジトリを取得するネットワーク接続が利用できず、GitHub上のHTML・テストファイルをローカルHTTPサーバーへ配置できなかった。そのため、このターンでは実ブラウザE2Eを実行していない。

GitHub Actionsは追加していない。ローカル実行手順はNo.355の記録を維持する。

## 次工程 No.357

No.355/356のブラウザテストをローカルで実行し、失敗箇所を修正する。成功後、移動経路のCtrl折れ線／Shift直線、陣形編集との相互排他、Worker予約中の操作拒否まで実画面で広げる。人間による初見プレイテストは対象外。
