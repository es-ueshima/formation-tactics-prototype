# No.354 陣形プレビューの状態・部隊所有者の統合ガード

## 目的
手描きライン／Ctrl折れ線／スタンプ／プリセットから作る陣形プレビューについて、移動操作との競合と、プレビュー作成後に選択部隊が変わった場合の誤適用を防ぐ。

## 監査結果と修正
- previewFormationLines()にrouteDraft、routePolylineDraft、routeEdit、drag、globalMovePendingの共通ガードを追加。UI経路だけでなく関数入口でも競合を拒否する。
- formationPreviewへ作成元unitIdを保存。
- confirmFormationPreview()にも移動ドラフト／編集中／予約中のガードを追加。
- 確定時にプレビュー作成元unitIdと現在の選択部隊IDを照合。不一致なら確定せず、プレビューを作り直すよう案内する。
- 既存の再編中ガード、折れ線未確定ガード、配置invalidガードは維持。
- 手描き／Ctrl折れ線／スタンプ／プリセットの各入口は、既存のガードを維持したまま共通preview関数へ集約。

## 検証
- production source audit: 5項目\n- production関数を抽出した実動作ハーネス: 11/11 PASS（preview側の5競合、commit側の5競合、別部隊への誤適用拒否）
- production関数のV8抽出確認: preview競合拒否、確定競合拒否、部隊ID不一致拒否、再編・invalid維持、作成経路の共通化
- inline script全体のV8構文コンパイル
- Node用テストファイルを追加。Node実行はこの作業環境では未実施。
- 実HTMLのChromium Canvas操作／Worker統合E2Eは未実施。

## 判定
局所関数・ソース監査の範囲でPASS。ブラウザ統合E2Eは未完了であり、完了扱いにしない。
