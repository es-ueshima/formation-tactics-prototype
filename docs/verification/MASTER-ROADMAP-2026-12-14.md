> **2026-12-17更新：** 本書はv2の履歴資料です。現行の唯一の実行計画は [α版完成ロードマップ v3](MASTER-ROADMAP-2026-12-17.md) です。v2のM0〜M8・追記は当時の進捗記録として保持し、今後の作業順はv3に従います。

# 陣形ゲーム：統合残課題ロードマップ v2（2026-12-14）

- 対象リポジトリ：`es-ueshima/formation-tactics-prototype`
- 対象ブランチ：`main`
- 作成日：2026-12-14
- 位置づけ：本書を今後の**実行用マスターロードマップ**とする。
- 旧資料：過去の検証記録・設計資料は履歴として残す。本書はそれらを置き換えて削除するものではなく、残課題と実行順を一本化する。

---

## 0. 今回の見直しで確定したこと

### 0-1. 現在地

このプロジェクトは、陣形・移動・戦闘・敵AI・兵種・将軍・支援・敗走までの主要なロジックを、統合シミュレーターへかなり接続できている。個別のV8テスト、DOM/Canvasモック、Worker単体テスト、固定tick戦闘比較も大量にある。

一方で、**統合したゲームを実ブラウザで最初から最後まで操作して成立を確認した段階には到達していない。** また、設計者がシミュレーター上で勝てる経路を見つけたことと、プレイヤーが自然な操作で戦術を実行できることは別である。

現時点の評価は次のとおり。

| 領域 | 現状 | 完了判定 |
|---|---|---|
| 企画・基本仕様 | ゲームの核、操作原則、兵種・部隊の階層を整理済み | 仕様の基準あり |
| 陣形作成・移動・経路予約 | 統合HTMLとWorkerへ実装。複数部隊予約・兵士単位再編も接続 | ソース／V8検証済み。統合ブラウザE2E未完 |
| 前線接触・変形・圧力・崩壊 | 統合HTMLへ初期接続 | 数値・実戦・表示の妥当性未確定 |
| 支援・穴突破AI | 汎用支援と穴への接近／後方進入を実装 | 実戦での成立・対抗可能性未確認 |
| 兵種・将軍 | 6兵種・4将軍を共通プロファイルへ接続 | 役割差は一部確認。長期バランス未確定 |
| 勝敗・難易度 | 10分上限・時間切れ評価・敗走条件を実装 | 仮ルール。複数条件の統計・納得感未確認 |
| 個別兵士HP | slot HPを統合HTML・Worker互換・保存データへ接続 | V8ロジック検査済み。ブラウザ・長時間実戦未確認 |
| 弓兵の個別矢 | 独立ハーネスで候補モデルを検証 | **製品コード未接続**。採用方式も未決 |
| UI | プレイUI／開発UI、初手ガイド、危機サマリー等を実装 | モック操作検査済み。実ブラウザ・人間の理解度未確認 |
| ゲームとしての面白さ | いくつかの戦術差と勝利例をシミュレーターで確認 | 未証明 |

### 0-2. 番号の扱いを変更する

過去の作業では、複数の検証系列が並行し、同じNo.番号が別の時期・別のテーマで使われている。

- 2026-12-06付近のNo.283〜299：全軍再編Worker、戦闘、兵種、勝敗、No.296〜299のゲーム性検証など。
- 2026-12-14のNo.263〜282追試系列：弓兵の個別矢・盾遮蔽・slot HPの独立検証。No.281・282は最新の統合HP接続とストレス検査。
- No.299は長期の初見プレイ準備・統合検証の記録ファイル名／作業系列としても使われている。

したがって、今後は過去のNo.番号だけで進捗を管理しない。本書では新しい作業ID（M0、M1…）を使い、過去No.は参照番号として残す。

### 0-3. 検証結果の意味を厳密に分ける

以下は別々の証拠であり、相互に読み替えない。

1. 静的ソース監査・構文検査
2. 独立ロジック／V8実行
3. DOM・Canvasモックでのアプリ本体実行
4. 実ChromiumでのWorker単体実行
5. 実Chromiumで統合HTMLを読み込んだCanvas／Pointer／Worker E2E
6. 人間による初見プレイ

No.296では3つのWorkerをChromiumの別スレッドで実行した記録がある。ただし、統合HTML全体のChromium E2Eではない。No.281・282のブラウザテストページも作成済みだが、実ブラウザでの実行結果はまだない。

---

## 1. 変えてはいけないゲームの核・ユーザー決定事項

### 1-1. コンセプト

**「陣形を作り、ぶつけ、崩し、立て直す。」**

**「兵が強いから勝つのではない。無双するのでもない。あなたの戦術で戦う。」**

- 兵士個人の強さや将軍の無双ではなく、陣形・部隊の位置・向き・移動・支援・側面・再編の判断で勝つ。
- プレイヤーが兵士一人ずつに命令するゲームにはしない。
- 内部シミュレーションの精密さより、戦術の原因と結果が見え、判断が戦況を変えたと感じられることを優先する。

### 1-2. 用語・編成

- 兵：兵士1人。
- 部隊：原則として同じ兵種の兵士の集合。陣形・移動を指示する単位。
- グループ：複数部隊をまとめた編成単位。
- 1部隊1兵種を基本とし、混成は複数部隊の組み合わせで表現する。

初期候補の兵種は通常歩兵、盾歩兵、槍歩兵、弓兵、軽騎兵、騎兵。将軍は攻勢・守勢・機動・統率の4タイプ。これらはすでにコードへ初期接続されているが、最終バランスが確定したわけではない。

### 1-3. 操作原則

- マウス操作を前提にする。スマートフォンの2本指ピンチを前提にしない。
- 陣形上の任意点をつかみ、その点を起点として陣形全体を移動・旋回させる。先頭兵が後続を引っ張る方式にはしない。
- 既存経路は線上の任意点をつかんで編集できる方式を基本とする。
- 陣形線を描く・追加する・形を調整する。兵士配置はシステムが自動計算し、確定前にプレビューする。
- 接敵中の兵士は原則アンカーとして残し、非接敵兵を再配置する。再編中は時間と隙を消費する。
- Pauseして考えられる。リアルタイム、一時停止、速度変更を備える。
- 通常移動・支援・予備投入は通常の部隊配置・移動で成立させる。

**A維持／B迂回／C支援は検証用シナリオの説明であり、プレイヤー用の専用命令ボタンにしない。** 支援・予備・穴埋めの専用命令ボタンも追加しない。支援は配置と向きから自動判定する。

### 1-4. 初期版で先行しないもの

- 地形の本格導入（高低差・森林・河川等）
- 霧・視界・索敵システム
- 4対4以上への拡張
- 兵士個別の装備・細かな能力管理
- キャンペーン・経済・大規模戦場
- 兵士を一人ずつ操作するUI

これらは基本ゲームループが成立してから再検討する。

---

## 2. 資料・過去記録の照合結果

今回のロードマップ再編では、少なくとも以下の基準資料と現行コードを照合した。

### 2-1. 企画・仕様資料

- `docs/design/implementation-spec-2026-12-06.md`
- `docs/design/gameplay-fun-audit-2026-12-06.md`
- `docs/design/game-design-research-and-formation-game-review-2026-12-06.md`
- `docs/design/mouse-operation-and-game-pitch.md`

### 2-2. 統合ロードマップ・継続記録

- `docs/verification/overall-review-and-roadmap-2026-12-05.md`
- `docs/verification/overall-roadmap-2026-12-06.md`
- `docs/verification/ROADMAP.md`
- `docs/verification/README.md`
- `docs/verification/CONTINUATION-2026-12-14.md`

### 2-3. 直近の実装・検証系列

- No.283〜295：再編Worker、移動予約、操作監査、兵士アンカー、前線変形、局所崩壊、支援、敵AI、兵種・将軍、戦術マトリクス、勝敗条件、モック通し戦闘。
- No.296：戦術ループ・操作経路・Worker実行環境の監査。
- No.297：攻撃順序の非対称性修正、陣形比較。
- No.298：プレイUI、初回命令、危機サマリー、操作数計測。
- No.299：複数部隊の移動・戦闘・勝敗、兵種別マトリクス、勝利経路、移動予約の幾何監査、戦闘中の再命令・再配置。
- No.263〜282追試：弓兵の個別矢・遮蔽・同時射撃・盾面防御・個別HP・保存互換・統合HP・長時間ストレス。
- 現行コード：`integrated-simulator.html`、`integrated-simulator-worker.js`、`integrated-global-movement-worker.js`、`integrated-global-reform-worker.js`。
- 検証ページ：No.281・No.282の統合slot HPテストページを含む。

### 2-4. 資料間の食い違い・古い記述

以下は古い資料の記述をそのまま現在の未完了項目として扱わない。

- 2026-12-06の実装仕様書・旧ロードマップには、兵種統合・兵士アンカー・前線変形等が未実装と書かれた箇所がある。その後のNo.287〜292で実装が進んでいるため、最新mainと後続レポートを優先する。
- No.297の「攻撃順序の非対称性で停止」は当時の記録。後続追試で同時攻撃解決へ修正され、比較工程は完了している。
- No.299の初期チェックリストには、後続の§139〜§146等で完了した兵種36条件などが未完了のまま残る。後続の訂正・正本ステータスを優先する。
- `ROADMAP.md`には、No.283〜299系列とNo.281・282追試が追記形式で混在している。番号順だけでは最新状態を判断できない。
- No.281の古いチェック欄には10項目とある箇所があるが、後続追補では17項目のブラウザ回帰ページに拡張されている。No.282は4項目のストレステストページを追加した。どちらもブラウザ実行済みではない。

過去スレッドについては、現在参照可能な会話履歴・保存された過去会話の要約と、GitHubに残る仕様決定・検証記録を照合した。過去の全スレッド全文を一括で再取得できたわけではないため、会話原文が参照できない細部は推測で補わず、GitHubに残る採用仕様を基準にした。

---

## 3. 現在の到達点と残課題の正確な切り分け

### 3-1. 実装済み・自動検証済み（ただし統合ブラウザ未完）

| 項目 | 到達点 | まだ証明していないこと |
|---|---|---|
| No.283 全軍再編Worker | 全軍再編Workerの統合 | 実ブラウザでの全操作 |
| No.284 移動経路予約 | A/B/C等の複数部隊の時間予約 | 実ブラウザでの経路・衝突・再命令 |
| No.286 操作監査 | resize時のreset、stopReform重複、移動／再編競合を修正 | 実ブラウザでの実操作。JSONは完全セーブではなくシナリオチェックポイント |
| No.287 兵士単位アンカー | 接敵兵士だけを固定するWorker入力・計画・座標適用 | 実ブラウザでの再編・接敵変化・長時間安定 |
| No.288 前線変形 | 接触兵士単位の押し戻し、局所向き更新、アンカー再計画 | 後列圧縮・前後列の追従・連続戦闘での安定 |
| No.289 崩壊・突破・敗走 | 圧力、乱れ、区画喪失、穴、突破危険、敗走 | 実戦で穴を通ること、見た目と状態の一致 |
| No.290 支援・予備 | 任意部隊の自動支援、支援切断・再配分 | 実戦の機会費用、支援切断AIの実効性 |
| No.291 敵AI突破 | 最寄りの穴へ接近し、後方へ進入する2段階行動 | 残存兵士・区画に阻まれず穴を通過できるか |
| No.292 兵種・将軍 | 6兵種・4将軍を共通プロファイルへ接続 | 勝率・組合せの優劣・仮数値の調整 |
| No.293 戦術マトリクス | 2,304条件の1tick圧力・損耗比較 | フル試合の勝率や陣形の最適性 |
| No.294 勝敗・難易度 | 10分上限、時間切れ評価、敗走条件、易／標準／難 | 複数戦場での勝率・時間・納得感 |
| No.295 モック通し戦闘 | 敵4方針・難易度のモック通し戦闘 | Worker実動作とプレイヤー操作を含む試合 |
| No.296 自動・代替検証 | 組み込み73件、戦術マトリクス、Worker別スレッド試験等 | 統合HTML全体のChromium E2E、人間プレイ |
| No.297 陣形比較 | 同時攻撃解決、80/80回帰、陣形比較 | プレイヤー命令を含む戦術の安定性 |
| No.298 UI | プレイUI／開発UI分離、初手ガイド、危機サマリー、操作数計測 | 実ブラウザ画面、実ユーザーの操作理解 |
| No.299 戦術試行 | 複数の兵種・経路条件・再命令・再配置の固定tick試行 | 操作許容幅・複数初期条件での再現性・ブラウザ実操作 |

### 3-2. 個別HP（No.281・282）の最新状態

**実装済み：**
- formationSlotsにhp/maxHp/aliveを追加。
- 旧schemaVersion 1のalive-only slotは均等配分で移行。
- 接触中の兵士slotを優先して損害を配分。
- 接触slot死亡後の余剰損害は次の生存rankへ伝播。
- pressure spread区画は前列slot、friendly fireも対象区画の前列slotへ損害。
- slot HP合計と区画HPを同期。
- 死亡slotを接触・中心・アンカー・押し出し・姿勢変換から除外。
- syncSlotLifeによる死亡slotの復活を防止。
- WorkerとschemaVersion 1の保存互換を維持。

**自動検証：**
- No.281：独立V8ロジック10/10、Worker互換3/3。実攻撃解決式を使うfixtureも1/1。
- No.281ブラウザテストページ：17項目を実行する構成。
- No.282：5000回損害処理、19回ごとの同期、全滅後100回同期、6部隊の保存読込。V8ストレス検査4/4。
- No.282ブラウザテストページ：4項目を実行する構成。

**残課題：**
- No.281 17項目とNo.282 4項目を実Chromiumで実行。
- 個別HP→死亡→穴→突破→敗走を、実際の10分戦闘で通す。
- 6兵種・近接・槍・弓・味方誤射・支援・隣接圧力拡散を含む回帰。
- 死亡slotの視覚表現が、余計な個別HP UIなしで「前線の穴」として読み取れるか確認。

### 3-4. No.299で確認した勝利例の扱い

No.299 §38では、V8 DOM/Canvasモック上で現行HTMLの戦闘update()と実movement Workerを使い、A/B/Cの経路予約後に600秒の固定tick戦闘を行い、味方75.52／敵59.42、敵X突破敗走、味方敗走なしの勝利例を独立2回再現している。これは「現行シミュレーターに勝ち筋が存在する」証拠として有効。

ただし、設計者が座標を探索して作った経路であり、実Canvas Pointer操作や人間プレイではない。初期の近傍比較ではC終点X=599〜601で勝利、X=598/602では引き分けとなる条件があり、B終点補正+7/+10/+12でも勝敗が変わった。Y方向・中間点の変更で勝利候補は増えたが、操作誤差を十分に吸収する広い勝利領域と、初見での発見可能性はまだ証明されていない。

したがって、勝利例は「勝ち筋がある」ことの根拠として残し、「プレイヤーが普通に描けば勝てる」「戦術バランスが完成した」根拠には使わない。M6では勝利領域の幅と複数初期条件での再現性を確認し、M7では人間テストを行わない前提で、少なくともUIの操作誘導と自動再生ログを検査する。

No.299の前後2本陣形・兵種36組合せでは、経路条件1は青10／赤26、経路条件2は青12／赤23／引分1という固定条件の結果がある。各条件は限定された初期配置・単一決定論試行であり、勝率統計ではない。No.297の4形状×4形状比較には300秒以内に接触損害が発生しない100/100条件もあり、形状の回避効果なのかAIの目標区画・接触判定の停滞なのかを分ける必要がある。

### 3-3. 弓兵の個別矢は、まだ統合実装ではない

No.263〜277では、個別矢、先読み、発射時の標的固定、飛翔中の動的遮蔽、全陣営スロットの最初の接触点、盾面防御、同時矢の損害集約などを独立ハーネスで検証している。

しかし、現行 `integrated-simulator.html` にはprojectile／arrowの飛翔状態・矢オブジェクトがなく、製品コードへ個別矢モデルは接続されていない。現行の弓兵は射程・圧力・簡易な味方誤射を使う処理である。

したがって、個別矢の候補試験PASSを、弓兵の製品実装完了とは扱わない。初期版の必須要件は「弓兵の遠距離攻撃・味方誤射・近接時の弱さ」。矢を1本ずつ飛ばす表現・モデルを採用するかは、同一条件でのDPS・命中率・遮蔽・負荷比較後に決める。

---

## 4. 新しい実行ロードマップ

作業順は、機能を増やす順ではなく、統合ゲームの成立を最短で確認する順にする。人間が必要な作業はブロッカーにせず、ユーザー指示に従いスキップする。

### M0：資料・基準版の正規化

**目的：** 古いチェックリスト・番号重複・別系列の結果が混ざって誤判定することを防ぐ。

- [x] 本マスターロードマップを作成。
- [x] 過去No.と新しい実行IDを分離。
- [x] V8／モック／実Worker／統合ブラウザ／人間テストの合格区分を明文化。
- [x] 本書をREADME・検証一覧・継続チェックポイントから参照。
- [x] 旧ROADMAPの先頭に、本書が実行計画の正本である旨を追記。
- [x] mainの基準commit SHAと4つの主要HTML/Worker SHAを各実行記録に固定。

**完了条件：** 今後の進捗報告で、どの資料・どのソース・どのテスト結果を正としているか迷わない。

### M1：統合HTMLの実ブラウザE2E環境確立（最優先）

**目的：** 現在最大の証拠不足である「統合アプリ全体をブラウザで動かす」を解消する。

実行手順・今回の環境制約は [M1ブラウザE2E準備記録](M1-browser-e2e-runner.md) に記録。現時点ではランナー追加までであり、実ブラウザの合格実績はない。 No.299の独立Pointer fixtureはChromiumで3/3 PASSしたが、製品Canvas・Workerの検証とは別扱い。

- [x] GitHub Pagesに依存せず、checkoutしたmainのHTMLとWorkerを同一commitからローカルHTTPで配信するPlaywrightランナー（scripts/run-integrated-e2e.py）を追加。
- [ ] Chromiumがページを実際に読み込んだことを、URL／HTTP応答／title／Canvas寸法／console／pageerrorで記録。ランナーは実装済みだが、この環境ではChromium遷移が管理者ポリシーでブロックされ未実行。
- [ ] 1280×720と狭い画面の両方でCanvas・操作UI・危機サマリーを確認。
- [ ] 3 Workerの生成、応答、失敗、キャンセル、古いtaskIdの破棄を確認。
- [ ] No.281の17項目、No.282の4項目をブラウザで実行。
- [ ] 既存組み込み回帰テスト群を最新mainで実行し、件数と結果を記録。
- [ ] Canvas上の部隊選択、兵士ドラッグ、陣形線編集、プレビュー、確定、取消を実操作。
- [ ] 移動経路の新規作成・任意点編集・置換・取消・no-safe-order拒否を実操作。
- [ ] A/B/C同時移動、再編、接敵アンカー、新規接敵・接敵解除、停止・新命令を実操作。
- [ ] Pause／再開／1tick／速度変更／リサイズ／pointercancelを実操作。
- [ ] 戦闘開始から10分上限または敗走まで進め、画面・内部状態・Worker状態を照合。

**完了条件：** 統合HTMLを実Chromiumで読み込み、実Canvas・実Pointer・実Workerを使って、初期化から戦闘終了まで一連の操作が通る。失敗系も含め、再現可能なログが残る。

### M2：個別HP・近接・弓・遮蔽の戦闘データを統一

**目的：** slot HPを接続した後の全攻撃経路を同じデータ契約で扱う。

現行mainの攻撃経路・味方誤射・slot HPデータ契約の監査は [M2監査記録](M2-attack-data-contract-audit.md) に保存。味方誤射の部隊中心近似をslot単位へ置き換え、具体slotIdを損害配分へ接続する最小候補Aをintegrated-simulator.htmlへ実装した。V8で製品関数＋buildAttackResolutionの回帰12/12 PASS。統合HTMLのChromium実行は未確認。
- [x] 現行mainの攻撃解決・味方誤射・slot HPのデータ契約を静的監査。
- [x] No.271/272/275/276/277の候補規則をNo.300独立解決器へ統合し、Chromium 14/14 PASS（page.set_content、pageerror 0）。
- [x] No.268の固定レイ条件で現行部隊中心24px近似とslot中心8px判定を同一比較（No.301：54条件、810 ray rows、Chromium 4/4 PASS）。
- [x] 同一正規化攻撃予算で現行中心近似／slot即時圧力／slot個別矢を比較（No.302：54条件・810射、Chromium 5/5 PASS）。
- [x] 即時圧力方式を維持したslot単位味方誤射候補Aを統合HTMLへ実装。製品関数＋buildAttackResolutionのV8回帰12/12 PASS（M2実装記録）。
- [ ] 統合HTMLのChromium実行で味方誤射slot回帰12/12、No.281/282、実戦tickを再確認。

- [ ] 近接の同時攻撃、押し戻し、slot HP、区画HP同期を実戦tickで検証。
- [ ] 槍の間合い攻撃が近接アンカーと混同されないことを確認。
- [ ] 弓の遠距離攻撃・近接弱さ・味方誤射がslot HPと区画HPへ正しく伝播することを確認。
- [ ] 味方誤射の対象slotが実際の射線上の兵士と一致するか確認。現行の前列slot近似との差を測る。
監査記録：[M2攻撃経路・盾遮蔽の追加監査](M2-attack-path-and-shield-gap-audit-2026-12-15.md)。現行弓射線は部隊中心→対象区画中心の代表線であり、個別射手slotからの矢軌道ではない。盾はfrontGuard=.68の正面軽減を持つが、身体遮蔽は未分離。どちらも未検証の比較課題として保持し、現行仕様を勝手に変更しない。
- [ ] 盾の正面防御と身体遮蔽を分けて扱う必要があるか、候補モデルと現行モデルを同じ条件で比較。
- [ ] No.263〜277の個別矢モデルを、即時圧力方式と同じ兵数・DPS・距離・遮蔽条件で比較。
- [ ] 個別矢を採用する場合のみ、飛翔中の遮蔽変化・最初の接触点・同時矢・死亡後の開口を製品コードへ接続。
- [ ] 採用しない場合は、独立ハーネスの候補値を製品仕様と誤認しないよう記録を明確化。

**完了条件：** 6兵種の攻撃経路がslot HP・区画HP・死亡状態と矛盾せず、保存／読込後も状態が保たれる。弓の個別矢は採用／不採用の判断根拠が残る。

### M3：接触から前線崩壊・突破・敗走までを実戦で通す

**目的：** 個別の状態テストではなく、同一戦闘で因果関係が連続することを確認する。

今回の突破回廊・実通過の監査と修正は [M3突破回廊記録](M3-breakthrough-corridor-and-traversal.md) に保存。24pxの移動停止距離と20pxのphase遷移条件の不整合を修正し、回廊判定を奥行き／横幅へ分離。V8抽出テストは回廊9/9、計画通過5/5、実update(dt)通過4/4、既存敵AI突破9/9、統合戦闘フロー6/6 PASS。Chromium実ブラウザの3対3通しは未実施。

- [x] 突破phase遷移の停止距離不整合を修正し、決定論的な敵通過テストで穴の中心線通過・後方進入・突破敗走を確認。
- [x] 実際のupdate(dt)関数を抽出し、敵AI移動→穴通過→突破敗走の制御フローを4/4 PASS（戦闘・UI・Worker依存はstub）。
- [x] 穴の横へ外れた敵を突破扱いする誤判定を抑える回廊判定を追加。
- [x] M2味方誤射12項目＋M3回廊9項目＋計画通過5項目＋実update(dt)通過4項目＋敵AI突破9項目＋統合戦闘フロー6項目を最新ソースから連続実行し45/45 PASS（V8抽出実行、stub依存あり）。

- [ ] 接触→押し戻し→圧力→乱れ→slot死亡→区画HP0→穴→突破危険→部隊敗走を時系列で追う。
- [ ] 3/5区画喪失の重大崩壊と4/5区画喪失の部隊敗走を区別する。
- [ ] 敵が穴へ接近し、残存兵士に阻まれず、実際に後方へ通過できるか確認。
- [ ] 突破危険が敵の後方進入と同期し、穴を塞ぐ・敵を押し返すと減衰するか確認。
- [ ] 前線変形が一時的な押し合いであり、兵士死亡による構造的欠員と混同されないか確認。
- [ ] 後列・隣接区画の圧力波及が、実際の局所崩壊と矛盾しないか確認。
- [ ] 死亡兵士の描画・当たり判定・再編対象・保存状態が一貫するか確認。

**完了条件：** 目視できる前線変化と内部HP・圧力・穴・敗走理由が一致し、同じシナリオを再実行できる。

### M4：移動・再編・戦闘の同時進行を統合検証

**目的：** 移動Workerの予約時点と、戦闘中に変形する実陣形のずれを確認する。

- [ ] Workerの予約軌道とmoveBlue()の固定tick座標・角度一致を現行mainで再確認。
- [ ] 速度・将軍・兵種変更中の停止／再予約／再開を確認。
- [ ] 接敵中の押し戻し・前線変形が移動予約中のslot配置へ与える偏差を計測。
- [ ] 逆方向圧力、側面圧力、複数敵接触、陣形幅・兵種・将軍の交差条件で最小間隔違反を探索。
- [ ] 変形が安全余裕を超えた場合の停止・再予約・警告を比較し、必要最小限の仕組みを決める。
- [ ] 接敵中の移動命令を撤退／離脱として扱う仕様を実戦確認。接敵兵が瞬間移動せず、離脱中の危険が表現されるか確認。
- [ ] 戦闘中の経路再命令→陣形再配置→再命令を同一試合で通す。
- [ ] 全軍再編Workerの応答遅延・キャンセル・再編停止・新規移動命令の競合を確認。

**完了条件：** 通常移動・戦闘変形・兵士アンカー再編が同じ座標・時間軸で動き、兵士重複や瞬間移動、古いWorker応答による状態破損がない。

### M5：支援・予備・敵AIの読み合いを完成させる

**目的：** 正面拘束・側面・支援・穴埋め・突破阻止にそれぞれ意味と代償を持たせる。

- [ ] 任意部隊による支援が、後方105px・向き条件・区画単位の判定どおり実戦で切り替わるか確認。
- [ ] 支援効果0.55倍が強すぎないか、複数支援候補の最寄り1部隊方式が妥当か確認。
- [ ] 支援部隊が接敵・移動・敗走した時の切断と再配分を確認。
- [ ] 支援部隊を狙う敵AIが、支援切断後に元の前線目標へ戻るか確認。
- [ ] 後方予備を通常移動で投入した場合、穴埋め・支援・突破阻止が成立するか確認。
- [ ] 予備投入で別の前線が薄くなる機会費用を確認。
- [ ] 敵AIが穴を選ぶだけでなく、実際の通過可能幅・残存兵士・接触角度を考慮できるか確認。
- [ ] 敵AIの戦略目標・接触時の迎撃目標・攻撃区画分担が衝突しないか確認。
- [ ] 突破後の追撃、撤退、目標変更は、初期版に必要な最小限だけを選定する。先に複雑化しない。
- [ ] 統率型が10分上限へ依存する傾向を改善し、4将軍の得意局面と弱点を実戦で比較。

**完了条件：** プレイヤーの配置変更に敵が反応し、プレイヤー側にも対抗策があり、支援・予備・側面が単なる数値補正ではなく配置判断として成立する。

### M6：陣形・兵種・将軍・勝敗・試合時間のバランス

**目的：** 特定の兵種・陣形・将軍・経路だけが正解になることを防ぐ。

- [ ] 同じ兵数・兵種・初期位置・敵AI・将軍・接敵条件で、横陣／縦深／中央集中／両翼を比較。
- [ ] 陣形の利点と代償（前線維持、局所集中、側面耐性、再編容易性）を数値と画面の両方で確認。
- [ ] 6兵種×6兵種、4将軍、正面／側面、支援有無、陣形形状を段階的に交差させる。
- [ ] 既存36兵種組合せ・経路条件1/2の結果を、同一commit・同一ハーネス・同一条件で再集計。
- [ ] 600秒上限のケースを延長し、決着・膠着・引分の原因を分類。
- [ ] 10分時間切れ評価（残存兵士60点・区画HP30点・区画健全率10点・突破危険ペナルティ）の偏りを確認。
- [ ] 部隊敗走4/5区画、軍全体2/3部隊敗走、残存35%以下＋2部隊以上の崩壊12秒という暫定条件を複数シナリオで評価。
- [ ] 易／標準／難が複数条件で単調な強さを示すか、単一配置の偶然で逆転しないかを測定。
- [ ] 同一条件の再実行一致、入力順序・部隊順序に対する決定性を維持。

**完了条件：** 陣形・兵種・将軍の選択理由が状況で変わり、明確な万能解がなく、複数の勝ち筋と対抗策が存在する。試合時間と勝敗理由が納得できる。

### M7：通常プレイUI・情報提示・操作負荷の仕上げ

**目的：** 開発用シミュレーターから、初見でも操作の意図と戦況を読みやすいプレイ画面へ整理する。

- [ ] 通常プレイ画面に必要な要素を部隊選択／陣形／移動・命令／再生・停止／戦況へ絞る。
- [ ] 開発用テストボタン・内部数値・検証設定は開発者パネルへ隔離。
- [ ] 初手ガイドが実際のPointer操作と一致し、最初の有効命令まで迷わないことをブラウザで確認。
- [ ] 危機サマリーが穴・突破危険・強圧・支援切断の優先順位を正しく示すか確認。
- [ ] 敵の戦略目標と接触迎撃、支援狙い、突破元が文章・図で理解できるか確認。
- [ ] 陣形プリセット名だけで形状差が分からない問題を、簡潔なプレビューで補えるか検討。
- [ ] 確定・取消・命令上書き・no-safe-orderの説明を一貫させる。
- [ ] 初回命令時間・操作数の計測が、実ブラウザでも正しく動くことを確認。

**完了条件：** 実ブラウザで操作に破綻がなく、画面情報から危機と次の選択肢を読み取れる。人間による理解度評価はユーザー指示により実施しないため、そこは未評価として残す。

### M8：基本ゲームの完成判定・公開準備

**目的：** 初期版の範囲を固定し、統合プロトタイプとして安定させる。

- [ ] 3対3・6兵種・4将軍・基本陣形・通常移動・戦闘中再編・支援・勝敗を含む1試合を最初から最後まで実ブラウザで再現。
- [ ] 主要シナリオをJSONで保存し、同じmainで再実行可能にする。
- [ ] 主要な既知不具合・制約・未実施テストを一覧化。
- [ ] GitHub Pagesで公開されるmainのファイルとローカル検証ファイルのSHAを照合。
- [ ] 初期版に不要な機能追加を止め、操作・表示・戦闘の一貫性を優先。
- [ ] itch.io等での無料α公開を検討するのは、上記技術ゲートを通過してから。

**完了条件：** 統合プロトタイプが実ブラウザで安定して動き、既知の制約と検証範囲を明示できる。

---

## 5. 人間が必要な作業の扱い

ユーザーのこれまでの指示に従い、**人間による初見プレイテストは実施しない。** これは未完了の技術課題ではなく、意図的にスキップする項目として扱う。

- 人間の初見プレイ、面白さ・再挑戦意欲の聞き取り：スキップ。
- 実ブラウザ自動E2E、V8、Worker、固定tick、シナリオ比較、静的UI監査：こちらで進める。
- 実機が必要な低性能Android性能測定：実機アクセスがない限り未実施として明記し、他の作業を止めない。
- ユーザー確認が必要な仕様変更は、既存の採用仕様を勝手に変更しない。必要な場合は候補と影響を整理してから確認する。

---

## 6. 実行順と依存関係

優先順位は次のとおり。

| 順番 | 作業ID | 内容 | 依存 | 優先度 |
|---:|---|---|---|---|
| 1 | M0 | 資料・基準版の正規化 | なし | 最優先 |
| 2 | M1 | 統合HTMLの実ブラウザE2E環境と一連操作 | M0 | 最優先 |
| 3 | M2 | 個別HP・攻撃経路・弓／遮蔽の統一 | M1と並行可 | 高 |
| 4 | M3 | 接触→崩壊→突破→敗走の通し検証 | M2 | 最優先 |
| 5 | M4 | 移動・再編・戦闘の同時進行 | M1、M3 | 最優先 |
| 6 | M5 | 支援・予備・敵AIの読み合い | M3、M4 | 高 |
| 7 | M6 | 陣形・兵種・将軍・勝敗バランス | M2〜M5 | 高 |
| 8 | M7 | 通常プレイUI・情報提示 | M1、M3〜M6 | 高 |
| 9 | M8 | 基本ゲームの完成判定・公開準備 | M1〜M7 | 最終 |

M1のブラウザ環境確立に時間がかかる場合も、M2のデータ契約・攻撃方式の比較、M3〜M6の決定論的シナリオ検証を並行して進める。ブラウザ未実施を隠して完了扱いにはしない。

---

## 7. 基本ゲーム完成の判定ゲート

以下をすべて満たした時点で「技術的に遊べる統合プロトタイプ」と判定する。

1. 陣形を作り、プレビューし、確定・取消できる。
2. 任意点を起点に部隊を移動させ、経路を編集・上書きできる。
3. 複数部隊の移動予約と戦闘中再編が破綻しない。
4. 接触・押し合い・個別損耗・局所崩壊・穴・突破・敗走が同じ戦闘で連続する。
5. 支援・予備・側面・再編に異なる価値と代償がある。
6. 敵AIが前線の変化に反応し、プレイヤーが対抗できる。
7. 兵種・将軍・陣形の選択が単一解に固定されない。
8. 勝敗理由と戦況表示が内部状態に一致する。
9. 実ブラウザでCanvas・Pointer・Workerを使い、1試合を最後まで進められる。
10. 保存したシナリオで同じ結果を再現できる。

人間による初見プレイテストはユーザー指示によりスキップするため、上記ゲートとは別に「人間の理解度・面白さは未評価」と明記する。技術ゲート通過を、面白さの証明とは呼ばない。

---

## 8. 今後の作業・記録ルール

- 作業IDは本書のM0〜M8を使う。旧No.番号は履歴参照用。
- 各作業は「目的／対象commit SHA／変更ファイル／検証方法／結果／未解決／次の作業」を記録する。
- 途中経過は小さくGitHub mainへ保存し、通信が切れても最後のcommitから再開できるようにする。
- GitHub Actionsは使わない。GitHub Pagesはmain/rootを使う既存方針を維持する。
- 独立ハーネスのPASSを製品コードのPASSにしない。
- Worker単体ChromiumのPASSを統合HTML全体のPASSにしない。
- 一試行の勝敗を勝率やバランスの証明にしない。
- 検証で仕様を変える場合は、実装・仕様書・検証記録を同じ作業内で更新する。
- 機能追加より、既存機能が同じ戦場・同じ時間軸で連動することを優先する。
- 地形・戦場規模・追加コンテンツはM8の後に再評価する。

**次に着手する作業：M1「統合HTMLの実ブラウザE2E環境確立」。** ただし、ブラウザ環境の確立を待つ間も、M2以降の自動検証を止めない。


---

## 9. 2026-12-15 継続更新：M0正規化完了・M2 No.303

### M0：資料・基準版の正規化

README、検証記録一覧、継続チェックポイントから本ロードマップへの参照を追加。旧`docs/verification/ROADMAP.md`は2026-12-14時点で本書を正本とする旨を明記済み。主要ソースの基準blob SHAを固定した。

- 基準main commit（No.303成果物追加後）：`c88e53081e4bb44320ae76ccc83915f5bee35496`
- `integrated-simulator.html`：`7b7a0460d607c28d8028cb94547568d541ef4a88`
- `integrated-simulator-worker.js`：`f6474f0891fa08b086aae2d6c009960b14b78df9`
- `integrated-global-movement-worker.js`：`aaf0ce13e802a47fed8b7d7819f01d3d6d1791a2`
- `integrated-global-reform-worker.js`：`e82a6593672a62f095fb0b645498f20985134a4f`

M0の資料参照・旧ROADMAP誘導・基準SHA固定は完了。基準main commitはM0記録用の固定点であり、その後の資料更新コミットが追加される。

### M2：No.303の結果

No.303で代表射線5本と複数射線225本を合成配置上で比較。Chromium 6/6 PASS。代表線は部分遮蔽・横ずれを二値化してしまうため、次は実formationSlotsでの再検証が必要。製品コード・製品値は未変更。

**次の作業：M2の実formationSlotsを使った代表射線／複数射線比較。** 統合ブラウザE2EはM1の未完了項目として並行維持する。


## 10. 2026-12-15追記：M2 No.304

現行formationSlotsの生成形状を再現した比較を追加。代表線は5区画ごとの遮蔽有無を示す一方、複数射線では部分遮蔽率を示せることを確認した。中央1区画欠損73.8%、中央3区画欠損16.9%、横11px/22pxずれ96.0%/88.0%。Chromium 8/8 PASS。ただし独立モデルであり、製品関数・実戦tickを実行したものではない。

No.303の横11pxずれfalse negativeは現行形状では再現せず、合成配置固有の結果と訂正。No.304で確認した225射線×15遮蔽slotの1回平均は約0.176ms（slot生成込み、Chromium上の参考値）。製品性能の保証ではない。

**M2次作業：** 製品の実formationSlotsと実攻撃解決関数を同一DOM/Canvasモックへ取り込み、slot HP損耗→遮蔽slot死亡→後列・隣接slotへの遮蔽移行を実tickで検証する。M1の統合Chromium E2Eは別ゲートとして維持。


## 11. 2026-12-15追記：M2 No.305

現行攻撃解決・味方誤射・slot HP配分関数を抽出したChromiumハーネスで、600秒・36,000tickの固定戦闘tickを実行。盾兵B（gapExpand=36、14slot）は8slot死亡、HP合計500→223.5。中央2区画が0HP、中央区画23.536HP。代表線遮蔽5/5→1/5、slot別遮蔽215/225→89/225。遮蔽イベントは420秒時点で5区画から1区画へ減少。11/11 PASS。

同一位置・同一HPの通常歩兵対照も実行し、600秒後のHP・slot状態・遮蔽slotが盾兵と完全一致。現行の身体遮蔽は兵種非依存であり、盾固有効果ではない。shield frontGuard=.68は味方誤射へ適用されない。

ただし将軍・支援・圧力拡散はstub、敵側損害・押し戻し・移動・AIは未実施。統合HTML E2Eではない。製品コード・製品値は未変更。

**M2次作業：** 盾の正面防御と身体遮蔽を別モデルとして比較し、複数弓兵・複数遮蔽部隊の同tick損害集約と移動・旋回中の遮蔽変化を検証する。M1の統合Chromium E2Eは別ゲートとして維持。


## 12. 2026-12-15追記：M2 No.306

2弓兵・盾兵B・敵Xで600秒を2配置×units配列順2通り実行。近接配置では弓兵同士が互いの射線を遮り、A/Cに各1slotの損害。Cをずらすと相互遮蔽は消えるが、Cの攻撃pairは128→20へ減少。units順反転でも結果一致、Chromium 8/8 PASS。

**M2次作業：** 盾frontGuardと身体遮蔽を分離した正面・側面・背面比較。続いて3部隊以上の弓兵と移動・旋回中の遮蔽変化を検証する。M1統合Chromium E2Eは別ゲートとして維持。


## 13. 2026-12-15追記：M2 No.307

盾frontGuardと身体遮蔽を別々に検証。shield/infantryの受圧力比は正面0.7838、背面0.8933、側面0.9315。区画別圧力比はfrontGuard=.68の式と一致。盾の向きを反転、または兵種を通常歩兵へ変更しても身体遮蔽blocker IDは変わらない。Chromium 7/7 PASS。

**M2次作業：** 身体遮蔽候補（全兵士／盾兵のみ／盾面方向考慮）の比較、移動・旋回中の遮蔽変化、3部隊以上の弓兵による遮蔽連鎖を検証する。M1統合Chromium E2Eは別ゲートとして維持。


## 14. 2026-12-15追記：M2 No.308

all-body／shield-only／shield-front-onlyの身体遮蔽候補を4配置で比較。味方矢が敵向き盾の背後から来る場合、盾面のみ候補は遮蔽せず、all-bodyは遮蔽。通常歩兵が射線上の場合もall-bodyだけが遮蔽する。敵矢が盾正面から来る場合は盾面候補も遮蔽。Chromium 6/6 PASS。

**暫定整理：** 身体遮蔽と盾面防御は同じルールに統合しない。最終採用は未決。次は陣形の回転中の遮蔽slot変化と、3部隊以上の弓兵・遮蔽連鎖を検証する。


## 15. 2026-12-15追記：M2 No.309

盾部隊を-90°〜180°の10角度で静的回転。身体遮蔽は代表線5/5、slot別216〜225/225を維持し、遮蔽担当slot IDだけが変化。盾面方向候補は0°で0/225、120°で96/225、150°で217/225、180°で225/225。Chromium 6/6 PASS。

**M2次作業：** 静的回転から実transformFormationSlots・移動workerへ進み、旋回速度・formationLag・formBuff解除と遮蔽変化の関係を検証する。


## 16. 2026-12-15追記：M2 No.310

現行updateSectionGeometry()・transformFormationSlots()を抽出し、回転・平行移動を検証。0/45/90/135/180度のslot位置は静的参照形状と一致、slot間距離・ID・HP/aliveを維持。translation+rotationも一致。Chromium 7/7 PASS。

**M2次作業：** globalMoveWorkerからtransformFormationSlotsへの接続、route pivot・角速度制御、formationLag/formBuff解除を含む実移動tickへ進む。M1統合Chromium E2Eは別ゲートとして維持。


## 17. 2026-12-15追記：M2 No.311

現行moveBlue・transformFormationSlots・updateFormationBuffを組み合わせて高速／低速routeを実行。高速（200/3）は37tick・turn22tick・警告10回、低速（50/0.5）は139tick。両方ともformationLag約0・formBuff常時true。pivot anchor誤差2.84e-14px以下。Chromium 8/8 PASS。

**重要な仕様ギャップ：** 高速旋回の警告は表示されるが、毎tickの剛体変換でslot lagが生じず、formBuff解除も発生しない。高速旋回中の一時変形・陣形効果解除は未実装候補として残す。

**M2次作業：** globalMoveWorkerのsimulateRoute()とmain moveBlue()の終端姿勢・時間整合を確認し、高速旋回lag候補・formBuff解除しきい値を比較する。M1統合Chromium E2Eは別ゲートとして維持。


## 18. 2026-12-15追記：M2 No.312

worker simulateRoute()とmain moveBlue()/transformFormationSlots()を4 routeで比較。anchor中心・前後頂点・複数waypointを含み、全sampleのunit中心・全slot位置が一致。sample数・durationも一致、最大誤差2.34e-13px。Chromium 4/4 PASS。

**M2次作業：** globalMoveWorkerの3部隊同時plan()、delay・globalStartAt適用、複数route衝突回避後のmain移動整合を検証する。M1統合Chromium E2Eは別ゲートとして維持。


## 19. 2026-12-15追記：M2 No.313

3部隊同時route予約をmain移動へ反映した際、delay=.5秒の部隊がscheduled start時刻のtickで1tick先行する問題を発見。worker予測と最大4.32pxずれていた。moveBlue()のglobalStartAt判定を`elapsed<=m.globalStartAt+1e-9`へ修正。修正後、3部隊の全slot軌道誤差は5.12e-13px以下、pair別最小間隔もworkerと一致。Chromium 5/5 PASS。

製品変更はintegrated-simulator.htmlの開始判定1箇所（commit d194d9c）。次はroutedによる再予約、既存routeへの新規route追加、複数waypointの3部隊衝突回避を検証する。


## 20. 2026-12-15追記：M2 No.314

3部隊route進行中にCをroutedへ変更。updateGlobalMovementSchedule()が再予約を要求し、A/Bの現在位置・残りrouteを使って再plan。CはrouteIdsから除外されるが静止障害物として残る。再予約後の全軌道誤差4.13e-13px以下、pair間隔もworker/main一致。Chromium 7/7 PASS。Worker通信だけ同期stub、製品コード変更なし。

**M2次作業：** 既存route進行中に新しいrouteを追加し、残りrouteと新規routeの予約・衝突回避・main移動整合を検証する。


## 21. 2026-12-15追記：M2 No.315

A/Bのroute進行中にCのdraft routeを追加。buildGlobalMoveInput(draft)がA/Bの残りrouteとCの新routeをまとめてworkerへ渡し、requestGlobalMoveSchedule成功callbackがCへrouteをcommit。A/Bの既存routeも維持され、A/B/C全軌道誤差1.03e-12px以下。pair別最小間隔も一致。Chromium 7/7 PASS。Worker通信だけFakeWorker、製品コード変更なし。

**M2次作業：** 新draft routeが既存routeと衝突して予約できない場合に、既存routeが維持されるか確認する。続いて複数waypoint・anchor変更を含む新規route追加を検証。


## 22. 2026-12-15追記：M2 No.316

Cの新draft routeをAの終点へ重ね、worker no-safe-orderを発生させた。requestGlobalMoveSchedule()は既存scheduleをcandidate-blockedとして維持し、A/BのglobalStartAt・routeを変更せず、Cのdraftだけ未確定で残す。commit/cancel操作・runningも復帰。A/B軌道はworker予測と一致。Chromium 9/9 PASS。製品コード変更なし。

**M2次作業：** 複数waypoint・anchor変更を含む新規route追加と再予約を検証。続いてWorkerエラー・再予約中の再入力・キャンセル競合を確認。


## 23. 2026-12-15追記：M2 No.317

A/B移動中にCへanchor=(0,30)・2 waypointのrouteを追加。worker planとmain moveBlue/transformFormationSlotsを比較し、全slot軌道誤差1.40e-12px以下。移動中anchorとroute.pivotの誤差5.68e-14px、終端anchorは最終waypointから1.19px（既存の4px到着判定内）。A/B既存route維持、C draft commit。Chromium 9/9 PASS。Worker通信だけFakeWorker、製品コード変更なし。

**M2次作業：** 既存route上の任意点を掴み直してanchorを変更した場合の再予約整合、Workerエラー・再予約中の再入力・キャンセル競合を検証する。


## 24. 2026-12-15追記：M2 No.318

既存routeを30tick進め、線上(260,130)を掴んで(260,170)へ移動。routeEditがsegment index0に点を挿入し、preview中は元route points・anchor・pivotを維持。prepareRouteDraftForCommit後もdetour点を保持し、requestGlobalMoveSchedule成功callbackでcommit。編集後worker/main軌道誤差1e-12px未満。Chromium 10/10 PASS。Worker通信だけFakeWorker、製品コード変更なし。

**M2次作業：** endpoint直接編集・pointercancel・再予約中の再入力／cancel競合を検証する。続いて実canvas pointer操作と実Worker通信を含む統合E2Eへ進む。


## 25. 2026-12-15追記：M2 No.319

既存route endpoint(400,130)を(420,120)へ編集。1回目はpointercancelでrouteEditだけを破棄し、元route・routeDraftを変更しない。2回目はendpoint編集をcommitし、worker/main軌道誤差4.01e-13px、anchor/pivot追従一致。Chromium 11/11 PASS。Worker通信だけFakeWorker、製品コード変更なし。

**M2次作業：** Worker応答待ちの再入力・速度変更再予約・cancelRouteDraft競合と、stale Worker responseの無効化を検証する。


## 26. 2026-12-15追記：M2 No.320

pending中に速度変更再予約するとrunning意図が失われる不具合を発見。requestGlobalMoveSchedule()冒頭で既存pending.wasRunningを退避し、新requestへ継承するよう修正。stale response、cancelRouteDraftによる既存route再予約、元からpausedの維持を確認。FakeWorker harness 9/9 PASS。製品修正commit `0133d8ac865a1fb01cb896c0274444b6a8fc3277`。

## 27. 2026-12-15追記：M2 No.321

worker.onerrorとWorker constructor failureの分岐をbranch-level Node harnessで検証。draftありでは既存schedule維持、draftなし／forceInvalidateではblocked＋全route停止、stale errorは無視。7/7 PASS。製品コード変更なし。Chromium/実Worker統合E2Eではない。

**M2次作業：** pending中のdraft再入力・commit/cancel競合を検証し、route予約中のrouteEdit開始抑止を実コードで確認。その後M1統合E2Eへ進む。


## 28. 2026-12-15追記：M2 No.322

routeEdit中に速度変更でdraftなしWorker予約を開始し、その応答待ち中にpointerupするとrouteDraftが作られる。その後Worker error／constructor failureがpending.draft=nullを参照して確定・取消ボタンをdisabledにし、新draftを操作不能にする不具合を発見。失敗時のボタン状態を最新routeDraftから導出するよう修正。Node harness 4/4 PASS。製品修正commit `d06cfe58c6a465e7bf55488504e4541f2b2d2bb3`。

**M2次作業：** routeEdit中の速度変更・pointercancel・pointerup順序、pending中の連続commit/cancelを検証。実canvas＋実WorkerのM1統合E2Eは未完了。


## 29. 2026-12-15追記：M2 No.323

routeEdit中の速度変更でdraftなし予約がpendingとなった場合のpointerup・commit・cancel・pointercancelを確認。pending中の二重commitはguardで抑止、先行予約完了後のcommitは可能、cancelはdraftを破棄して既存routeのみ再予約、pointercancelはdraft未生成。Node harness 4/4 PASS。製品コード変更なし。

**次工程：** 実HTMLの統合テストを再試行し、実canvas pointer event＋実Worker通信を確認。実行環境で難しい場合はM2の戦闘・陣形未検証項目へ戻る。


## 30. 2026-12-15追記：M3/M6 No.324

部隊敗走4/5区画、3/5区画の非即時敗走、2/3部隊敗走、残存兵力35%以下＋2部隊崩壊12秒、条件解消時のタイマー解除、時間切れスコア±5の境界を確認。Node harness 8/8 PASS。製品コード変更なし。固定条件の境界検証であり、実戦バランス・面白さの証明ではない。

**次工程：** 接触→押し戻し→圧力→乱れ→slot死亡→区画喪失→突破危険→敗走の連続因果と、危機表示の一致を検証する。


## 31. 2026-12-15追記：M5 No.325

supportUnitFor/supportUnitForAnySectionとsupportCutAI分岐を確認。Aの後方支援Bがいると敵XはBを戦略目標にし、Bが支援位置から離れる／敗走するとAへ戻る。Node branch-level harness 4/4 PASS。製品コード変更なし。実移動・再ターゲット時間は未検証。

**M5次作業：** 敵Xの目標変更後の連続移動軌道、支援効果切替、危機表示を同一tickで照合する。


## 32. 2026-12-15追記：M5 No.326

支援選択・敵目標切替・移動stepを検証。支援Bが存在すると敵XはBへ向かい、Bの支援接続が切れる／敗走するとAへ戻る方向へ移動する。Node branch-level harness 4/4 PASS。製品コード変更なし。実update(dt)全体、接触割り込み、AI判断周期は未検証。

**M5次作業：** supportCutAIを含む実update(dt)のAI判断周期、接触割り込み、支援効果と危機表示の同期を検証。


## 33. 2026-12-15追記：M5 No.327

buildAttackResolution()とsupportUnitFor()の式をNode harnessへ転記し、支援圧力倍率を比較。支援あり／なしの圧力比は0.55（45%減）。支援部隊の敗走・105px圏外で補正が解除され、対象区画HP0では攻撃圧力なし。Node 4/4 PASS。製品コード変更なし。実戦tick・全兵種交差・強弱評価は未完了。

**M5次作業：** 支援部隊の移動・接敵・敗走に伴う補正切替のタイミングと、複数攻撃者のcrowdFactorとの合成を検証。


## 34. 2026-12-15追記：M5 No.328

buildAttackResolution()で同一対象への攻撃者1〜4人を比較。1人時比で2人1.379倍、3人1.579倍、4人1.702倍となり、crowdFactorで線形増加を抑制。支援0.55倍は2人集中時にも乗算で適用。Node 4/4 PASS。製品コード変更なし。全兵種・側面・将軍網羅は未完了。

**M5次作業：** 支援切替の実tick同期と兵種／将軍マトリクスを検証。


## 35. 2026-12-15追記：M5 No.329

6兵種×プレイヤー将軍4×敵将軍4×敵難易度3＝288条件で支援圧力倍率を比較。全条件で支援あり／なしの圧力比0.55、最大誤差1.11e-16。Node 288/288 PASS。Friendly-fire blockerはnull stub。製品コード変更なし。

**M5次作業：** 支援切替の同一tick同期と、弓兵friendly fireとの複合条件を検証。


## 36. 2026-12-15追記：M5 No.330

弓兵の射線blockerと対象側支援を同時に検証。射線クリア時1.0、blockerあり0.35、blocker＋支援あり0.1925（0.35×0.55）。friendly-fire incident pressureは対象側支援の有無で変わらない。Node 4/4 PASS。製品コード変更なし。applyFriendlyFireDamage()のslot HP反映は未検証。

**M5次作業：** friendly-fire damageがblocker slotへ実際に反映され、区画HPと同期するか、blocker移動・死亡時の再判定を検証。


## 37. 2026-12-15追記：M5 No.331

applyFriendlyFireDamage/applySectionDamage/ensureSlotHealthを確認。射線を遮った味方Yの前衛slotが損傷し、区画HP・sections表示用HPがslot合計と一致。圧力・乱れも増加。blocker移動／敗走後はfriendlyFire判定解除。NaN damage拒否。Node 4/4 PASS。製品コード変更なし。実update(dt)同一tick連続は未検証。

**M5次作業：** 実update(dt)で弓兵射撃→blocker損傷→死亡→射線開通の連続tickを検証。


## 38. 2026-12-15追記：M5 No.332

固定位置で1/60秒tickを繰り返し、弓兵X→盾歩兵Aの射線を塞ぐ味方Y row0へfriendly-fire damageを適用。row0死亡まで11,575tick＝192.9秒。row1/2は射線8px外のためblockerなしとなり、Aへの圧力係数は0.35→1.0へ復帰。Node 1/1 PASS。製品コード変更なし。AI移動・複数射手・実update(dt)は未検証。

**M5次作業：** 複数弓兵が同じblockerを射撃した場合の死亡時間、blocker移動／死亡／別兵士への再選定を検証。


## 39. 2026-12-15追記：M5 No.333

1〜3射手で同一blockerへfriendly-fire損害を適用。row0死亡時間は1射手11,575tick（192.9秒）、2射手5,788tick（96.5秒）、3射手3,859tick（64.3秒）でほぼ射手数に反比例。Node 2/2 PASS。製品コード変更なし。同一tickの複数incident後のoverflowは未検証。

**M5次作業：** 同一tickで同じblocker slotが死亡した後の後続incidentが、射線外の後列へ誤射損害を移すかを検証。


## 40. 2026-12-15追記：M5 No.334

2射手が同じblocker row0を指す同一tickで、row0死亡後のstale incidentが射線8px外のrow1へoverflow損害を与える問題を再現。applyFriendlyFireDamage()でblocker slotの生存・所属を再確認し、damageを残HPでcap。死亡済みslotへのstale incidentを無視。Node 2/2 PASS。次tickでblocker消失・friendlyFire 0件・弓圧力0.35→1.0。製品修正commit `5479031676932ddae7ce1f5b13364d69049859cf`。

**M5次作業：** No.331〜333のfriendly-fire回帰を修正版で再実行し、通常攻撃damageへの非影響も確認。


## 41. 2026-12-15追記：M5 No.335

No.334修正の影響範囲を確認。通常applySectionDamage()はpreferred前衛slot死亡後に後列へoverflow（既存挙動維持）。friendly fire専用applyFriendlyFireDamage()はblocker slot残HPでcapし、死亡済みblockerのstale incidentを無視。後列HP・圧力・乱れに追加変化なし。Node 3/3 PASS。製品コード追加変更なし。

**M5次作業：** friendly fireのNo.331〜335回帰を集約し、支援／誤射の複合条件を閉じる。次にM1統合E2Eの実行環境を再試行。


## 42. 2026-12-15追記：M5 No.336

支援B離脱→C代替→C敗走の各状態でbuildAttackResolution()を再実行。支援圧力比は0.55→1.0→0.55→1.0。Node 4/4 PASS。supportPressureFactor()は攻撃解決時に支援状態を再評価。製品コード変更なし。実update(dt)・AI移動・表示同期は未検証。

**M5次作業：** supportCutAIの目標変更と支援圧力の切替が実update(dt)同tickで整合するか検証。


## 43. 2026-12-15追記：Chromium branch-level harness再実行

Playwright 1.57.0 + Chromium 144.0.7559.96でbranch-level harness 16 suite／343 assertionをpage.set_content実行。全suite PASS、pageerror 0件。No.321 Worker error／constructor failure専用ページは7/7 PASS。これは固定条件・関数分岐のChromium実行であり、integrated-simulator.html全体の実canvas／実Worker統合E2Eではない。M1統合E2Eは引き続き未完了。

**次工程：** 実HTMLをChromiumへ渡せる方法を整え、実canvas pointer event＋実Worker通信の統合E2Eを再試行する。


## 37. 2026-12-15追記：M5 No.331

friendly-fire slot内部テストをproduction sourceから抽出してNode実行。15/15 PASS。初回は14/15で、blocker slot HPによる事前capが余剰誤射ダメージを次rankへ渡さず消失させる不具合を検出。capを除去し、applySectionDamage()へ全量を渡すよう修正。誤射損害の区画HP・pressure・disorder同期も確認。Canvas/Worker/実ブラウザtickは未検証。

**M5次作業：** blockerが同一tick内に通常攻撃で倒された場合、または複数弓兵の射撃が同じblocker slotへ重なった場合にfriendly-fire損害が失われないかを検証。


## 38. 2026-12-15追記：M5 No.332

同一tick内に通常攻撃または先行射撃でblocker slotが死亡すると、後続friendly-fire eventが即returnで消失する問題を修正。formationSlots membership guardは維持しつつ、死亡slot IDをpreferredにapplySectionDamage()へ渡して残存rankへoverflow。複数射撃も同じ処理で累積。production source extraction harness 17/17 PASS。実AI／Worker E2Eは未検証。

**M5次作業：** applyAttackResolutions()全体で通常攻撃とfriendlyFireの同時ダメージ順序、複数blocker／複数区画／複数弓兵イベントの組合せを検証。


## 39. 2026-12-15追記：M5 No.332追加検証

applyAttackResolutions()全体の実際の順序を使い、通常攻撃でblocker slotが死亡した後にfriendlyFireを適用するケースを追加。次rankへ損害が引き継がれることを確認し、Node 18/18 PASS。テスト関数は実製品ソースから抽出。Canvas/Worker E2Eは未検証。


## 40. 2026-12-15追記：M5 No.333

複数部隊が同じ射線上にいる場合の最前blocker選択と、撃破後の次回判定での後方部隊への切替を確認。同一対象の複数区画で別々のblocker slotを特定できることも確認。production source extraction harness 20/20 PASS。製品コード変更なし。実AI移動／Canvas/Worker E2Eは未検証。

**M5次作業：** 複数弓兵が同じblocker slotを共有する条件で、攻撃順反転後のHP・slot座標が一致するかを検証し、射線変化・移動・再形成を統合する。


## 41. 2026-12-15追記：M5 No.334

同じblocker slotへ向かうfriendlyFire eventを圧力10／6で2件用意し、applyAttackResolutions()へ渡す順序を反転。blocker slot HP0、次rank HP8.12、sectionPressure1.8、sectionDisorder1.296が許容誤差内で一致。Node 21/21 PASS。製品コード変更なし。

**M5次作業：** 異なるblocker unit／異なるsectionが同一tickに混在する場合と、resolveCombatTick()の両陣営batch反転で実buildAttackResolution()を含む状態一致を検証。


## 44. 2026-12-15追記：操作改善・陣形スタンプ

新仕様 [マウス描画補助・陣形スタンプ](../design/mouse-drawing-and-formation-stamps.md) を追加。移動経路と陣形ラインに共通して、通常ドラッグ＝自由線、Shift＋ドラッグ＝直線、Ctrl＋クリック＝複数節点の折れ線を導入する。折れ線はダブルクリック／Enter確定、Esc／pointercancel取消。陣形には四角・楔・円のスタンプを追加し、ホイール拡縮・辺ハンドルの縦横独立変形・角ハンドルの比率維持変形を行う。スタンプは既存のformation layout計算に渡す編集可能な下書きとする。

**実装順：** 共通入力状態機械→移動のShift/Ctrl操作→陣形のShift/Ctrl操作→スタンプ生成→サイズ調整→ブラウザ操作E2E。現在は仕様確定段階で、製品コード変更・操作E2Eは未実施。既存routeDraft／formationPreviewの確定・取消フローを再利用し、pending競合と既存ホイール速度操作への影響を回帰確認する。


## 45. 2026-12-15追記：M1操作改善 No.337

Shift直線、Ctrl複数節点折れ線（ダブルクリック／Enter確定、Esc／pointercancel取消）、四角・楔・円スタンプ、ホイール拡縮、辺／角8ハンドルをintegrated-simulator.htmlへ初期実装。スタンプ生成・拡縮・ハンドル数・入力配線のproduction-helper extraction harness 6/6 PASS。製品コードcommit `436c5c5aa31de005708159f02de5f3e1056e8198`（楔ループ修正 `c88aea5b63349d002f667303cec423b512ac861d`、折れ線確定挙動 `1cd1c479aa0e89a5331f6681cfb442c284cb68ae`、初期実装 `09cfab88acdb97c10f88995b562bf51cc2d58948`）。

**残作業：** 実canvas pointer eventによるChromium E2E、配置slot分布、辺ハンドル／ホイール／既存routeEdit・globalMovePending競合の確認。6/6は局所関数・入力配線テストであり、実ブラウザ操作の完了を意味しない。


## 46. 2026-12-15追記：No.337実装補正

Ctrl折れ線は非Ctrlクリックで途中確定しないよう変更し、ダブルクリック／Enterだけを確定操作に統一。Shift直線は描画中に一度有効化するとpointerupまで維持。スタンプボタン押下でサイズ変更モードへ移行し、ホイール拡縮・8ハンドルを即時使用可能にした。楔スタンプの反復変数をletへ修正。追加の関数構文10/10、動作・静的結線チェック9/9 PASS。最新製品commit `fa8c6b7e1418c2ad8754835dfd2d1afbf4c1e52c`。実ブラウザE2Eは未完了。


## 47. 2026-12-15追記：No.337競合ガード補正

Ctrl移動折れ線の開始・追加は既存routeDraftがある場合に拒否し、確定前指示を上書きしない。陣形ライン追加は既存formationPreview.linesを基準にし、編集中のプレビューを失わない。pointercancelはroute／formation両折れ線下書きを破棄。No.337統合チェック9/9 PASS。最新製品commit `a4f39173e1e6628bd3056ec22874d3c633885a25`。


## 48. 2026-12-15追記：No.337検証実行環境の表記訂正

No.337の9/9はfunctions.execのV8実行環境で実製品関数を抽出して実行した局所ハーネス結果であり、Node.jsプロセスでtestファイルを実行した結果ではない。Node用テストファイルは作成済み・構文検査済みだが、このターンではNode実行していない。実ブラウザE2Eも未完了。前項の「Node harness」表記はこの記録で訂正する。


## 49. 2026-12-15追記：No.338 陣形操作pointercancel復元

No.337の陣形追加ライン・既存ライン編集・サイズ変更でpointercancelが起きた際、操作開始前から存在したformationPreviewまで破棄される問題を修正。各ドラッグにoriginalLines／hadPreviewを保持し、pointercancel時は既存プレビューを復元、元プレビューがなければ今回のプレビューのみ取消。Ctrl折れ線分岐より前に再編中ガードを移動。production-source静的ハーネス7/7＋抽出関数動作ハーネス4/4 PASS。製品commit `700dce563e4c5ce8af6981863036c71a378b01d3`。

**残作業：** Chromium実canvas E2Eで既存プレビューあり／なしのpointercancel、Shift直線、Ctrl折れ線、スタンプslot分布、routeDraft／globalMovePending競合を確認。人間による初見プレイテストは引き続きスキップ。


## 50. 2026-12-15追記：No.339 統合シミュレーター構文修正

integrated-simulator.htmlのscript全体が`SyntaxError: Unexpected token ')'`で構文コンパイルできない問題を切り分け。runSlotHealthTests()の末尾に閉じ括弧が1つ不足していたため追加。単体関数と186,379 bytesのscript全体をfunctions.exec V8で構文コンパイルし2/2 PASS。製品commit `61463357ac28114772c10cac061774771f1fb93c`。

**残作業：** 実ブラウザで初期化・DOM・Worker・canvas pointer eventを確認し、No.337/338の操作E2Eを実施。構文PASSだけでブラウザE2E完了とは扱わない。


## 51. 2026-12-15追記：No.340 陣形スタンプ幾何ヘルパー検証

integrated-simulator.htmlのproduction関数を抽出して、四角／楔／円スタンプの形状、中心維持拡縮、折れ線segment選択を確認。5/5 PASS。これは幾何データの局所ハーネスであり、canvas実描画・兵士slot配置・実ブラウザE2Eの成功を意味しない。

**残作業：** Chromium実画面でスタンプ適用後の兵士slot分布、8ハンドル操作、Shift直線／Ctrl折れ線、プリセット保存・再読込を確認。No.337〜340の操作フローを通したE2Eが必要。


## 52. 2026-12-15追記：No.341 円形陣形スタンプの兵士重複修正

実配置計算で円形スタンプの閉ループ始点・終点が同じ位置に割り当てられ、複数区画が重複する問題を確認。閉ループ群はリング数で区画を均等配分し、複数区画の位置をj/nでサンプリング。楔の広がりを20%増やし、円形は正円化して半径比を0.5/0.28/0.06へ変更。角度0°／45°×生存区画1〜5×3スタンプの30ケースをproduction関数抽出ハーネスで検証し、全ケースで配置invalid 0。製品commit `80e46b988bbb34194527e167e82636ad93f66523`。

**残作業：** canvas実描画、マウス操作から配置確定までの実ブラウザ確認、画面端clampによる形状変形の確認。実ブラウザE2Eは未完了。


## 53. 2026-12-15追記：No.342 陣形プリセット保存の整合性

プリセット保存時、localStorageへの書き込み前にメモリ配列へ追加していたため、容量エラーで未保存データが残る可能性を修正。保存候補を先に永続化し、成功後にメモリへ反映。保存／呼び出しの座標復元・別位置／角度への再配置・不正データ拒否・保存失敗時の状態維持をproduction関数抽出ハーネスで5/5 PASS。製品commit `73546488f77ef27fc570c42591d0dfe8ae8c4c9d`。

**残作業：** 実ブラウザで保存UI、選択UI、呼び出し、ページ再読込後の永続化を確認。プリセット呼び出しから配置確定／取消までを一連で確認。


## 54. 2026-12-15追記：No.343 画面端での陣形拡縮

拡縮後に各点を個別clampしていたため画面端で形状が歪む問題を修正。外接範囲から収まる最大倍率を先に求め、wheelと8方向ハンドルで中心・形状を保ったまま境界で止める。抽出production関数ハーネス4/4 PASS。製品commit `85939257bc2a1981a175578bb47612b7992b7adc`。

**残作業：** 実ブラウザでcanvas表示、8方向すべてのハンドル、4辺・4隅でのpointer操作を確認。実ブラウザE2Eは未完了。


## 55. 2026-12-15追記：No.344 8方向すべての陣形リサイズ境界検証

No.343の代表ケースを拡張し、四隅4方向・四辺4方向の全8ハンドルを画面外へドラッグする条件を追加。製品のformationCorners／formationPointerMoveを抽出したfunctions.exec V8ハーネスで8/8 PASS。四隅は縦横比維持、辺は対象軸のみ変更し、全点が800×600内に収まることを確認。製品コード変更なし。Node.jsテストファイルは追加したが、このターンではNode実行していない。

**残作業：** 実ブラウザCanvasで8ハンドルのヒット領域・視認性・pointer操作を確認。小さい陣形／細長い陣形／画面いっぱいの陣形、リサイズ後のslot配置も確認する。


## 56. 2026-12-15追記：No.345 特殊形状・境界条件での陣形リサイズ

小さい／横長で薄い／縦長で細い／左上・右下境界付近／画面いっぱいの陣形を検証。角ハンドルのX/Y倍率を個別に境界制限すると縦横比が崩れるケースを発見。角はX/Y両方の許容倍率の小さい方を共通倍率として使うよう修正し、辺ハンドルの片軸変更は維持。production関数抽出ハーネス8/8 PASS、inline script全体構文コンパイルPASS。製品commit `cdc5b11744eb5d3c2eda9bb9578d84687157796e`。

**残作業：** 実ブラウザCanvasでpointer操作、ハンドル視認性・ヒット領域、slot再配置と戦闘中の陣形効果を確認する。テストファイルは作成済みだがNode.js実行・ブラウザE2Eは未実施。


## 57. 2026-12-15追記：No.346 描画ショートカットと入力フォーカスの競合

Enter／Escapeの折れ線ショートカットがdocument全体で処理され、プリセット名入力欄・選択欄・ボタン等にフォーカス中でも陣形／移動折れ線を確定・取消する問題を修正。input／textarea／select／button／contenteditable内ではショートカット処理をreturnする。production source audit 9/9、抽出keydown handlerの入力欄・ボタン抑止／canvas側Enter確定の局所確認3/3 PASS。inline script全体のV8構文コンパイルPASS。製品commit `b5c8f625129ceb96925daf38d780c055419868da`。

**次工程：** No.347で陣形描画→スタンプ／折れ線編集→サイズ調整→配置確定→プリセット保存／呼び出しを連続実行し、routeDraft／globalMovePendingとの相互排他も検証する。実ブラウザCanvas E2Eは未完了。


## 58. 2026-12-15追記：No.347 陣形ドラフト・プレビュー・プリセットの競合

Ctrl折れ線ドラフト中に「プレビュー取消」を押してもドラフトが残り、Enterで後から復活する問題を修正。取消時にformationDrag／formationPolylineDraft／formationPreviewをまとめて破棄。ドラフト中の配置確定は拒否し、正常なプリセット呼び出しは検証後にドラフトを置換、不正データでは既存ドラフトを維持。production関数抽出ハーネス3/3 PASS、inline script全体のV8構文コンパイルPASS。製品commit `ae5b7ec6cf1acebc020bccedb012639457220922`。

**次工程：** No.348で選択部隊変更・再編中・globalMovePending状態と陣形編集ドラフトの相互排他を検証。実ブラウザCanvas E2Eは未完了。


## 59. 2026-12-15追記：No.348 移動指示予約中の陣形確定ガード

globalMovePending中はCanvas pointerdownを拒否していたが、既存formationPreviewの配置確定ボタンは押せたため、Worker予約中にslot座標が変更される可能性を修正。confirmFormationPreview()にもglobalMovePending guardを追加。production関数抽出ハーネス／ソース監査3/3 PASS、inline script全体のV8構文コンパイルPASS。製品commit `4c4a948e567ebbfc5b8c842e54be09c8ad24287c`。

**次工程：** No.349で陣形編集と移動中／再編中の操作可否をまとめて監査し、UI操作可否と内部ガードの不整合、状態遷移後の古いプレビュー残存を確認する。Worker実通信・実ブラウザE2Eは未完了。


## 60. 2026-12-15追記：No.349 戦闘中再編と陣形編集ロック

formationPointerDown()は再編中を拒否していたが、スタンプ／プリセット経由のpreviewFormationLines()と、プレビュー後に再編が始まった場合のconfirmFormationPreview()に同じガードがなかった。両関数でreformState.activeを確認し、再編中のプレビュー生成・配置確定を拒否。production関数抽出ハーネス／source audit 3/3 PASS、inline script全体のV8構文コンパイルPASS。製品commit `95b1595b8977b5dd14b2aa1d0e93ed12d95d820e`。

**次工程：** No.350でrouteDraft・formationPreview・polylineDraftの残留を、モード切替／部隊切替／リセット／Worker pendingごとに状態遷移表で検証する。実ブラウザE2Eは未完了。


## 61. 2026-12-15追記：No.350 部隊切替時の描画ドラフト残留

移動Ctrl折れ線の途中で選択部隊を変更するとroutePolylineDraftが残り、以降の節点が旧部隊の経路へ追加される可能性を修正。選択ハンドラでroutePolylineDraft／routeEdit／dragを破棄し、cancelFormationPreview()で陣形側のformationDrag／formationPolylineDraft／formationPreviewも破棄。production callback extraction harness・source audit 3/3 PASS、inline script全体のV8構文コンパイルPASS。製品commit `5e5dfc309d542f86f147c48adbcd4b2f1008eb38`。

**次工程：** No.351でCtrl折れ線の開始部隊IDと現在選択部隊IDの整合を開始・節点追加・確定の各段階で検証する。実ブラウザE2Eは未完了。


## 62. 2026-12-15追記：No.351 Ctrl折れ線の開始部隊バインド

陣形折れ線にunitIdを保持し、確定時に現在選択中の味方・未敗走部隊と一致するか検証。移動折れ線も節点追加前と確定時にunitオブジェクトの同一性・選択部隊ID・所属・敗走状態を確認し、不一致ドラフトは破棄。production function extraction harness 2/2、source audit 4/4 PASS、inline script全体のV8構文コンパイルPASS。製品commit `2b78ceb6ff92df647cfb96023154961f7b7b0525`。

**次工程：** No.352で陣形／移動のモード切替、再生開始、スタンプ、プリセット呼び出し時のdraftとpreviewの扱いを検証し、操作途中の状態が残留しないことを確認する。実ブラウザE2Eは未完了。


## 63. 2026-12-15追記：No.352 移動経路編集中の陣形プリセット呼び出し競合

移動経路のrouteDraft／routePolylineDraft／routeEdit／drag／globalMovePending中に陣形プリセットを呼び出せたため、loadFormationPreset()の先頭でこれらの状態を検査し、競合時は既存移動操作を保持したまま呼び出しを拒否。production function extraction harnessでrouteDraft・routePolylineDraft両ケースPASS、source audit 3/3 PASS、inline script全体のV8構文コンパイルPASS。製品commit `52048fabd97800f88930939068277ef4bb7b2518`。

**次工程：** No.353でスタンプ・プリセット・手描きラインの陣形編集ロック（再編中／移動予約中／未確定移動経路）を共通観点で監査する。実ブラウザE2Eは未完了。


## 64. 2026-12-15追記：No.353 陣形編集モード／スタンプの共通ロック

陣形編集モード切替時にrouteDraftを暗黙取消していた挙動をやめ、routeDraft／routePolylineDraft／routeEdit／drag／globalMovePending中は編集モード切替を拒否。選択部隊が戦闘中再編中の場合も拒否。createFormationStamp()自体にも移動経路状態・reformState.activeのガードを追加し、UI経由以外でも保護。production function extraction harness 4/4、source audit 4/4 PASS、inline script全体のV8構文コンパイルPASS。製品commit `c638472150b230a8b6bf0fd238c919e4d378e059`。

**次工程：** No.354で手描き／Ctrl折れ線／スタンプ／プリセットの編集ロックと選択部隊・プレビュー残留を最終統合監査する。実ブラウザE2Eは未完了。


## No.354 — 陣形プレビューの状態・部隊所有者の統合ガード

**状態：実装・局所検証完了／ブラウザE2E未完了。** previewFormationLines()とconfirmFormationPreview()に移動ドラフト・経路編集・globalMovePendingの共通ガードを追加。プレビュー作成元unitIdを保持し、確定時の選択部隊と照合する。再編中／配置invalid／未確定折れ線の既存ガードは維持。検証記録： [354-formation-preview-state-and-owner-guard.md](./354-formation-preview-state-and-owner-guard.md)。

**次工程：** No.355で操作全体を統合したブラウザ実行環境を整備し、実canvas pointer操作、プレビュー確定／取消、プリセット永続化、Worker予約競合を一連で確認する。人間による初見プレイテストは対象外。


## No.355 — ブラウザ統合テスト実行環境

**状態：実行スクリプト・手順追加／Chromium実行待ち。** Playwrightで統合HTMLをHTTP配信し、スタンプ・プリセット・実CanvasのCtrl折れ線／Shift直線を検査するローカルE2E入口を追加。GitHub Actionsは不要。ブラウザ実行済みとは扱わない。記録：[355-browser-integration-harness.md](./355-browser-integration-harness.md)。

**次工程：** No.356でローカルChromium実行結果を取得し、実際の操作・Worker通信・予約競合を確認。人間による初見プレイテストは引き続き別枠。


## 65. 2026-12-15追記：No.356 ブラウザ統合ハーネスの検証強化

No.355のPlaywrightシナリオを製品HTMLと照合し、テストAPI・プリセット保存キー・保存後の選択動作が一致することを確認。Ctrl折れ線は確定後のformationPointCount、Shift直線はShiftキーをpointerdown〜pointerupまで保持した上で確定後のformationLineCountを検証するよう更新。プリセットselectの自動選択もassertへ追加。ハーネス・ソース整合性監査完了。Chromium実行ファイルとPython Playwrightは環境にあるが、GitHubへのネットワーク接続がなく対象HTMLをローカル配置できないため実ブラウザE2Eは未実行。記録：[No.356](./356-browser-harness-strengthening.md)。

**次工程：** No.357でローカル実行可能な環境からChromium E2Eを実行し、失敗を修正。その後、移動経路操作・陣形編集との相互排他・Worker予約競合へ範囲を広げる。人間による初見プレイテストは対象外。


## 66. 2026-12-15追記：No.357 移動描画と陣形編集ロックのブラウザシナリオ

移動Ctrl折れ線の実Canvas開始・節点追加・Enter確定、移動routeDraft中の陣形スタンプ拒否、部隊切替時の未確定移動折れ線破棄、移動Shiftドラッグのプレビュー生成・取消をPlaywrightシナリオへ追加。ブラウザテストAPIに移動折れ線ドラフトの読み取り関数を追加。製品HTML inline script／テストスクリプト構文PASS、ソース結線監査5/5。Chromium実行バイナリとPython Playwrightは存在するが、GitHub上のリポジトリ一式を実行コンテナへ配置できずブラウザE2Eは未実施。詳細：[No.357](./357-movement-drawing-and-formation-lock-browser-tests.md)。

**次工程：** No.358でWorker予約中の陣形確定拒否・予約完了後の復帰・古い応答の破棄を検査する。実行環境へのリポジトリ配置を先に解決し、実Worker通信まで通す。人間による初見プレイテストは対象外。


## 2026-12-15追記：No.358 移動予約Workerと陣形確定・古い応答の競合

現行製品コードのpending中陣形確定ガード、Worker onerror、task ID照合を監査。新たな製品ロジック変更は不要と判断し、ブラウザハーネス向け読み取り専用APIとPlaywrightシナリオを追加。シナリオは、移動予約中の陣形確定拒否／プレビュー保持、予約成功後のdraft確定、上書きでterminateされた旧Workerの遅延応答が新pendingを変更しないことを検査する。inline scriptとPlaywrightハーネスの構文コンパイルPASS、ソース結線監査PASS。実Chromium・実Worker E2Eは未実施。詳細：[No.358](./358-movement-worker-formation-commit-stale-response.md)。

**次工程：** No.359で予約キャンセル／上書き／再予約／速度変更時のpendingと既存経路保持契約を静的状態遷移監査する。実ブラウザ実行は別途継続。


## 2026-12-15追記：No.359 経路なし再予約による古いpending残留の修正

requestGlobalMoveSchedule()が既存Workerを停止・task ID更新した後、入力経路なしで早期returnするとglobalMovePendingが残る問題を修正。古いpendingを先に解除し、経路なし時はrouteDraftを保持して確定／取消ボタンを復元、以前の再生状態も復元する。製品関数抽出ハーネス1/1 PASS、inline script／Playwrightハーネス構文コンパイルPASS。ブラウザテストへ空経路再予約ケースを追加。実Chromium／実Worker E2Eは未実施。詳細：[No.359](./359-empty-movement-reschedule-pending-cleanup.md)。

**次工程：** No.360で予約キャンセル・再予約・速度変更・兵種／将軍変更時のdraft・既存経路保持契約を状態遷移表で監査する。


## 2026-12-15追記：No.360 移動予約状態遷移監査

routeDraft取消のpending有無・既存route有無3状態を実関数抽出ハーネスで検証。Worker停止、pending／draft解除、ボタン状態、再生復帰、既存route再予約を確認。moveSpeed／turnSpeed／troopType／playerGeneral変更時はpending中のdraftを引き継いで再予約することをsource audit。統合HTMLとPlaywrightハーネス構文PASS。実Canvasでpending取消→再生復帰するシナリオを追加。実Chromium／実Worker E2Eは未実施。詳細：[No.360](./360-movement-reservation-state-transition-audit.md)。

**次工程：** No.361でWorker成功／no-safe-order／onerrorと、pending中の連続キャンセル・再予約・パラメータ変更の結果整合性を検証する。


## 2026-12-15追記：No.361 移動Workerの失敗・エラー・古いエラー応答

fake Workerにfail()を追加し、候補draftのno-safe-order時に既存scheduleを維持すること、候補draftのWorker onerrorでも既存scheduleとdraftを維持すること、古いWorkerの遅延onerrorが最新pendingを解除しないことをPlaywrightハーネスに追加。製品HTML／Worker／ハーネス構文コンパイルPASS、source audit PASS。製品ロジックの追加変更は不要と判断。実Chromium／実Worker E2Eは未実施。詳細：[No.361](./361-movement-worker-failure-and-stale-error-integrity.md)。

**次工程：** No.362でforceInvalidate有無による成功・失敗・エラー時の安全停止と既存指示維持の差を重点監査する。


## 2026-12-15追記：No.362 forceInvalidate時の安全停止契約

通常候補draftのno-safe-order／Worker onerrorでは既存scheduleを維持する一方、forceInvalidate=trueの再予約失敗では既存routeを安全停止する契約を確認。forceInvalidateのno-safe-order、Worker onerror、Worker constructor例外の3ケースをPlaywrightハーネスに追加。統合HTML／Worker／ハーネス構文PASS、source audit PASS。実Chromium／実Worker E2Eは未実施。詳細：[No.362](./362-force-invalidate-safe-stop-contract.md)。

**次工程：** No.363でパラメータ変更後のWorker入力反映と旧予約データの非継承を監査する。


## 2026-12-15追記：No.363 移動再予約時のWorker入力・旧schedule非継承

速度・旋回速度・兵種・将軍の変更後、buildGlobalMoveInput()が最新値を各unitのmoveSpeed／turnSpeed／moveMod／turnModへ反映し、Workerが補正値を移動／旋回計算へ使うことを監査。pending中の連続変更では旧Workerをterminateしtask IDを更新。前回scheduleのdelays／durations／endはWorker入力へ渡さず、新Worker成功応答でglobalMoveSchedule全体を置換する。連続4変更と新旧schedule値の差をPlaywrightハーネスへ追加。HTML／ハーネス構文コンパイルPASS、source audit 5/5。実Chromium／実Worker E2Eは未実施。詳細：[No.363](./363-movement-reservation-worker-input-integrity.md)。

**次工程：** No.364で、予約成功後の実移動進行がWorkerの計画値（遅延・所要時間・最終位置）と一致するか、実時間更新側のschedule消費を監査する。

## 2026-12-15追記：No.364 Worker予測と実移動進行の時間整合性

WorkerのsimulateRouteと製品moveBlueが、1/60秒刻みで旋回・直進・settlingを同じ順序で処理することを監査。globalStartAtのdelay判定もWorkerのdelay適用と対応。全route消滅時にactive=falseだけでstatus='scheduled'が残る不備を修正し、status='complete'／completedAt／「移動完了」表示を設定。実Workerで予約し、実moveBlue完了時間とWorker予測durationを1tick以内で比較するブラウザシナリオを追加。製品HTML／ハーネス構文PASS。実Chromium E2Eは未実施。詳細：[No.364](./364-worker-live-movement-timing-parity.md)。

**次工程：** No.365で複数部隊が異なるdelayで出発するケースを実移動とWorker予測で照合し、schedule.endが最後の部隊の完了時刻を正しく表すか、途中の敗走・route再予約時に完了状態が誤判定されないかを検証する。


## 2026-12-15追記：No.365 複数部隊の移動予約・敗走再予約

[No.365記録](365-multi-unit-movement-reservation-integrity.md)：2部隊の交差経路について、異なる出発遅延・各所要時間・最終到着時刻（schedule.end＝max(delay＋duration)）を確認する実Workerシナリオを追加。移動中に1部隊が敗走した場合はその部隊のrouteを除外して残存部隊だけを再予約し、全経路が敗走で無効化された場合に「移動完了」と誤判定しないことを検査。製品ロジック変更なし。HTML／Worker／Playwrightハーネス構文とV8 Worker関数実行を確認。実Chromium E2Eは未実施。


## 2026-12-15追記：No.366 移動予約中の状態変化・再予約重複

[No.366記録](366-movement-pending-state-change-deduplication.md)：Worker予約時にA/B/Cの敗走状態と経路有無をスナップショット化。pending中は同一状態での再予約を抑止し、別の状態変化が起きた場合のみ旧Workerを無効化して再予約。成功応答／Workerエラー到着時にも予約時スナップショットと現在状態を照合し、古い状態に基づく結果を採用せず最新状態で再予約する。未確定draftは所有部隊が有効なら引き継ぎ、所有部隊が敗走済みなら破棄する。Playwrightケースに連続状態変化、pending task維持、古い成功応答・古いエラー応答の検証を追加。HTML／Worker／Playwrightハーネス構文PASS、ソース監査6項目PASS。実Chromium E2E未実施。


## 2026-12-15追記：No.367 移動完了と敗走による経路消失の区別

[No.367記録](367-movement-completion-vs-rout.md)：予約対象部隊のrouteがnullになった時、routeの有無だけで完了判定すると、敗走と同時に経路が消えたケースを正常到着と誤認する可能性がある。全予約対象のroutedFlags差分を先に検査し、状態変化があれば最新状態で再予約。その後、非敗走部隊の経路がすべて自然消滅した場合だけcompleteとする。敗走経路消失／正常完了の両ケースをPlaywrightハーネスに追加。HTML／Worker／ハーネス構文PASS、ソース監査4項目PASS。実Chromium E2E未実施。


## 2026-12-15追記：No.368 完了後の新規移動予約とschedule残留

[No.368記録](368-fresh-movement-schedule-after-completion.md)：A/Bの移動予約を自然完了させた後、A単独・続けてB単独の新規予約を行う回帰ケースをPlaywrightハーネスへ追加。新予約でstatus／routeIds／delays／durations／endが新しいWorker応答から作り直され、前回のcompletedAt／interruptedAtが残らないこと、空経路要求でscheduleがnullへ解除されることを検査する。現行requestGlobalMoveSchedule()は成功時にschedule全体を新規オブジェクトで置換し、経路なし時はscheduleを解除するため製品コード変更は不要と判断。HTML inline script／Worker構文PASS、source audit PASS。実Chromium E2E未実施。


## 2026-12-15追記：No.369 移動予約の一時停止・正常完了・敗走中断の区別

[No.369記録](369-movement-pause-completion-rout-interruption.md)：手動一時停止ではactiveな移動予約を維持し、戦闘中再編開始では従来どおり予約を解除することを確認。敗走で予約対象の全経路が失われた場合、従来はscheduleをnullへ消して中断状態を残さなかったため、`status='interrupted'`／`interruptedAt`／理由を記録し「移動予約中断」と表示するよう修正。正常完了のcomplete／completedAtとは分離。Playwrightケース追加。HTML／Worker／ハーネス構文PASS、source audit 6/6 PASS。実Chromium E2E未実施。


## 2026-12-15追記：No.370 複数部隊移動中の部分敗走と残存部隊の再予約

[No.370記録](370-partial-rout-survivor-replanning.md)：A/Bの複数部隊予約中にAだけが敗走した場合、routedFlags差分から再予約へ進み、Worker入力には残存Bのrouteだけが有効に渡されることをPlaywright回帰ケースへ追加。新Worker成功後はrouteIds／order／delays／durations／endを再構築し、Aの部分敗走ではscheduleを中断扱いにせず、Bの自然到着でcompleteとする。現行製品コードの追加修正は不要と判断。HTML inline script／Worker／Playwrightハーネス構文PASS。実Chromium／実Worker E2E未実施。

**次工程：** No.371で部分敗走の再予約中に残存部隊も敗走する、または残存部隊の経路が手動解除されるケースを検査し、古いWorker応答を含めて中断・解除・正常完了の状態が混線しないことを確認する。


## 2026-12-16追記：No.371 部分敗走後の再予約競合と経路手動解除

[No.371記録](371-partial-rout-stale-replan-and-manual-route-removal.md)：A敗走後のB再予約pending中にBも敗走するケースを追加し、古いWorker応答が採用されず、全対象敗走で中断となることを検査。さらに、route=nullだけで正常完了としていた判定を修正。moveBlue()が実際に最終旋回を終えた場合だけrouteCompletedAtを記録し、新予約時にマーカーをリセット。手動route解除はroute-removedとして中断表示し、敗走中断と理由を区別する。HTML／Worker／Playwright構文PASS、ソース監査8項目PASS。実Chromium／実Worker E2E未実施。

**次工程：** No.372でrouteCompletedAtの保存・シナリオ読込・リセット・新規指示時初期化を監査し、過去の到着マーカーが別試合や新経路に漏れないことを確認。


## 2026-12-16追記：No.372 到着マーカーの試合境界・シナリオ保存監査

[No.372記録](372-route-completion-marker-lifecycle.md)：`routeCompletedAt` をシナリオ保存対象から除外し、読込・リセット時に `null` へ初期化。新規予約成功時のマーカークリア、過去マーカーを持つ部隊の新規経路手動解除、保存JSONへの非混入、読込後の初期化、リセット後の全ユニット初期化を回帰テストへ追加。HTML inline script／3 Worker／Playwrightハーネス構文PASS、ソース監査8/8。実Chromium／実Worker E2E未実施。

**次工程：** No.373で自然到着直後の即時再予約、同一elapsed内の複数予約、読込後の時間巻き戻しに対し、古い `routeCompletedAt` が新scheduleの完了条件を満たさないことを検証する。


## 2026-12-16追記：No.373 同一時刻の再予約・シナリオ時間巻き戻し監査

[No.373記録](373-same-tick-reservation-and-scenario-time-rewind.md)：同一elapsed時刻での再予約時に旧到着マーカーがクリアされ、手動経路解除が正常完了にならないことを回帰テスト化。さらにシナリオ読込による時間巻き戻し時、pending Workerを停止・無効化し、古い成功応答でscheduleが復活しないことを追加検査。製品コード変更なし。HTML／3 Worker／Playwrightハーネス構文PASS、ソース監査8/8。実Chromium／実Worker E2E未実施。

**次工程：** No.374で予約中の経路再編集・置換に対し、旧経路の到着マーカーや旧Worker応答が新経路へ漏れないことを監査する。


## 2026-12-16追記：No.374 移動予約中の経路再編集・置換

[No.374記録](374-route-edit-during-pending-reservation.md)：pending中のCanvas経路編集を一律拒否していたpointerdownガードを除去し、既存経路を編集できるよう修正。routeDraft確定時はpendingの旧Workerをterminateしてtask IDを更新し、新経路で再予約する。到着マーカーは編集プレビュー中は保持し、確定時点でnullへ戻す。Playwrightハーネスに実Canvas編集、旧Workerの遅延成功／失敗、最新Workerによるroute確定、編集取消後の旧経路再予約を追加。HTML inline script／Worker／Playwrightハーネス構文PASS。実Chromium／実Worker E2E未実施。

**次工程：** No.376で、pending中の経路編集に対する画面リサイズ・速度変更・一時停止／再開の競合を監査し、route座標と予約Worker入力が同じ最新状態を参照するか確認する。


## 2026-12-16追記：No.375 経路編集取消・部隊切替と予約状態の整合性

[No.375記録](375-route-edit-cancel-and-unit-switch.md)：予約中の経路編集でpointercancelが発生した場合、編集途中のdraftだけを破棄し、確定済みrouteと有効なWorker予約を維持することを実Canvasテストへ追加。Aの経路編集draft確定後にBへ部隊切替した場合は、Aのdraftを破棄し、旧Workerを無効化してAの確定済みrouteだけを新task IDで再予約するケースを追加。現行製品コードで契約を満たすため製品変更なし。HTML／Worker／Playwrightハーネス構文PASS、ソース監査PASS。実Chromium／実Worker E2E未実施。

**次工程：** No.376で、pending中の経路編集に対する画面リサイズ・速度変更・一時停止／再開の競合を監査し、route座標と予約Worker入力が同じ最新状態を参照するか確認する。


## 2026-12-16追記：No.376 リサイズ・速度変更・一時停止と移動予約Workerの競合

[No.376記録](376-resize-speed-pause-pending-reservation.md)：Canvasリサイズ時の座標同比率変換、旧Worker停止、変換後routeでの再予約を確認。移動速度／旋回速度の変更確定では旧Workerを無効化し、最新値で再予約する。pending中は手動再開を拒否し、予約開始前のrunning状態をWorker完了後に復元する。Playwrightハーネスへリサイズ／連続速度変更／pause-resumeの3ケースを追加。HTML inline script／Worker／ハーネス構文PASS。実Chromium／実Worker E2E未実施。

**次工程：** No.377で、pending中の敗走・route消失とリサイズ／速度変更が重なった場合の再予約優先順位、draft所有者の維持、旧Worker応答の破棄を統合監査する。


## 2026-12-16追記：No.377 敗走・経路消失と再予約／リサイズの競合

[No.377記録](377-rout-route-removal-resize-draft-owner-race.md)：pending中のdraft ownerが敗走した後のresizeで、draft routeを敗走部隊へ再付与し得る経路を修正。requestGlobalMoveSchedule入口でdraft ownerを検証し、無効draftを破棄して残存部隊だけを再予約する。敗走と手動route解除が混在する場合の中断理由も、全対象が敗走した場合だけrout、それ以外はroute-removedとなるよう修正。回帰テスト2件追加。HTML inline script／Worker／Playwrightハーネス構文PASS、ソース監査11/11。実Chromium／実Worker E2E未実施。

**次工程：** No.380で、draft予約の失敗・キャンセル・Worker生成例外が、シナリオ読込／リセット直後の新しい状態に残留しないかを検証する。特に旧route／旧schedule／再生状態の復元境界を確認する。


## 2026-12-16追記：No.378 draft owner以外の敗走・経路解除とWorkerエラー時のdraft維持

[No.378記録](378-non-owner-rout-route-removal-draft-preservation.md)：Worker onerror時の状態差分分岐がdraftを渡さず再予約していた不整合を修正し、replanLatestGlobalMove(pending)へ統一。有効なdraft ownerのdraftを維持しつつ、敗走／経路解除された別部隊のrouteを除外して再予約する。Playwrightハーネスに2ケース追加。HTML／Worker／ハーネス構文PASS、ソース監査7/7。実Chromium／実Worker E2E未実施。


## 2026-12-16追記：No.379 シナリオ読込・リセットと旧draft参照の隔離

[No.379記録](379-scenario-load-reset-stale-draft-owner-isolation.md)：シナリオ読込とリセットによるユニットオブジェクト再生成時、旧Worker停止・task ID更新・pending／schedule／routeDraftクリアが先行することを確認。draftの所有者は現行units配列内の同一オブジェクトであることを要求。実参照を使う回帰テスト2件を追加し、読込／リセット後の旧Worker成功・エラーでdraft／route／scheduleが復活しないことを検査。HTML／Worker／ハーネス構文PASS、ソース監査10/10。実Chromium／実Worker E2E未実施。


## 2026-12-16追記：No.380 draft予約のWorker生成・送信例外とシナリオ境界

[No.380検証記録](380-draft-worker-startup-exception-and-scenario-boundary.md)：Worker constructor／postMessageの同期例外をcatchし、生成済みWorkerをterminateして参照を解除するよう修正。pending解除、draft保持、確定／取消ボタン復元、予約前の再生状態復帰を確認。失敗後のシナリオ読込／リセットでdraft／route／scheduleが残留しない回帰ケースを追加。HTML inline script／Worker／Playwrightハーネス構文PASS、ソース監査12/12。実Chromium／実Worker E2E未実施。

**次工程：** No.381で既存scheduleがある状態の候補draft予約失敗・Workerエラー・draft取消を連続させ、既存route／schedule／再生状態の維持と候補状態の後始末を検証する。


## 2026-12-16追記：No.381 既存schedule中の候補draft失敗・Workerエラー・取消

[No.381検証記録](381-candidate-draft-failure-preserves-active-schedule.md)：既存A scheduleを維持したままB候補の予約検査失敗／Workerエラーを処理し、Aのroute開始時刻とrouteIdsが維持されることを回帰テスト化。B候補取消後はAだけを再予約し、成功後のscheduleもAのみ。既存製品コードで要件を満たすため製品変更なし。HTML inline script／Worker／Playwrightハーネス構文PASS、ソース監査14/14。実Chromium／実Worker E2E未実施。



## 2026-12-16追記：No.382 既存schedule中の候補draft予約と既存部隊の状態変化

[No.382検証記録](./382-existing-schedule-candidate-draft-state-change.md)：Aの既存schedule中にB候補draftを予約し、Aの手動route解除・敗走・自然到着が重なる3ケースを追加。古いWorker成功／エラー応答は状態差分で無効化され、有効なB draftを維持してBのみを再計画・確定する。自然到着ケースではpending中に旧A-only scheduleをcompleteへ誤遷移させないことも確認。製品コード変更なし。HTML／Worker／Playwrightハーネス構文PASS、ソース監査14/14。実Chromium／実Worker E2E未実施。



## 2026-12-16追記：No.383 連続再計画・候補経路編集・取消とWorker応答順

[No.383検証記録](./383-sequential-replan-draft-edit-cancel-worker-order.md)：A/Cのroute状態変化が連続した後にB draftを編集確定し、先行Workerの遅延成功／エラー応答を順不同で返すケースを追加。最新taskと編集後routeだけが有効であること、pending中の取消で最新Workerが停止し、取消後の遅延応答でもB route／scheduleが復活しないことを確認。製品コード変更なし。HTML／Worker／Playwrightハーネス構文PASS、ソース監査14/14。実Chromium／実Worker E2E未実施。

**次工程：** No.384で、連続再計画中の再生状態（予約開始前のrunning／paused）とWorker成功・失敗・取消の組合せを監査し、複数世代の予約が重なっても再生状態が古いWorkerにより誤復元されないことを確認する。

## 2026-12-16追記：No.390 部分再計画後のschedule終端状態

[No.390検証記録](./390-terminal-state-after-partial-replan.md)：No.389でCだけに部分再計画した後、Cの自然完了・手動解除・敗走を連続検証。自然完了はcomplete／completedAt、手動解除はinterrupted／route-removed、敗走はinterrupted／rout-no-valid-routesとなり、終端時刻・理由が後続updateで不変であることを確認。敗走時は空Workerを起動しない。製品コード変更なし。HTML／Worker／Playwrightハーネス構文PASS、ソース監査13/13。実Chromium E2E未実施。

**次工程：** No.391で、終端済みscheduleの後に新しいrouteを追加・再予約した場合、前回の終端時刻・理由が新scheduleへ持ち越されないことを確認する。

## 2026-12-16追記：No.391 終端済みschedule後の新規予約分離

[No.391検証記録](./391-fresh-schedule-after-terminal-state.md)：complete後のB route再予約と、interrupted／route-removed後のC route再予約を検証。Worker成功時に新scheduleがrouteIds・order・delays・durations・startElapsed・routedFlagsから再構築され、旧completedAt／interruptedAt／reason／lastErrorを継承しない。新routeのrouteCompletedAtもnullへ初期化される。製品コード変更なし。HTML／Worker／Playwrightハーネス構文PASS、ソース監査15/15。実Chromium E2E未実施。

**次工程：** No.392で、新規schedule予約中の状態変化・再予約・旧Worker応答の競合を検証し、最新Worker世代だけが新scheduleを確定することを確認する。


## 2026-12-16追記：No.392 終端済みschedule後の旧Worker世代競合

[No.392検証記録](./392-stale-worker-generations-after-terminal-schedule.md)：complete後／interrupted後の新規予約pending中にさらに再予約し、先行Workerの遅延success／errorが最新pendingや終端済みscheduleを変更しないことを確認。最新Worker successだけが新route集合のscheduleを確定し、最新Worker errorは旧interruptedAt／reasonを持たないblocked／worker-errorへ遷移する。予約前のrunning状態も最新success後に復元される。製品コード変更なし。HTML inline script／Worker／Playwrightハーネス構文PASS、ソース契約監査12/12。実Chromium E2E未実施。

**次工程：** No.393で、最新Worker成功直後に経路の自然完了・手動解除・敗走が発生する境界を検証し、新scheduleの初回updateが完了／中断を誤判定しないことを確認する。


## 2026-12-16追記：No.393 最新Worker成功直後の経路終端判定

[No.393検証記録](./393-terminal-state-immediately-after-schedule-success.md)：最新Worker成功直後の初回schedule updateで、自然完了・手動解除・敗走を個別に発生させる3パターンを追加。自然完了はcomplete／completedAt、手動解除はinterrupted／route-removed、敗走はinterrupted／rout-no-valid-routesとなり、敗走時に空Workerを起動しないことを確認。新scheduleのrouteCompletedAt初期化とstartElapsed比較、routedFlags先行判定で成立。製品コード変更なし。HTML inline script／Worker／Playwrightハーネス構文PASS、ソース契約監査16/16。実Chromium E2E未実施。

**次工程：** No.394で、複数部隊の同一tick内の自然完了・手動解除・敗走が混在する場合のschedule終端判定と残存routeの扱いを検証する。


## 2026-12-16追記：No.394 同一更新内の混在終端状態

[No.394検証記録](./394-mixed-terminal-routes-same-tick.md)：自然完了・手動解除・敗走が同時に混在するケースでは、全対象が敗走したわけではないためroute-removedとしてinterruptedを保持し、空Workerを起動しないことを確認。自然完了A＋手動解除B＋残存route CのケースではCのみを再計画し、Aの完了markerとBの解除状態を保持。製品コード変更なし。HTML inline script／Worker／Playwrightハーネス構文PASS。実Chromium E2E未実施。

**次工程：** No.395で、混在状態の残存route再計画中にさらに状態変化が発生した場合の旧Worker応答・最新route集合の整合性を確認する。


## 2026-12-16追記：No.395 混在終端後の残存route再計画競合

[No.395検証記録](395-mixed-terminal-replan-state-race.md)：A自然完了＋B手動解除後のC-only再計画pending中にC routeを解除し、B routeを追加。旧Worker successでmovement snapshot差分を検出し、最新WorkerをB-onlyで再生成すること、旧Worker error callbackが最新pending／scheduleを変更しないこと、最新success後もAの完了markerとCの解除状態が維持されることを確認。製品コード変更なし。HTML inline script／Worker／Playwrightハーネス構文PASS、追加assertion 18件。実Chromium E2E未実施。

**次工程：** No.396で、混在終端状態からの再計画における最新Worker失敗時のblocked収束と、旧schedule metadata／終了routeの非復活を確認する。


## 2026-12-17追記：No.396 混在終端状態からの最新Worker失敗

[No.396検証記録](396-mixed-terminal-latest-worker-failure.md)：A自然完了＋B手動解除後のC-only再計画失敗、および再計画中のC解除・B route追加後に最新B-only Workerが失敗するケースを追加。最新失敗はcleanなblocked／worker-errorへ収束し、旧completedAt／interruptedAtを継承せず、終了済みA/C routeを復活させない。B routeは未予約状態で保持。製品コード変更なし。31 assertion、HTML／Worker／Playwright構文PASS、source audit 12/12。実Chromium E2E未実施。


## 2026-12-17追記：No.397 blocked状態からの新規route確定による復帰

[No.397検証記録](./397-recovery-from-blocked-movement-schedule.md)：Worker error後のblocked／worker-error状態からBの新規route draftを確定し、旧Worker世代の遅延successを無視して最新Worker successのみでB-only新scheduleへ復帰することを確認。旧reason／completedAt／interruptedAtは継承されず、globalStartAtはInfinityから有限値へ更新。製品コード変更なし。22 assertion、HTML／Worker／Playwright構文PASS、source audit 14/14。実Chromium E2E未実施。


## 2026-12-17追記：No.398 blocked後のroute確定失敗とdraft再試行

[No.398検証記録](./398-blocked-route-failure-draft-retry.md)：no-safe-orderとWorker constructor例外の2ケースを追加。失敗後もpendingは解除され、candidate draftは編集可能な状態で保持。constructor例外時は既存blocked metadataを維持し、再試行successでB-only新scheduleへ復帰。製品コード変更なし。31 assertion、HTML／Worker／Playwright構文PASS、source contract確認PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.399 blocked再試行中の取消・部隊切替・reset

[No.399検証記録](./399-blocked-retry-cancel-switch-reset.md)：draft取消・部隊切替ではcandidate Workerを無効化し、既存B routeのB-only再予約へ移行。旧candidate successは新pendingを変更しない。resetではdraft／pending／scheduleを全消去し、部隊オブジェクトを再生成。製品コード変更なし。39 assertion、HTML／Worker／Playwright構文PASS、source contract確認PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.400 blocked再試行の取消・部隊切替後における再予約失敗

[No.400検証記録](./400-blocked-retry-replacement-failure.md)：blocked後のdraft取消／部隊切替で起動したreplacement Workerが失敗する2ケースを追加。最新失敗後はpending解除・blocked／worker-errorへ収束し、既存B routeを保持したままglobalStartAt=Infinityへ戻す。candidate Workerの遅延successは無効化され、旧terminal metadataを持たない。製品コード変更なし。37 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.401 blocked状態からのdraftなし再予約と全route解除

[No.401検証記録](./401-blocked-schedule-retry-without-draft.md)：blocked／worker-error後の既存routeのみの再予約でB-only fresh scheduleへ復帰するケース、および全route解除後に空Workerを生成せずschedule=nullへ整理するケースを追加。製品コード変更なし。2ケース・24 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.402 敗走・手動解除を自然完了と誤判定しない

[No.402検証記録](./402-rout-and-manual-removal-not-natural-completion.md)：最終routeが敗走で無効になった場合はrout-no-valid-routes、手動解除の場合はroute-removedとしてinterruptedへ収束。どちらも自然完了扱いにせず、completedAtなし・interruptedAt有限・pendingなし・空Workerなしを確認。製品コード変更なし。2ケース・22 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.403 一部route無効化後の残存route再予約

[No.403検証記録](./403-surviving-routes-after-partial-invalidation.md)：複数routeのうちAだけが敗走または手動解除された場合、旧Workerを無効化し、残存Bだけを再予約する2ケースを追加。最終scheduleはB-only／active／scheduledで、無効routeは復活しない。製品コード変更なし。2ケース・30 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.404 複数世代の残存route再予約競合

[No.404検証記録](./404-multi-generation-survivor-replan-race.md)：Aの敗走後、Bも手動解除または敗走する連続無効化を検証。第2世代Workerの遅延success／errorが第3世代を上書きせず、最後に残るCだけがscheduleへ確定することを確認。製品コード変更なし。2ケース・37 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.405 最新残存route Worker失敗後のclean blocked収束

[No.405検証記録](./405-latest-survivor-worker-failure-clean-blocked.md)：A・Bの連続無効化後、最新C-only Workerがonerrorまたはno-safe-orderで失敗するケースを検証。旧世代応答が到着してもblocked状態・理由・routeIds=[]を維持し、C routeは未予約のまま保持される。製品コード変更なし。2ケース・45 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.406 最新Worker失敗後のblocked状態からの再予約復帰

[No.406検証記録](./406-recovery-from-latest-worker-blocked-state.md)：worker-errorおよびno-safe-orderのblocked状態から、残存C routeだけを再予約して新しいC-only scheduleへ復帰する2ケースを検証。失敗理由や旧世代応答を引き継がず、遅延success／errorも復帰後のscheduleを上書きしない。製品コード変更なし。2ケース・50 assertion、HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.407 blocked復帰後のC-only route時間進行・自然完了

[No.407検証記録](./407-recovered-c-only-route-natural-completion.md)：worker-errorからpausedで復帰するケースと、no-safe-orderからrunningで復帰するケースを追加。paused中の時間停止、running復帰後のCの物理移動、routeCompletedAt／schedule.completedAtの自然完了整合を検査する37 assertion。製品コード変更なし。HTML／Worker／Playwright構文PASS。実Chromium E2E未実施（assertion実行PASSではない）。


## 2026-12-17追記：No.408 自然完了後に確定した新routeの独立性

[No.408検証記録](./408-fresh-route-after-natural-completion.md)：C-only schedule自然完了後に新しいC routeを確定する1ケースを追加。旧routeCompletedAtの消去、新scheduleの新しいstartElapsedと終端メタデータ初期化、旧Worker応答の無視、2本目のrouteの実移動・自然完了を検査する34 assertion。製品コード変更なし。HTML／Worker／Playwright構文PASS。実Chromium E2E未実施（assertion実行PASSではない）。


## 2026-12-17追記：No.409 自然完了後の新route失敗・draft保持・再試行

[No.409検証記録](./409-fresh-route-failure-draft-retry.md)：自然完了後の新C route予約がWorker onerror／no-safe-orderで失敗する2ケースを追加。onerror時に旧complete scheduleが残る問題を修正し、clean blocked、draft保持、再試行success、旧Worker応答無効化、2本目routeの実移動・自然完了を確認する76 assertion。HTML inline script／Worker／Playwright構文PASS。実Chromium E2E未実施。


### No.410：失敗draft取消・再予約中reset後の状態整合性
- draft取消後にblocked状態とmarkerを維持し、旧Worker応答を無効化
- retry pending中resetでpending／draft／schedule／route／markerを初期化
- 2ケース・54 assertion追加。製品コード変更なし。実Chromium E2E未実施。
詳細：[No.410](410-cancel-failed-draft-and-reset-pending-retry.md)。


### No.411：失敗draft取消後の同一部隊route再描画
- 同じC部隊に新routeを描き直し、旧Worker応答を無効化
- 新C-only scheduleを確定し、実移動・自然完了を確認するテストを追加
- 1ケース・52 assertion。製品コード変更なし。実Chromium E2E未実施。
詳細：[No.411](411-redraw-route-after-failed-draft-cancel.md)。


## 2026-12-17追記：No.412 移動中routeの再編集と最新経路への切替

[No.412検証記録](./412-edit-route-before-natural-completion.md)：Cの移動中にrouteを再編集して確定し、旧Workerの遅延successを無効化したうえで、最新routeだけを再予約・実移動・自然完了する回帰ケースを追加。1ケース・43 assertion。製品コード変更なし。HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.413 移動中route再編集の予約失敗・draft保持・再試行

[No.413検証記録](./413-moving-route-edit-failure-and-retry.md)：移動中routeの編集予約がWorker errorで失敗した場合はblocked／worker-errorとして旧routeを停止しdraftを保持、取消後に旧routeを再予約できることを確認。no-safe-order時は既存scheduleをcandidate-blockedとして維持し旧routeの移動を継続、draft再編集後に最新routeへ置換して自然完了する2ケース・81 assertionを追加。製品コード変更なし。HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。


## 2026-12-17追記：No.414 移動中route再編集pending中の状態変化

[No.414検証記録](./414-pending-route-edit-state-invalidation.md)：Cのroute再編集Worker pending中にBのroute解除が発生した場合はC-onlyへ再計画し、旧Worker successを無効化。編集対象Cが敗走した場合はdraftを破棄してinterrupted／rout-no-valid-routesへ収束する2ケース・49 assertionを追加。製品コード変更なし。HTML／Worker／Playwright構文PASS。実Chromium E2E未実施。
