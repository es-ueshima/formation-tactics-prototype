# No.280：Workerのslot HP互換

日付：2026-12-14  
対象：integrated-simulator-worker.js main  
区分：Worker snapshot validatorの後方互換拡張。個別HPの戦闘処理は未接続。

## 1. 目的

No.279でschemaVersion 1を維持し、formationSlotsへhp/maxHp/aliveをoptional追加する方針にした。WorkerはschemaVersion 1のsnapshotを検査するため、旧形式を受理したまま新形式のslot HP不整合を拒否できるようにする。

## 2. 変更内容

- schemaVersion 1のまま維持。schemaVersion 2は受け付けない。
- slot HPフィールドが全てない旧snapshotは従来どおり受理。
- hp/maxHp/aliveが全slotに揃った新snapshotは、有限値・範囲・alive整合・section HP合計を検証。
- 一部slotだけフィールドが欠ける混在形式は拒否。
- unit.hpにも有限数・非負チェックを追加。
- 既存のslot ID一意性・座標・section・row・sections・formationLines検査を維持。

対象ファイル：integrated-simulator-worker.js

## 3. 検査結果

テストページ：[No.280 Worker slot HP互換](../../no280-worker-slot-hp-compatibility.html)

**10/10 PASS**（Node.js V8 VMでWorker message handlerを実行）。

| 検査 | 結果 |
|---|---|
| 旧slot形式schemaVersion 1を受理 | PASS |
| slot hp/maxHp/alive追加形式を受理 | PASS |
| slot HPフィールドの部分欠落を拒否 | PASS |
| 負のslot HPを拒否 | PASS |
| aliveとHPの不整合を拒否 | PASS |
| section HP合計との不一致を拒否 | PASS |
| maxHp=0を拒否 | PASS |
| unit区画HPのInfinityを拒否 | PASS |
| 部隊をまたぐslot ID重複を拒否 | PASS |
| schemaVersion 2を拒否し既存契約を維持 | PASS |

## 4. 判断・制限

- schemaVersion 1を維持したため、既存のWorker snapshot契約を壊さずにoptional slot HPを追加できる。
- Workerはデータ検証のみ。戦闘tick・攻撃解決・損害計算は変更していない。
- No.279のscenarioSnapshot／parseScenarioData／loadScenario側はまだ未接続。
- Node.js VMでWorker handlerのロジックを検査した。実Chromium Workerの起動・postMessage・統合HTML全体のE2Eは未実施。

## 5. 次工程

1. integrated-simulator.htmlへslot HP初期化・同期・死亡除外を接続する。
2. scenarioSnapshot／parseScenarioData／loadScenarioを更新し、旧セーブと新セーブを回帰する。
3. 実ChromiumでWorker snapshotを送受信し、Canvas・Pointer・戦闘tickと併せてE2Eを実施する。

人間初見プレイはユーザー指示によりスキップ継続。


## No.281追補：旧alive-only形式の互換確認

No.280の初期fixtureはaliveフィールド自体を持たない旧形式だった。現行のschemaVersion 1保存はslot.aliveを持つため、No.281でWorker validatorとNo.280テストfixtureを修正し、**aliveのみ存在してhp/maxHpがない旧slot形式**も受理することを追加確認した。新形式のhp/maxHp/aliveは引き続き全項目を検証し、部分欠落は拒否する。V8 validator fixtureで旧alive-only／新形式／部分欠落の3ケースを確認。ブラウザWorker実行は未実施。
