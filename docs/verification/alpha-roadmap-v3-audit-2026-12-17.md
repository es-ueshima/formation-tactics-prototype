# α版ロードマップ v3：初回現状監査（2026-12-17）

## 監査対象

- 対象：No.365〜414の移動予約・経路編集関連記録（50件）
- 共通テストハーネス：`tests/browser/no355-formation-workflow.spec.mjs`
- 統合対象：`integrated-simulator.html`、`integrated-global-movement-worker.js`
- ブラウザ実行ランナー：`scripts/run-integrated-e2e.py`
- 関連準備記録：`M1-browser-e2e-runner.md`

## 1. 50件のテーマ整理

| 範囲 | 主題 | 監査所見 |
|---|---|---|
| No.365〜373 | 複数部隊の予約、敗走後の再予約、自然完了と中断、到着marker、シナリオ境界 | 移動予約の基本状態と終端状態を整理する系列 |
| No.374〜383 | 移動中の経路編集、draft確定・取消、部隊切替、Worker失敗・起動例外、状態snapshot、古い応答 | 経路編集とWorker非同期処理の競合を扱う系列 |
| No.384〜389 | 再生状態の継承、リサイズ、複数routeの部分終了と再計画 | pause/runningと複数経路の状態を保つ系列 |
| No.390〜409 | 部分再計画後の終端判定、複数世代Worker、blocked状態、再試行・復帰 | scheduleの完了／中断／失敗と再予約を閉じる系列 |
| No.410〜414 | 失敗draft取消、reset、route再描画、移動中route再編集、pending中の状態変化 | 直近の編集操作と状態変化の境界を扱う系列 |

この50件は、別々のゲーム機能を50個追加したものではない。大部分は「複数部隊の移動予約」という一つの機能領域における状態遷移・非同期競合の細分化である。似たケースは多いが、自然完了／敗走／手動解除、Worker success／error、draft保持／取消、running／paused、旧応答／最新応答など、検査している状態の組み合わせは異なる。現時点で単純に削除できる重複と断定しない。今後は個別No.を追加せず、状態遷移表と代表回帰セットにまとめる。

## 2. 実装とテストの区別

- 50件の記録は共通のPlaywrightハーネスへシナリオを追加する形式で蓄積されている。
- 製品コードの修正を含む記録と、既存実装の挙動をテストで固定した記録が混在する。
- 例として、No.369は敗走による中断状態、No.371は自然完了と手動解除の区別、No.380はWorker生成・送信例外時のcleanup、No.409は自然完了後の新route予約失敗時のblocked状態を製品コード側で修正したと明記している。
- 一方、No.365、No.368、No.370、No.373、No.384、No.389、No.412、No.413、No.414などは、該当レポート上で製品コード変更なしと記録され、既存ロジックの回帰ケース追加・監査が中心。
- これは全50件のGit差分を一件ずつ再分類した最終表ではない。コード変更の厳密な一覧は、次回の対象ファイル差分確認時に確定する。

## 3. 検証実績の正確な扱い

No.412は43 assertion、No.413は81 assertion、No.414は49 assertionをPlaywrightハーネスへ追加したと記録されている。ただし、これらのassertionは実Chromium上で実行された結果ではない。

直近のNo.412〜414で確認されているのは次の範囲。

- 統合HTML inline scriptの構文チェック
- Worker scriptの構文チェック
- Playwrightハーネスの構文チェック
- 一部のソース契約・状態遷移の静的監査

**No.412〜414のassertion実行PASS、実Chromium E2E PASSとは扱わない。** No.365〜414全体も、各レポートで記録されたV8実行・ソース監査と、未実施のブラウザ実行を分けて読む必要がある。

## 4. ブラウザ実行基盤の現状

`scripts/run-integrated-e2e.py` は存在し、localhostで統合HTMLとWorkerを同一originから配信し、PlaywrightでCanvas・UI・Worker・戦闘回帰を実行する構成になっている。

しかし、`M1-browser-e2e-runner.md` には、過去の作業環境でChromiumの `file://` および `http://127.0.0.1` 遷移が `net::ERR_BLOCKED_BY_ADMINISTRATOR` で拒否され、GitHub cloneもDNS解決できなかったと記録されている。独立Pointer fixtureの3/3 PASSはあるが、製品Canvas・製品Workerの統合E2Eではない。

今回の監査時の作業用コンテナでは `/usr/bin/chromium` とPython Playwrightは利用可能だったが、Node.js Playwrightは未導入だった。GitHub cloneは `Could not resolve host: github.com` で失敗し、GitHubのIPを指定したHTTPS接続も拒否された。したがって、現時点でこの監査環境からリポジトリをcheckoutしてChromiumランナーを再実行できていない。

## 5. 結論

1. 直近50件は、移動予約機能の状態遷移とWorker競合に集中している。これは基本操作の堅牢性に関係するが、戦闘ループや一試合の完成を直接証明するものではない。
2. No.355ハーネスは大きな回帰シナリオ集になっているが、構文が通ることとテストが実行されたことは別である。
3. 現時点の最大の未確認事項は、統合HTMLを実Chromiumで起動し、Canvas・Pointer・Workerを使ったE2Eを実際に走らせること。
4. 新しいNo.415は作らない。No.365〜414の細分化はここで止め、必要なケースは既存ハーネス内の代表回帰セットへ整理する。
5. フェーズ0の一次棚卸しは完了。全50件の製品コード差分を厳密に一件ずつ分類する作業はα版完成に不要なため保留し、フェーズ1へ進む。

## 次の作業

フェーズ0の残りとして、No.355ハーネスと統合E2Eランナーの実行条件・必要依存・起動方法を確定する。その後フェーズ1で、Chromiumのページ遷移制限を回避できる実行環境を使い、実際のブラウザ実行ログを取得する。


---

## 6. 2026-12-23 進捗・実行計画（E2E収束）

### 現在地

- 作業ブランチ：`ci/circleci-e2e-runner`
- PR：[#2 Add external CircleCI Playwright E2E runner](https://github.com/es-ueshima/formation-tactics-prototype/pull/2)（draft、未マージ）
- 最新コミット：`5ef74c7c366f963b14531cb1711401dce2d4d0c6`
- 最新コミットのCircleCI：**FAILURE**。失敗ジョブは [CircleCI job](https://app.circleci.com/workflow/5b37243c-649c-4844-9a1f-090c011b16d2/job/458191bf-f861-4241-a123-ed87cb826fe6)。
- 直前のログで確認できた範囲：Formation layout 2/2 PASS、Route polyline 3/3 PASS、統合Chromium E2E 29/29 PASS。No.355は多数のケースを通過した後、Canvasリサイズ時のY座標スケーリング検査で停止。
- 上記29/29は独立した統合E2Eスイートの結果であり、No.355を含む全体PASSではない。
- 最新コミットはCanvas親要素をResizeObserverで監視する修正。修正後のジョブはFAILUREだが、GitHub上のstatus APIだけでは失敗箇所・ログ本文を取得できていない。修正が原因と断定せず、CircleCIの失敗ログで切り分ける。

### 作業の担当境界

| 作業 | 実施場所 | 理由 |
|---|---|---|
| ソースコード・テスト・設定の修正 | GitHubブランチ／PR | 差分を追跡し、レビュー可能な形で残す |
| ロードマップ・調査記録・PR説明の更新 | GitHub | 作業履歴と判断をリポジトリに集約する |
| コミット状態・PR状態・差分確認 | GitHub | API／Webで確認できる |
| 実Chromium、Canvas、Pointer、Workerを使うE2E | CircleCI | 実ブラウザを動かす実行基盤が必要 |
| CircleCI失敗ログの取得・実行結果確認 | CircleCI | GitHubのstatusは成否とジョブURLまで。詳細ログはCircleCI側 |
| GitHub Actions | **使用しない** | 本プロジェクトの実行方針外 |

### 残作業チェックリスト（順番を固定）

1. [ ] CircleCI最新失敗ログを取得し、最初の失敗テスト・assertion・実測値を特定する。
2. [ ] 失敗を「製品コードの不具合」「テストfixture／入力の誤り」「非同期タイミング・待機条件」のいずれかに分類する。根拠なしに許容誤差を広げない。
3. [ ] 原因に対応する最小修正をGitHubブランチへコミットする。必要なら失敗再現の診断情報もテストに追加する。
4. [ ] CircleCIを再実行し、Formation layout 2/2、Route polyline 3/3、統合Chromium E2E 29/29、No.355全ケースを確認する。
5. [ ] 全スイートが同一コミットでPASSしたら、PR説明と本ロードマップに最終結果・SHAを記録する。
6. [ ] PRはレビュー可能な状態に整える。ただし、**マージはユーザーの明示許可があるまで行わない**。

### 完了条件・作業の打ち切り条件

- 完了条件は「No.355単体の全ケースPASS」だけではなく、同じコミットで3つの実行群すべてがPASSし、CircleCIの成功ステータスが確認できること。
- 失敗が続く場合は、1回の失敗につき原因を1つに絞って修正する。別の問題を先回りで大量追加しない。
- 新しいNo.番号を増やさない。既存No.355ハーネスの回帰ケースを整理して使う。
- このE2E収束作業の目的は、移動予約・経路編集・Canvas入力・Worker非同期処理の実行時信頼性を確認すること。これをゲーム全体の完成や面白さの証明とは扱わない。


## 7. 2026-12-23 追加調査：UI切替後のCanvas寸法同期

- `6263f587`（ドキュメント更新のみ）のCircleCIもFAILURE。CircleCIジョブ詳細はGitHub statusにURLしか返らず、ログ本文はこの接続から取得できない。したがって、失敗行が前回と同じかどうかは未確認。
- No.376の既存失敗値ではX方向の倍率は期待値と一致する一方、Y方向が一致しなかった。テストはページ起動直後に `setUIMode('dev')` を呼び、開発UIの詳細パネルを展開する。この操作でCanvas親要素の高さが変わるが、従来はResizeObserverの通知を待つだけだった。
- ソースを確認したところ、`setUIMode` はDOMクラスとdetailsのopen状態を同期的に変更するが、その直後にCanvas寸法を再測定していなかった。Observer通知とのタイミング競合があり得るため、UI切替後の次フレームで `resize()` を実行するよう変更した。
- 同時にNo.376の失敗診断へ、変更前のCanvas表示矩形・backing store寸法・DPRと変更後のbacking store寸法を記録するよう追加した。倍率許容値は変更していない。
- 製品コード修正：`3d114943b119710daf196cad209e6fc7fbea28d0`。
- 診断テスト追加：`ac6a5aa3ed1b9694123a71b4b84e7c43d5f591c5`。
- このコミットのCircleCIは現在 **PENDING**。結果が出るまで修正の有効性は未確認。
- 次の確認対象：[CircleCI job](https://app.circleci.com/workflow/36195d33-824b-4f3e-bef6-8c4fba2ccea6/job/e6992c7c-9c68-4160-a326-afd1019dfa64)。



## 2026-12-24 follow-up: log `d956e172`
- Supplied CircleCI log matches PR head `d956e17245b7765147527833e86d97dc839284a5`. Formation layout 2/2 and route polyline 3/3 passed. No.355 reached No.407A, where C's route completed but C was unexpectedly marked routed; the failure was `routed: true` versus the expected `false`, not a nullish route mismatch.
- Integrated Chromium E2E was 25/31. The existing-route-edit isolation check observed the committed route pivot move from Y=159.7206 to Y=153.1254, exactly the 534/557 scale ratio. In the A/B/C setup, the CSS Canvas rect was 1280×534 while logical and backing dimensions were 1280×557. Reservation metadata itself was scheduled, but the dimension mismatch prevented the runner's stable-canvas gate; the post-click pending state and skipped match checks were downstream effects.
- Product-side resize observation now watches the actual Canvas element rather than only its parent, so resize synchronization follows the rendered box used by pointer coordinates.
- No.407A/407B route-lifecycle fixtures now move enemy formations out of contact range, isolating route completion/retry from unrelated combat and breakthrough outcomes. The No.407A assertion also records rout reason, breakthrough source/risk, and HP if it still fails.
- These are a product resize-observation correction and test-fixture isolation/diagnostics. No gameplay combat rules, pass criteria, or timeouts were relaxed.
- Await CircleCI validation on the new head. PR remains Draft/Open/unmerged.


## 2026-12-24 follow-up: log `d51d341d` (generated 09:09:15Z)

- Supplied CircleCI log commit `d51d341de813e733c1e1b5b99ab1365d5c335c41` matches the then-current PR head.
- Formation layout 2/2 and route polyline 3/3 passed. No.355 reached No.407A and failed at line 3612: C's route had naturally completed, but `routed` was `true` instead of `false`. Moving enemy formations out of contact range did not isolate the cause. The earlier diagnostics were attached to the pre-completion snapshot, not the failing completed snapshot, so the completed snapshot now also captures `routReason`, breakthrough risk/source, section HP, pressure, and disorder. Test-only diagnostic commit: `388f2266c12d7813b1c3fbc474c5b6955e49d6b9`.
- Integrated Chromium E2E was 29 PASS / 2 FAIL. Canvas CSS/backing/logical dimensions now agree (1280×534 at the route-edit stage; 1280×377 in the initial viewport), so the previous resize mismatch is not present in this run.
- Existing-route editing did enter `routeEdit`; the candidate geometry changed, its origin remained fixed, and the committed route remained unchanged. The composite check nevertheless failed because the helper waited for another full Canvas-stability interval after pointerup. Since layout stability and the baseline coordinate space were already established before pointerdown, the post-pointerup wait now checks only the actual draft-commit contract (`routeDraft`, no pending Worker, enabled commit button). The diagnostic also records the `editDraft` result explicitly. Test-runner commit: `fa71f349bb96e4230d561054dd2032c6980dd738`.
- The ordered 3v3 test successfully reserved B's route and started the match, but the first animation-frame update returned to a pending reservation state before simulation ticks advanced (`ticks=0`, `elapsed=0.016666...`, status `A/B/Cの移動経路を時間予約中…`). The runner now records the movement pending snapshot, current schedule, and route objects alongside the terminal simulation result. This is diagnostic only; no assertion, timeout, combat rule, or pass threshold was relaxed.
- No.355's exact rout cause and the full-match reservation transition remain unresolved pending the next matching CircleCI log. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-24 follow-up: log `746978b0` (generated 09:38:37Z)

- Supplied CircleCI log matches PR head `746978b0eb7bb1427c9e314dcce706976e297ee1`. Formation layout 2/2 and route polyline 3/3 passed.
- No.355 failed at `tests/browser/no355-formation-workflow.spec.mjs:3612`: No.407A's C route reached natural completion but `routed` was `true`. The test already captured rout reason, breakthrough source/risk, HP, section pressure, and disorder in the completed snapshot, but Node's equality assertion emitted only `true !== false`; its failure message now includes the complete C snapshot. Diagnostic-only test commit: `f711ae350ec77cb2f34cbbc5e685b2819bd79296`. The actual rout cause remains unresolved until the next run exposes those values.
- Integrated Chromium E2E: 15 PASS / 1 FAIL. The route-edit candidate was correctly created and remained separate from the committed route, but the subsequent `#commitRoute` click timed out because the button was disabled. Source inspection found that `requestGlobalMoveSchedule` disables route-draft controls while a Worker reservation is pending, while the success callback restored those controls only when that Worker request itself carried a draft. A background replan without a draft could therefore finish while a separate editable `routeDraft` still existed, leaving its commit button disabled. The success callback now always restores the controls from the current `routeDraft` state after resolving the Worker result. Product fix: `5fc2e8a6a6202f6a5e2044d35c62fcea1af15aa5`.
- The next CircleCI run must verify both the control-restoration fix and the No.407A diagnostic. No assertions, timeouts, combat rules, or pass thresholds were weakened. PR #2 remains Draft/Open/unmerged.


## 2026-12-25 follow-up: log d0e16645 (generated 2026-12-24T10:56Z)

- Supplied CircleCI log commit `d0e1664503215953dab3151fff7674305aa155e1` matches PR #2 head. Formation layout 2/2 and route polyline 3/3 remain PASS. No.355 fails at No.407A; integrated Chromium E2E is 28 PASS / 4 FAIL.
- The four integrated failures are: (1) existing route edit changes the committed pivot; (2) match start is blocked while `movementPending=true`; (3) terminal 3v3 result is not reached; and (4) B flank displacement remains zero. Failures (2)–(4) form one dependency chain: no match start means no simulation ticks, terminal result, or B movement. They are not three independent gameplay defects.
- **Confirmed root cause for (1):** the route-edit pointerup handler created `routeDraft.route` with a shallow spread of the committed route, leaving `routeDraft.route.pivot` aliased to `unit.route.pivot`. During Canvas resize, `resize()` scales both the committed route pivot and the draft route pivot, thereby scaling the same object twice. The observed Y values (159.7206 → 166.6 → 173.7757) match one then two applications of the 557/534 scale ratio. The route-edit draft now receives its own pivot object; a regression assertion checks that it does not share the committed pivot.
- No.407A remains separate. Its test-only fixture moves enemies away, but C is still unexpectedly marked routed after its route completes. The test now prints the completed C state immediately before the assertion so the next CircleCI log can identify whether `updateBreakthroughRisk` or `updateUnitRoutStates` set the routed flag. No combat threshold or expected result was changed.
- The match-start reservation issue remains unresolved. The log shows a scheduled B-only route and `movementPending=true`; the downstream no-ticks / no-displacement results are consequences of the stopped match. Continue by tracing Canvas resize / UI mode changes and the Worker reservation lifecycle; do not change pass criteria or inflate waits.
- This commit contains one production fix (route pivot alias) plus a regression assertion and No.407A diagnostic output. Await CircleCI validation. PR #2 remains Draft/Open/unmerged.


## 2026-12-25 follow-up: log 0be4fcc (generated 2026-12-24T15:35Z)

- The supplied CircleCI log matches PR #2 head `0be4fcc4590679bbfa69684c6ecc954d73a2510d`. Formation layout 2/2 and route polyline 3/3 PASS.
- **The route-edit pivot fix is validated:** the integrated test reports `draftKeepsOrigin=true`, `committedUnchanged=true`, and `draftGeometryChanged=true`. The earlier resize/double-scale failure is resolved.
- The integrated suite still has 4 failures: edited-route reservation does not complete; match start sees `movementPending=true`; 3v3 has zero ticks; B displacement is zero. The latter three are downstream of the match not starting. The edited-route reservation also remains pending, suggesting the unresolved shared area is Worker reservation completion, but the cause (slow computation, no response, stale generation, or an exception) is not yet established.
- No.407A fails at the earlier assertion that the C-only schedule should become inactive/complete (`tests/browser/no355-formation-workflow.spec.mjs:3613`). It does **not** reach the later `C.routed===false` assertion, so the prior note about an unexpected routed flag was premature. Added a pre-assertion completion snapshot (schedule, simulation state, and C state) to the next run.
- Added Worker-pending age to the test API and expanded the edited-route failure detail to include status, pending age/generation, draft, and schedule. This is diagnostic-only; no timeout, assertion, combat threshold, or pass criterion was relaxed.
- Next: use the pending-age and completion snapshots to distinguish an expensive Worker plan from a lifecycle/state bug; then optimize/fix only after the evidence identifies the cause. PR #2 remains Draft/Open/unmerged.


## 2026-12-25 follow-up: matching CircleCI log `53594085`

- The supplied log matches PR head `53594085463bbe2b935b729b52a0164836f03f59`. Formation layout 2/2 and route polyline 3/3 passed. The route-edit candidate/committed-route isolation check now passes, validating the pivot-clone fix.
- No.355 fails in No.407A at the assertion that the recovered C-only schedule should complete. The diagnostic shows the test fixture had routed both A and B, which triggers the normal 2/3-unit defeat condition and prevents the paused simulation from resuming. This is a fixture defect, not evidence of a product route-completion defect. The fixture now keeps B unrouted while removing B's route, preserving the intended C-only recovery without ending the match.
- Integrated E2E reports 5 failures in one chain: the A/B/C preset reservation is still pending at the pre-start gate, then the reservation-settled, match-start, 3v3 terminal-result, and B-flank checks fail downstream. The final snapshot shows a new pending task (age about 32 ms), with an older scheduled B route still present. That age alone does not prove a slow Worker or a lifecycle bug.
- Added a bounded movement-Worker trace covering resize/replan, request/post, response/error, and stale-state rejection. The integrated runner now includes this trace in the failed pre-start reservation snapshot so the next matching log can identify whether Canvas resize repeatedly cancels/restarts planning, Worker replies are stale, or a Worker is not responding.
- Commits after the log: `2920f5f` (correct No.407A fixture), `b50528b` (Worker lifecycle trace), `85359ba` (include trace in integrated failure output).
- No production movement behavior, combat rules, pass criteria, or timeouts were changed. Await CircleCI validation on the new head. PR #2 remains Draft/Open/unmerged; do not merge without explicit approval.

## 2026-12-25 follow-up: matching CircleCI log `6e150f8`

- The supplied `ci_log` matches PR head `6e150f83445c8bd9cfeb791e53969cf48748697d`; CircleCI reports failure. Formation layout 2/2 and route polyline 3/3 pass. The No.407A fixture correction is no longer the active failure.
- No.355 now reaches a late stale-Worker race check. The failure is only the volatile `ageMs` field (`0.1` versus `0`) inside a deep equality assertion. The pending identity and state remain the meaningful contract; the test now compares those fields exactly and separately checks that both age values are finite and non-negative. No reservation-state assertion was relaxed.
- Integrated E2E has five dependent failures rooted in the A/B/C pre-start reservation. The movement trace shows the Canvas alternating between heights 557 and 534 while B-only reservations are repeatedly cancelled on resize and recreated; Worker responses do arrive. This is direct evidence of repeated layout resize/replan, not a slow Worker diagnosis. The downstream match-start, terminal-result, and flank checks are consequences of the reservation never remaining settled.
- The resize trace now records viewport dimensions, body UI mode, header dimensions/scroll height, main height, and details disclosure state at each actual resize. This is diagnostic-only and will identify which layout element is oscillating. No production resize semantics, gameplay behavior, timeouts, or integrated E2E acceptance criteria have been changed.
- CI batching policy: collect related findings, make the stable test correction and the next diagnostic addition together, update this roadmap in the same tree, and move the branch once. Do not create a separate CI run for each file or small edit. Keep PR #2 Draft/Open/unmerged.


## 2026-12-25 follow-up: matching CircleCI log `099e313`

- The current `ci_log` matches PR #2 head `099e313585ab88fb4ee66e00f8a1bdc5b214bca3` (generated 2026-12-25T01:09:57Z). Formation layout 2/2 and route polyline 3/3 pass. No.355 reaches line 3384 and fails because the No.404B scenario is named and asserted as a second rout, but its fixture only clears B's route; it never sets `routed:true`. The fixture is corrected to model the intended second rout explicitly, retaining the C-only survivor schedule assertion.
- Integrated Chromium E2E is 29 PASS / 3 FAIL. The three failures are one dependency chain: the B reservation is present, but a resize-triggered replan is pending at the start click; therefore the match does not start, no simulation ticks run, and B does not move. Worker responses are successful. The trace repeatedly alternates Canvas height 534↔557 while the page remains in play mode and the header/details dimensions remain unchanged. This points to a changing flex sibling height rather than Worker latency or a gameplay defect; the footer's dynamic status text is the remaining content whose line wrapping can change the available main height.
- Batched mitigation: keep the footer status region at a stable two-line height and expose its complete current text through the title attribute. Extend resize diagnostics with footer/status dimensions so the next run can verify whether the oscillation is eliminated. This does not change movement scheduling, combat, timeouts, or acceptance criteria.
- No.355 fixture correction, footer layout stabilization, and roadmap evidence are committed together to minimize CircleCI runs. Await validation on the new commit. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log e4c49b1 (generated 05:15:20Z)

- The supplied log matches PR #2 head `e4c49b157e7c518bef513325acea1e90da3c2fc3`. Formation layout 2/2 and route polyline 3/3 pass. Integrated Chromium E2E is **32/32 PASS**, including route editing, B flank movement, full-match terminal result, Canvas resize, and no browser/Worker request errors. The previous resize-triggered reservation failure is not present in this run.
- No.355 fails at `tests/browser/no355-formation-workflow.spec.mjs:3347` with `true !== false`. The failing case is No.404A, whose comment and assertions specify that B's route is manually removed while C remains the sole survivor. The fixture accidentally set B to `routed:true` as though B had routed, contradicting the manual-removal scenario and its `B.routed === false` assertion.
- Corrected only that fixture transition to `api.setUnit('B',{route:null})`, matching the already-passing No.403B manual-removal fixture. No product behavior, assertion, timeout, or pass criterion is changed. No.404B remains an explicit second-rout case.
- This is a test-fixture correction based on the exact failing line and adjacent scenario contract. Validate all suites on the new commit. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log aff096d (generated 05:58:09Z)

- The supplied log matches PR #2 head `aff096d65ba09f53d072ca84926648a15292ca00`. Formation layout 2/2 and route polyline 3/3 pass. Integrated Chromium E2E is **32/32 PASS**, including the full 3v3 match, flank movement, Canvas resize, and no browser/Worker request errors.
- No.355 advances past the prior No.404A failure and now fails at line 3384 with `false !== true`. The failing assertion is `multiGenerationRout404.b.routed === true`. The No.404B scenario comment and assertions describe B routing during the survivor replan, but the fixture only removed B's route (`route:null`) and left `routed:false`. This is a fixture-contract mismatch, not evidence of a production movement defect.
- Corrected only the No.404B setup to set `routed:true`, `routReason:'test-rout'`, and `route:null`, so it explicitly models the second rout. No.404A remains a manual-removal case with `routed:false`. No production code, assertions, timeouts, or acceptance criteria are changed.
- This correction and the matching evidence are committed together to avoid a separate CI run per edit. Validate the new commit with CircleCI. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log 6410bd8

- The supplied log matches PR #2 head `6410bd847249c4ee6ffc9a896a25d3ad62b6330f` (generated 2026-12-25T06:07:25.920Z). Formation layout 2/2, route polyline 3/3, and integrated Chromium E2E 32/32 all pass.
- No.355 fails in No.407A at line 3618. The paused C-only recovery fixture marks both A and B as routed, which triggers the normal 2-of-3 allied rout defeat condition and stops the simulation before C can naturally complete. The captured state confirms `running:false` and elapsed time remains at the first resumed tick; this is a fixture setup conflict, not a failure of C route completion.
- Align No.407A with the adjacent No.407B scenario: A remains the single routed unit; B is manually removed from the route (`route:null`) while remaining unrouted. C stays the sole scheduled survivor, and the battle is not prematurely ended by the defeat threshold. No production logic, assertion, timeout, or acceptance criterion is changed.
- Batch this fixture correction with this evidence in one commit to avoid an unnecessary extra CircleCI run. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log `9e307c4`

- The supplied log matches PR #2 head `9e307c485850712bb2269deda495f54b66cb7d1a`, generated `2026-12-25T06:35:58.961Z`. Formation layout 2/2, route polyline 3/3, and integrated Chromium E2E 32/32 pass. No.407A recovery now completes naturally with C as the sole survivor; the earlier fixture conflict is resolved.
- No.355 advances to No.408A and fails at line 3720: the test expects C's committed `route` immediately after `commitRouteDraft()`, before the mocked Worker success response. The production contract intentionally holds the candidate in `globalMovePending.draft` during reservation and assigns `unit.route` only in the successful Worker response handler. Thus the assertion was checking the post-success state too early.
- Correct the test to require `route === null` while the reservation is pending, then retain the existing assertion that the route exists after the Worker success response. This strengthens the atomic-commit contract and leaves production behavior, acceptance criteria, timeouts, and other assertions unchanged.
- Batch this test correction with the roadmap evidence in one commit. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log `8eb1bfc`

- The supplied shared log matches PR #2 head `8eb1bfc9fb15503cf97661e77c979f545bab0d07`, generated `2026-12-25T06:42:04.369Z`. Formation layout 2/2, route polyline 3/3, and integrated Chromium E2E 32/32 pass.
- No.355 advances through the previous No.408A correction and fails at line 4057 in No.411. The test expected `commitRouteDraft()` to return `true`, but the production function is side-effect-only: it prepares the candidate and calls `requestGlobalMoveSchedule(routeDraft,false)` without returning a value. The subsequent assertions already verify the actual contract: pending Worker owns the draft, movement is pending, and the blocked prior schedule is retained until the successful response.
- Removed the invalid return-value expectation and unused captured return. The state-transition assertions remain unchanged, so the test continues to require successful reservation and route commit through observable state. No production code, gameplay behavior, timeout, or acceptance criterion is changed.
- Batch this test correction with the roadmap evidence. Validate all suites on the resulting single commit. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log `b52d440`

- The shared log matches PR #2 head `b52d44004dd6bdb15b09d4126883bdf9ae76d032`, generated `2026-12-25T08:04:45.180Z`. Formation layout 2/2, route polyline 3/3, and integrated Chromium E2E pass; No.355 fails at line 4128 in No.412.
- No.412 captured `commitRouteDraft()` and asserted its return was `true`. The implementation is side-effect-only and returns no value. No.411's equivalent false expectation has already been removed and that case now passes.
- A source-wide audit of adjacent No.412–413 cases found the same invalid return-value assumptions in No.412, No.413A (initial and retry commits), and No.413B (revised commit). Remove only those captures, diagnostic fields, and return-value assertions; preserve accepted-draft, pending-state, Worker-generation, schedule, route, and natural-completion assertions. This batches the same API-contract correction to avoid serial CI reruns.
- No production code, gameplay behavior, timeout, or acceptance criterion changes. Re-run the complete suite on this single commit. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-25 follow-up: matching CircleCI log for `f8de75c`
- The shared log now matches branch head `f8de75c452b613c150162083fc79a1f21c006020` (generated `2026-12-25T08:45:27.353Z`). Formation layout 2/2 PASS, route polyline 3/3 PASS, integrated Chromium E2E 32/32 PASS. No.355 has one failure at No.413A: actual schedule status `candidate-blocked`, while the test expected `blocked`.
- Compared No.413A with the established candidate Worker-error regression (No.381) and adjacent No.413B. A failed replacement reservation must preserve the already-running committed route as `candidate-blocked`; the editable candidate draft remains available. The test's old `blocked`/empty-route expectations contradicted this existing contract.
- Updated No.413A to assert the retained active C route, its original target/start, the `worker-error` lastError, and candidate-blocked state through cancellation/re-reservation. Updated the case description to match. Test-only change; no production behavior, timeout, or acceptance threshold changed.
- Batch this with the roadmap update in one commit; await a matching CircleCI run. PR #2 remains Draft/Open/unmerged.


## 2026-12-28 follow-up: tactical outcome comparison

- CircleCI validated the legacy `gapExpand` compatibility migration on branch head `6361fdc`; the 11 embedded migration assertions passed.
- The next gameplay verification is no longer limited to the existing one-tick damage matrix. Add a deterministic 3v3, 60-second comparison for: (1) front-line hold with C supporting A, (2) B flank while C continues supporting A, and (3) B flank followed by C moving to support B. Record remaining HP, battle score, frontline gaps, routs, route completion, and support assignment. The comparison must not assume that a flank or support redeployment is always superior; it should verify the intended positional/support tradeoff and preserve all raw outcome metrics for review.
- This tactical comparison is a diagnostic regression, not a balance target. Do not tune damage or victory thresholds merely to make one approach win. Use observed outcomes to identify whether a strategy is meaningful, too weak, or dominant before changing combat rules.
- Deferred movement-feel item from player observation: units currently appear to move as one rigid body during turns. Later, replace/augment rigid formation transforms with per-soldier movement, local steering, follow delay, and regrouping while preserving formation intent. This is a separate movement/animation work item and is intentionally not part of this tactical comparison.
- Keep PR #2 Draft/Open/unmerged and continue batching related implementation, regression, and roadmap edits into one branch update before CircleCI.


## 2026-12-28 follow-up: CircleCI full-match tactical comparison (36/36)

- CircleCI run for commit `efb397e6566f2cb7ed522453e2cc74f6bf5beb6e` completed with **36 PASS / 0 FAIL**. The supplied `summary.txt` confirms HTTP/Canvas startup, Pointer route draft/edit, Worker reservation, route execution, fixed-tick clock, 3v3 terminal results, and no browser/console/network/Worker errors.
- The earlier standalone flank comparison failure was a fixture wiring defect: `simulate('B-flank')` omitted `{flank:true}` and therefore ran the default no-order setup. The fixture now explicitly enables the flank order. This was not a movement subsystem defect.
- Tactical comparison assertions: B flank route completed at 8.27s and moved 408.4px in the 60-second diagnostic; C maintained support on A during the flank; after B completed, C redeployed and switched support to B at 15.30s. The support-pressure factors reported at that point were A=1.00 / B=0.55.
- Single-run 60-second score differences (blue minus red): front hold -0.2425; B flank -2.2258; B flank + C support reallocation +0.7023. These are raw diagnostic observations, not a balance conclusion. They suggest that a flank order by itself did not improve this particular setup, while the combined flank/support plan produced a better relative score. The sample is one run per condition and must not be used to declare the tactic universally superior.
- Separate player-issued terminal match: no-order baseline ended at 7:03 with blue 15/45 survivors and red 43/45; player-ordered B flank ended at 6:58 with blue 15/45 and red 40/45. The flank did execute (432.2px displacement) but B and A both routed. This is a small outcome difference, not a successful flank victory.
- Other key regression totals in this run: friendly-fire slots 21/21; breakthrough corridor 10/10; enemy breach traversal 5/5; actual update(dt) breach 4/4; breach AI 9/9; contact-to-rout 6/6; gap expansion/migration 11/11; tactical comparison 8/8; No.281 17/17; No.282 stress 4/4. Canvas resize, route editing/reservation, and Worker checks also passed.
- Interpretation: the E2E gate is now green for this commit. It validates technical execution and the presence of tactical effects, not player-facing readability, fun, or balanced strategy. Do not add another series of narrowly numbered tests. The next gameplay investigation should use a small repeatable scenario matrix with multiple seeds/starting layouts (if supported), comparing hold, flank-only, and flank-plus-support across repeated runs. Capture outcome distributions and positional evidence (engagement direction, enemy section disorder/gaps, support timing, losses/routs), not only a single aggregate score. If deterministic seed control is unavailable, first document how the simulation's random inputs are controlled before interpreting repeats.
- PR #2 remains Draft/Open/unmerged. No merge and no GitHub Actions. Keep the deferred per-soldier “わらわら” movement-feel work separate from this tactical outcome investigation.


## 2026-12-28 follow-up: varied enemy setup tactical matrix

- Expanded the full-match comparison from one baseline setup to three controlled enemy setups: the original baseline, a vertically widened enemy line, and a staggered/retargeted enemy setup.
- Each setup runs the same three player plans: front hold, B flank while C remains with A, and B flank followed by C support reallocation. The added matrix therefore captures six additional 60-second diagnostic runs; it does not prescribe a winning strategy.
- The comparison preserves raw per-run HP, score difference, frontline gaps, routs, B route displacement/completion, C route completion, and support assignment snapshots. The varied setups require finite outcome metrics and successful B route execution; support reallocation snapshots are recorded without assuming that every altered enemy setup must produce the same tactical outcome.
- Updated the integrated E2E runner's expected embedded comparison count from 8 to 15 to match the expanded assertions.
- Randomness audit: no explicit `Math.random`, seeded-random, or random-seed calls were found in `integrated-simulator.html` or its three integrated Worker files. The existing `scenarioSeed` is included in scenario save/restore, but is not currently an active battle-randomness control in the inspected simulation path. This matrix therefore varies starting geometry and enemy target assignment rather than claiming repeated random-seed coverage.
- This remains a diagnostic regression, not a combat-balance target. Interpret score differences alongside positioning, route completion, support timing, HP, gaps, and routs; do not tune damage or victory thresholds to force a preferred result. The per-soldier “わらわら” movement-feel item remains deferred.
- Validate the consolidated code and runner change with one CircleCI run. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval.


## 2026-12-29 follow-up: section-level tactical outcome diagnostics

- Extended each of the nine tactical comparison runs (three plans × three enemy layouts) with an initial and final snapshot for all six units and all five frontline sections.
- Each section snapshot records HP, incoming pressure, disorder, facing angle, contact-pair count, and the circular mean contact angle. Each run also records deltas for HP, pressure, disorder, contact count, and facing; angular deltas are normalized to the shortest signed turn.
- The diagnostic captures state immediately before the fixed-tick simulation and after it stops. It does not change movement, combat, AI, damage, rout thresholds, or victory rules.
- Added one regression assertion requiring all nine runs to contain six units × five sections with finite numeric deltas (270 section records per snapshot set). The embedded comparison count therefore increases from 15 to 16; the CircleCI runner expectation is updated in the same batch.
- Interpretation guard: a section's contact-angle mean is null when no contact pair exists; it is descriptive geometry, not proof of a successful flank. Compare section HP/disorder/pressure changes alongside B's displacement and support timing. This remains a single-run diagnostic matrix, not repeated-seed statistical evidence.
- Validate the simulator, runner, and this roadmap update together in one CircleCI run. PR #2 remains Draft/Open/unmerged; do not merge without explicit user approval. GitHub Actions remains unused.


## 2026-12-29 follow-up: section diagnostics reviewed (CircleCI 36/36)

- The supplied CircleCI artifact matches commit `eb5555e9d252165d8f91f38fcb3c796481631166`. The run completed at `2026-12-28T16:01:19.721Z` with **36 PASS / 0 FAIL**. Formation layout and route polyline regressions, No.355 browser workflow, and Integrated Chromium E2E all completed. The summary reports no uncaught page/console errors and no failed network/Worker requests.
- The embedded tactical comparison passed **16/16** assertions. It confirms all nine cases (three player plans × three enemy layouts) captured six units × five sections with initial/final/delta metrics. The artifact contains the detailed section metrics for the three standard-layout plans; the two additional layouts also report finite scores and route/support state.
- Important scope correction: the three standard tactical diagnostics stop at **60 simulated seconds while the simulation is still running** (`running=true`). These are controlled 60-second outcome snapshots, not completed matches and not final victory results. The separate player-issued B-flank match below does run to a terminal result.
- Standard-layout score difference (blue minus red) and aggregate HP at the 60-second snapshot:
  | Plan | Blue HP | Red HP | Score difference |
  |---|---:|---:|---:|
  | Front hold | 1450.8 | 1462.9 | -0.2425 |
  | B flank, C stays with A | 1319.3 | 1430.6 | -2.2258 |
  | B flank, then C supports B | 1400.3 | 1365.2 | +0.7023 |
- Section-level evidence explains the difference. In the B-only flank, B loses about **180.7 HP** across its five sections, compared with about **99.7 HP** when C is reassigned to support B. B's aggregate incoming-pressure delta falls from about **3.15** to **1.55**. In the same comparison, enemy X loses about **69.4 HP** under B-only flank and about **134.8 HP** with the support reallocation. These are measured deltas from one run per condition, not expected values or universal balance claims.
- The timing/assignment contract is confirmed: B's flank route completes at about **8.27s** after moving **408.4px**; C's support route completes at about **15.30s**, switching from A to B. At that snapshot the support pressure factors are A=1.00 / B=0.55. This supports the intended tactical interaction: sending B around alone exposes it, while reallocating C changes both B's losses and the pressure inflicted on the enemy.
- The widened and staggered enemy-layout score differences were respectively: wide `[-0.2245, -2.0682, +0.5598]`; priority `[-0.2208, -2.3488, +0.4814]` for [hold, flank, flank+support]. The same qualitative ordering appears in these two altered layouts, but each condition is still a single deterministic run.
- Interpretation limits: no active battle RNG/seed control was found in the inspected simulation path; `scenarioSeed` is save/restore metadata, not a verified battle-randomness control. The matrix varies enemy geometry/target assignment, not random seeds. Section indices 0–4 are reported as engine slots; do not assign front/rear meanings without checking their mapping. Contact-angle means are descriptive geometry, not proof of a successful flank.
- Decision: the tactical interaction is now demonstrably present in the diagnostic model, so do **not** change combat damage, rout thresholds, or victory rules based on this one matrix. Next gameplay validation should repeat the three plans with a deliberate deterministic scenario-control mechanism (or otherwise document the exact fixed conditions), and add player-visible evidence that a learner can recognize the exposed flank and the benefit of support. Keep the per-soldier delayed “わらわら” movement-feel item separate.
- PR #2 remains Draft/Open/unmerged. This documentation update is part of the same validation record; the resulting commit must pass CircleCI before treating the updated branch as green. GitHub Actions remains unused.

## 2026-12-29 follow-up: tutorial implementation acceptance plan

- CircleCI for the preceding campaign-design commit 77cb995659a2356424cd6249b7c2d5db268e558e passed (ci/circleci: formation-tactics-e2e success).
- The campaign design now distinguishes the existing automatic positional support mechanic from a nonexistent explicit support command. The tutorial teaches moving C so its visible support connection changes from A to B, including the cost of leaving A unsupported.
- Next work is a minimal, staged player-facing validation, not a combat-balance change: verify the current support line manually; improve only the selected-unit support status/line readability if needed; test support connection transitions (A-supported → unsupported → B-supported → supporter routed/reset); then add the Sergeant tutorial sequence and conduct first-time-player observation.
- Acceptance must distinguish route completion from actual side contact, and support assignment from its battlefield effect. No forced victory, kill count, fixed HP difference, or single prescribed C placement is an acceptable learning criterion.
- Keep visual state derived from the authoritative support relationship so route edits, routing, and reset cannot leave stale support lines. Prefer a small contextual support status over a new command mode or permanent debug panel.
- The next gameplay gate is human observation: can a first-time player identify who supports whom, notice that A loses support when C moves to B, and explain the tradeoff without being told the answer? Automated tests can verify state/UI consistency but cannot establish fun or comprehension.
- Keep the per-soldier delayed “わらわら” movement-feel work separate. PR #2 remains Draft/Open/unmerged; no merge without explicit authorization; CircleCI only, no GitHub Actions.


## 2026-12-29 follow-up: player-facing support readability implementation

- Source audit confirmed that support is already rendered as a yellow dashed line with a small 「支援」 label near the supporting unit. This is ambiguous because movement routes also use yellow dashed strokes, and the label does not identify the supported unit.
- The simulation already derives support from the authoritative positional relationship (supportUnitFor); do not add a new support command or duplicate support state.
- Implemented a first readability pass: support links now use a distinct mint dashed line, an arrow toward the supported unit, and a midpoint label identifying both units (for example, C→A 支援). Movement routes remain yellow.
- Added a compact live status beside the route controls for the selected friendly unit: 味方A：Cから支援あり or 味方A：支援なし. The status is recalculated from current support relationships during drawing; it is not persisted independently.
- Extended the support regression with assertions for the selected-unit status when a supporter is present and when that connection is removed.
- This is an implementation candidate pending the full CircleCI run. The remaining human check is whether the line, arrow, label, and selected-unit status are legible in the actual play view at normal zoom, including when multiple support links overlap. If cluttered, simplify the line labels before adding more UI.
- Next gate after CI: visually inspect A-supported → unsupported → B-supported transitions, then test supporter rout/reset cleanup and run the Sergeant tutorial comprehension check. Do not tune combat values or force a victory condition.
- PR #2 remains Draft/Open/unmerged. No merge without explicit user approval; CircleCI only, no GitHub Actions.


## 2026-12-29 follow-up: support lifecycle regression coverage

- The first support-readability implementation passed the full CircleCI pipeline at commit ff759c4093110c797fe4077ee7eb2585e1db2217.
- Added two more embedded assertions: a routed supporter no longer appears as a source, and a routed selected unit reports no active support status.
- Registered the support regression in the integrated Chromium E2E runner with an expected 12/12 assertions. Previously, the helper existed in the HTML but was not part of the integrated runner's embedded test list; this change makes it an enforced CI gate.
- Reset cleanup remains a separate lifecycle check. The reset path rebuilds the unit state and returns selection to A; because the UI status is derived from the current unit positions on draw, no independent support cache should survive reset. Confirm this through the browser-level scenario after the current CI run.
- Next: inspect the 12/12 support test and all existing E2E suites, then add a browser-level assertion that reset removes prior support links and restores the default selection/status. After that, verify the tutorial sequence visually before adding tutorial-specific UI.
- PR #2 remains Draft/Open/unmerged. No merge without explicit user approval; CircleCI only, no GitHub Actions.


## 2026-12-29 follow-up: support test count correction and reset lifecycle E2E

- CircleCI status review: the support-readability commit `3d0fa1de9e6812b507d205b3168795baa1e6e464` passed. The later runner-registration commit `1768c742708f6c22f1ae0cb5a504d6f3f36590a0` and documentation-only successor `5ce6377451570f0ca87e0f8fa446ddf7c100eee1` both reported failure because the successor contains the same runner code.
- Source-level diagnosis: `runSupportTests()` contains **13** assertions (including the two routed-unit cases), but the integrated runner expected 12. The runner therefore treated a passing 13/13 helper result as a failure. Corrected the expected count to 13; no simulation behavior was changed.
- Added a browser-level reset lifecycle regression to the integrated Chromium runner. It moves C from supporting A to supporting B, selects B, verifies the visible `味方B：Cから支援あり` state and derived B←C link, then invokes the actual Reset button. After reset it verifies selection returns to A, the default A←C support connection is restored, and the temporary B←C connection is absent.
- Added a read-only test API exposing current derived support links. It does not persist support state or change the authoritative `supportUnitFor` calculation.
- This combined change is pending its next CircleCI run. If it passes, proceed to normal-zoom visual inspection of the support arrows/labels and the Sergeant tutorial's A→unsupported→B support teaching sequence. Do not add tutorial-specific UI until that visual check.
- PR #2 remains Draft/Open/unmerged. No merge without explicit user approval; CircleCI only, no GitHub Actions.


## 2026-12-29 follow-up: correct support-test geometry

- The first browser reset regression attempt failed after the test-count mismatch was corrected. Source inspection identified a geometry error in the test setup: it placed C to the **front** of B, while the support rule requires the supporter to be behind the target.
- Corrected the setup so C is placed 50 logical pixels behind B (negative X relative to B's east-facing formation), while A is no longer within C's support position. The test waits for the visible B support status before clicking Reset.
- This is a test-fixture correction only; no combat or support calculation changed.
- New CircleCI result is pending for commit `918f19e0961690b134ffe427aa01494d308930dc`. If it fails again, inspect the job's Artifacts (`summary.txt`, `no355.log`, `integrated-e2e.log`) before further edits; do not infer a cause from status alone.


## 2026-12-29 follow-up: reset E2E fixture corrected from actual CircleCI artifact

- The CircleCI artifact for commit `f1488acd0c251c182621381c1be131ad89895be9` reports **37 passed / 1 failed** in Integrated Chromium E2E. Formation layout, route polyline, No.355, all 13 support assertions, tactical comparison (16), other integrated suites, browser error checks, and Worker/network checks passed.
- The only failure was `Browser reset clears reassigned B support and restores default C-to-A support`. The artifact showed that before reset, C supported **both A and B**; after reset, A was selected but had no support link.
- Source inspection explains the mismatch: the normal reset layout places C at x=.12w and A at x=.22w, a 128px center gap at the 1280px test viewport. The support radius is <105px, so the actual reset baseline is **no support**, not C→A. The previous test's expected C→A restoration was incorrect; do not move the production default formation just to satisfy this test.
- The previous test fixture also moved C behind B while B remained only 98px below A. Because support is calculated per section (not only from unit centers), C's support radius overlapped an A section as well as B. This explains the unexpected A←C and B←C links in the artifact.
- Corrected the browser fixture in commit `879caa9b9d3695c55fbe56485c5b70f0ff399fc5`: move B 90px farther down before placing C 50px behind B, so C is within B's support range but outside every A section's support range. Reset now asserts the real default state: A selected, A reports no support, and the derived support-link list is empty.
- This is a browser-test fixture/assertion correction only. No production support logic, combat values, or default formation positions were changed.
- Next: run the full CircleCI pipeline once for `879caa9`. If it passes, perform the planned normal-zoom visual audit of support arrows/labels and then validate the Sergeant tutorial sequence. PR #2 remains Draft/Open/unmerged; no merge without explicit authorization; CircleCI only, no GitHub Actions.


## 2026-12-29 follow-up: selected-target support labels after visual review

- Reviewed all four normal-zoom screenshots from CircleCI. The support status beside the route controls correctly identifies the selected unit's supporter, and the mint links/arrows are visually distinct from yellow movement routes.
- The main readability defect is repeated midpoint labels: when C supports both A and B, or when B→A and C→B form a chain, labels sit among soldier marks and can visually collide. The screenshot confirms this is not a support-calculation defect.
- Simplified the battlefield annotation: keep every derived mint support line and arrow visible, but draw a text label only for links whose **supported target is currently selected**. The selected-unit status remains the authoritative textual summary; selecting B reveals C→B, selecting A reveals B→A. This reduces label density without hiding the tactical connections or adding a permanent panel.
- Added a compact dark backing behind the selected-target label to separate it from the grid and soldier marks. Label text remains `supporter→target 支援`; movement routes remain yellow.
- The four existing screenshot states now serve as a useful acceptance set: A selected shows only A's incoming support label; disconnected shows no support label; B selected shows C→B; the two-link chain keeps both mint links/arrows but labels only the selected A connection. The other link remains visible as a line and can be inspected by selecting B.
- This is a rendering-only change. Do not change `supportUnitFor`, support range/angle, combat pressure, default positions, or add a support command. Re-run the full CircleCI suite and inspect the refreshed four images before marking support readability complete.
- PR #2 remains Draft/Open/unmerged. CircleCI only; no GitHub Actions; no merge without explicit authorization.


## 2026-12-29 follow-up: Sergeant tutorial foundation step 1

- The four support screenshots were reviewed by a human at normal desktop zoom; the selected-target labels and mint support links/arrows are accepted as readable.
- Implemented only the first Sergeant lesson, “部隊を動かせ”, as a six-stage state machine: create a route draft, confirm Worker reservation, start movement, pause after actual displacement, edit the existing route, and confirm the edited route reservation.
- The lesson is opened explicitly from the play UI, does not lock normal controls, and does not require combat victory. Reset returns an active lesson to its first step.
- Added seven embedded state-transition assertions plus a browser check for opening/starting/closing the tutorial panel. The checks verify state conditions rather than only button clicks.
- This commit is awaiting CircleCI. Do not add lessons 2+ until the first lesson passes CI and receives a human play-through. PR #2 remains Draft/Open/unmerged; CircleCI only; no GitHub Actions; no merge without explicit authorization.


## 2026-12-30 follow-up: tutorial movement-wait race hardening

- CircleCI reported failure for commit `d3f3953085bb47a4c967da90970a036b1675fd3d`. The CircleCI job page is not accessible through the available GitHub/web connection, so the exact failing assertion has not been confirmed from its artifact; do not treat the source audit below as a proven root cause.
- Audited the new browser interaction sequence against the tutorial state machine. The lesson advances from movement observation to the pause step only after both (a) more than 0.2 seconds have elapsed and (b) the unit has displaced more than 3px from the pose captured when movement began.
- The E2E runner previously paused as soon as displacement exceeded 12px. At the default movement speed, that distance could be reached before the lesson's 0.2-second elapsed-time condition, freezing the clock and leaving the lesson on step 3. This is a concrete race in the test's wait condition.
- Hardened the browser wait to require the tutorial to be on step 3, have captured its start pose, exceed its own elapsed-time threshold by 0.25 seconds, and show more than 12px of actual displacement before pausing. This synchronizes the test with the lesson's actual acceptance condition; it changes no production simulation or tutorial logic.
- Validate this correction with CircleCI before treating the first lesson's browser flow as passing. PR #2 remains Draft/Open/unmerged; no GitHub Actions; no merge without explicit authorization.


## 2026-12-30 follow-up: first Sergeant lesson browser flow passes CircleCI

- Commit `1592fac656a1ee1672bb371ca44dd44c764ff557` passed the CircleCI job `ci/circleci: formation-tactics-e2e` (job: https://app.circleci.com/workflow/b0746b23-5515-4d3e-a618-ae5b60ffad6c/job/6e59807a-41cc-4e84-8343-f6877bf3912d).
- The browser workflow now exercises the first lesson through real Canvas pointer input: create A's route draft, confirm the route and Worker reservation, start the simulation and observe actual unit displacement, pause, then edit and confirm the route again.
- The E2E wait now synchronizes with the lesson's own elapsed-time and displacement conditions before pausing. The previous commit's race-hardening change is therefore validated by the matching successful CircleCI run.
- This is automated browser validation of the first lesson's mechanics and state transitions. It is not yet a human first-time-player usability test, nor evidence that the tutorial is engaging or understandable without guidance.
- Keep lesson 2+ deferred until the first lesson receives a human play-through. Next work should review the rendered tutorial panel and copy/flow at normal desktop and narrow/mobile viewport sizes, then arrange a short first-time-player play-through and record friction points before expanding the course.
- PR #2 remains Draft/Open/unmerged. CircleCI only; no GitHub Actions; no merge without explicit authorization.

## 17. 軍曹チュートリアルのモバイル表示E2E（2026-12-30）

- コミット：`1dee37a937a482be76936a0863b25bf6f1a7cf06`
- CircleCI：成功（`ci/circleci: formation-tactics-e2e`）
- ブラウザE2Eで軍曹チュートリアルを表示し、390px幅・844px高のビューポートで全幅、パネル、開始／閉じるボタン、説明文の表示を検査。
- 横スクロールおよびパネル・操作ボタンの画面外はみ出しがないことを自動検証。
- デスクトップ／モバイルの全ページスクリーンショットをArtifactsへ保存するよう追加：
  - `artifacts/browser-e2e/tutorial-visual-01-desktop.png`
  - `artifacts/browser-e2e/tutorial-visual-02-mobile.png`
- この検査はレイアウト寸法と表示領域の確認であり、実機での文字可読性、操作感、初見プレイヤーへの説明の自然さを保証しない。画像の目視確認と初見プレイ確認は未完了。
## 18. 2026-12-30 モバイル表示検査のCircleCI通過と次の受け入れゲート

- コミット：`068c2c338f378cf03b576f5bcca5edbd23703f7e`
- CircleCI：`ci/circleci: formation-tactics-e2e` 成功。ジョブ：https://app.circleci.com/workflow/d2f28df7-66f8-4ddf-b4e4-97b58472c4f6/job/0daa37b0-2254-4578-a1ba-77fcffd67fd8
- モバイル検査を含む最新ブランチ先端で統合E2Eが成功した。デスクトップ／390px幅のスクリーンショットはCircleCI Artifactsの `e2e-artifacts/browser-e2e/` 以下に保存される設定であることをソースとCircleCI設定の両方で確認。
- 自動検査で確認したのは横幅・パネル・開始／閉じるボタン・説明文の表示領域。スクリーンショット自体の文字可読性、折返しの自然さ、実機操作感、初見プレイヤーの理解度は未確認のまま。
- この環境からCircleCIジョブ／Artifacts画像を直接開くことはできなかった。画像を目視したと記録しない。
- 次のゲートは基礎1のデスクトップ／モバイル画像の目視確認と、未経験者による短い初見プレイ。そこで得た具体的な摩擦だけを修正する。基礎2以降はまだ実装しない。
- PR #2はDraft/Open/未マージを維持。CircleCIのみを使用し、GitHub Actionsは追加しない。


## 19. 2026-12-30 チュートリアル画面の目視確認とタッチ領域E2E

- コミット：`7cc78e12ad2ccc8af6c1be0c36ffdeaf58948d89`
- CircleCI：`ci/circleci: formation-tactics-e2e` 成功。ジョブ：https://app.circleci.com/workflow/55cf335b-06b0-4d4f-b15f-b55904c54736/job/e7f2a78c-7603-4cf5-9a6d-4260ee59d38f
- モバイル時の軍曹チュートリアル開始／閉じるボタンに最小高さ44pxを設定し、E2Eで高さ・幅とも44px以上であることを検査。
- ユーザー提供のデスクトップ／390px幅モバイル画面を目視確認。初期表示では操作欄・チュートリアル・戦場・状況表示の階層が保たれ、横方向の崩れや明白な重なりは見られない。モバイルでは操作欄が縦に折り返され、チュートリアル操作ボタンも表示されている。
- この目視確認は静止した初期画面の確認に限る。実機でのタップ感、スクロール中の使い勝手、初見プレイヤーが説明を理解して完走できるかは未検証。
- 次の受け入れゲートは基礎1「部隊を動かせ」の初見プレイ。具体的なつまずきを記録してから必要な修正を行い、基礎2以降はまだ実装しない。
- PR #2はDraft/Open/未マージを維持。CircleCIのみを使用し、GitHub Actionsは追加しない。


## 20. 2026-12-31 軍曹チュートリアルの画面表示遷移E2E

- コミット：`2a37f11fa36b45087bc4b9421a9b2fb6019322ed`
- CircleCI：成功。ジョブ：https://app.circleci.com/workflow/d264624c-cec7-4be7-a66b-f5fec3a97bff/job/252aa727-d5ce-44ff-bafc-affff3c5cf40
- 既存E2Eが実際のCanvasドラッグ、Worker予約、移動、一時停止、経路編集、再予約を通じて6段階の内部状態遷移を検査済みであることを再確認。
- 追加で、教練開始時、経路作成後、Worker予約後、移動・一時停止後、経路編集後、最終予約後の各段階について、画面上の進捗ラベルと軍曹メッセージが期待値に切り替わることをE2Eで検査。
- CircleCI結果：成功（`ci/circleci: formation-tactics-e2e`）。
- この検査は表示状態の機械的整合性を保証するもので、文章の分かりやすさや初見プレイヤーの理解を保証しない。初見プレイ／実機操作確認は引き続き未完了。
- 基礎2以降は初見プレイで得た具体的な摩擦を整理するまで実装しない。PR #2はDraft/Open/未マージを維持し、CircleCIのみを使用。


## 21. 2026-12-31 移動中のチュートリアル表示E2E

- コミット：`1d67244afc45b65d7b8b790fc7d247e24d564e79`
- CircleCI：成功。ジョブ：https://app.circleci.com/workflow/091401ac-b49b-43d1-bbca-444bca60f912/job/9ecfa80d-43c5-4e9e-a470-e2d9a94e4c07
- 部隊が実際に移動している間に、軍曹の表示が「課題 4/6」と移動観察・一時停止の説明に切り替わっていることをブラウザE2Eで追加検査。
- これにより、開始、経路作成、予約、移動中、停止後、経路編集、修正予約・修了の画面表示を、実際の操作フローに沿って検査する。
- CircleCI結果：成功（`ci/circleci: formation-tactics-e2e`）。
- 自動検査は表示文言と進捗状態の一致を確認する。初見プレイヤーの理解、説明の自然さ、実機操作感の代替にはならない。初見プレイ確認は引き続き未完了。
- 基礎2以降は初見プレイで具体的な摩擦を確認するまで実装しない。PR #2はDraft/Open/未マージを維持し、CircleCIのみを使用。


## 22. 2026-12-31 地形プロトタイプの着手条件整理

- 調査資料：`docs/research/ancient-military-and-map-design-research.md` の第18節に、最初の地形マップ仕様・データモデル案・E2E受け入れ条件を追記。
- 最初の対象は「平地＋丘＋迂回路＋出口の平地」に限定する。河川・森林・峠は同時実装せず、地形要因を切り分ける。
- 初期段階では地形を描画し、通行不可領域と通路幅を扱う。地形による攻防倍率や損害変更は入れない。
- 受け入れ条件は、兵士スロット単位の通行判定、狭路での陣形幅制限、出口での再編、経路編集後の再判定、既存平地E2Eの維持。
- 既存Worker予約・陣形スロット生成・経路編集の責務をコード上で再確認してから実装範囲を決める。現時点では地形機能の実装着手・完了とは扱わない。
- 次の作業ゲート：コード上の経路予約／陣形配置の接点を特定し、最小の地形データ構造を既存設計に合わせて決定する。その後、地形描画のみの試作へ進む。
- 調査仕様の追記コミット：`6dfb842a4d20a33b800b2c9ced84fea6fe48ab8a`。CircleCIの当該コミット結果は確認待ち。
- PR #2はDraft/Open/未マージを維持。CircleCIのみを使用し、GitHub Actionsは追加しない。


## 23. 2026-12-31 追加要素のコンセプト整合性監査

### 監査対象

既存の企画・実装仕様・操作設計・ゲーム性監査・地形検証・戦術検証・α版ロードマップ・軍曹チュートリアル資料と、2026-12-31に追加した古代軍事資料／マップ設計調査の第12〜19節を照合した。No.別の検証記録は機能系列ごとの証跡として扱い、PASS数を面白さや完成度の根拠に置き換えない。

### 結論

- ゲームの核「陣形を作り、ぶつけ、崩し、立て直す」は維持する。
- 史料調査は戦闘・マップの発想源として残すが、史料にある制度・兵種・地形効果をそのままゲームへ移植しない。
- 地形は戦術判断を支える将来のマップ設計要素であり、現行α版の必須機能・直近の実装対象へ昇格させない。
- 第18節の地形プロトタイプ案は実装決定ではなく、将来の独立試験案へ位置づけを変更。第19節の採用ゲートを優先する。
- 地形の視界・隠蔽・補給・攻城・拠点占領・一律攻防補正・自動迂回は初期α版に含めない。
- 将軍・兵種の能力や相性を主な勝ち筋にしない。将軍は補助要素、兵種は陣形と戦術の違いを読みやすくする範囲に抑える。
- 地形による隊列制約を将来試す場合も、プレイヤーの描いた移動線と陣形の意図を上書きしない。通れない場合は理由を示し、プレイヤーが経路を修正できるようにする。
- 兵士単位の内部判定を増やしても、兵士個別操作を増やさない。兵士の「わらわら」した個別移動表現も、既存の陣形・移動の遊びを補強する範囲で扱う。

### 既存の優先順位との整合

1. 現行の部隊命令・陣形・接触・支援・突破・再編・勝敗の一連の体験を安定させる。
2. 軍曹チュートリアル基礎1を人間が初見で遊び、操作・理解の具体的な摩擦を確認する。自動E2Eは人間プレイの代替にしない。
3. その結果に基づいて基本UI・操作・戦術の読みやすさを改善する。
4. 既存の戦術ループが成立した後、必要性が確認できた場合だけ、地形の視覚表現・マップ構成を独立試験する。
5. 地形を含む新要素は、面白さへの寄与が人間プレイで確認されるまでα版必須機能にしない。

### 次の作業ゲートの変更

第22節で記録した「経路予約／陣形配置の接点調査」は、地形実装の準備としては先行しない。既存のE2E・移動予約・陣形配置の不具合監査に必要な範囲でのみ実施する。地形のためだけのデータ構造変更やコード改修は保留する。

### 監査後の扱い

- 研究資料：保持する。マップの戦術的な問いを考えるために参照する。
- 地形プロトタイプ：保留。α版の基本ループと人間プレイ確認後に再評価する。
- 河川・森林・峠・攻城・補給：研究候補のまま。現行実装計画へ追加しない。
- 追加兵種・将軍コンボ：拡張候補のまま。中心要素へ昇格させない。
- PR #2：Draft/Open/未マージを維持。CircleCIのみを使用し、GitHub Actionsは追加しない。

この監査は仕様・資料の整合性判断であり、地形機能の実装やプレイテストの合格を意味しない。
