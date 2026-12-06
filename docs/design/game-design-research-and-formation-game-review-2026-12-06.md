# ゲームデザイン研究と陣形ゲームへの適用（2026-12-06）

## 0. 目的と結論

本資料は、実装済みロジックの内部評価とは別に、ゲームデザインの理論・開発者の講演／ポストモーテム・プレイヤー体験研究を収集し、現在の陣形ゲーム企画を外部の視点から点検したもの。

**結論：現在の企画の核はゲームデザイン上の有力な方向性を持つ。ただし、内部シミュレーションの精密さを増やすことが、面白さや戦略性の証明にはならない。次の開発では「プレイヤーに意味のある判断を、理解できる情報と少ない操作で生み、その結果を返す」ことを最優先にする。**

本資料は文献・講演・公開インタビューに基づく設計監査であり、実際のプレイヤー調査や実ブラウザプレイテストの代わりではない。

## 1. 参照したクリエイター・研究

### 1-1. Sid Meier — Interesting Decisions

- 出典：[GDC 2012: Interesting Decisions](https://www.gdcvault.com/play/1015756/Do-Say-The-Right-Thing)
- 補助記事：[GDC 2012: Sid Meier on how to see games as sets of interesting decisions](https://www.gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions)

ゲームプレイを「面白い判断の連続」と捉える。判断の種類・頻度・テンポ、プレイヤーに必要な情報、行動に対するフィードバックが重要。選択肢が多ければよいわけではなく、複雑な判断が連続しすぎれば制御不能感を生み、単純な判断が少なすぎれば退屈になる。プレイヤーの命令をゲームが受け取ったことを、視覚・音・反応で伝えることも重要とされる。

**本企画への適用**
- 「横陣／縦深／両翼」という名前の選択肢ではなく、選択した結果に異なる利点・代償が発生しなければならない。
- 部隊を動かした結果、どこが薄くなり、どこに圧力が集まり、敵がどう反応したかを返す。
- 命令が受理されたこと、移動・再編が始まったこと、接敵したこと、狙った場所が崩れたことを画面で認識できるようにする。
- Pauseを使って考える時間と、リアルタイムで戦場が変化する時間の配分を検証する。

### 1-2. Raph Koster — A Theory of Fun for Game Design

- 出典：[A Theory of Fun公式サイト](https://www.theoryoffun.com/)
- 本人の解説：[Raph Koster: The Nature of Gaming](https://www.raphkoster.com/games/interviews-and-panels/raph-koster-the-nature-of-gaming/)
- 最近の振り返り：[RePlay interview: The Puddle, the Splat, and the Droplets](https://www.raphkoster.com/replay-interview-the-puddle-the-splat-and-the-droplets/)

ゲームの面白さを、プレイヤーが仕組みのパターンを認識し、理解し、習熟することと結びつける。内部のアルゴリズムを暗記させるのではなく、プレイヤーがシステムの働きを直感的に理解できるようにする。なお、Koster自身も楽しさには学習・習熟以外に、安心感や反復・瞑想的な体験などの幅があると補足している。

**本企画への適用**
- 「正面を押すだけでは崩せない」「敵を拘束して側面へ圧力を集中すると崩れる」という戦術パターンをプレイヤーが発見できるようにする。
- 失敗も、なぜ失敗したかを学べる必要がある。見えない数値や説明されない乱数で負けた印象を避ける。
- 戦場の状態は、まず「維持／圧迫／崩壊」のような直感的な段階で読めるようにし、内部の区画HP・圧力・乱れは補助情報に留める。
- プレイヤーが「次は別の陣形で試したい」と思える再現可能な学習サイクルを作る。

### 1-3. Jesse Schell — The Art of Game Design: A Book of Lenses

- 出典：[Jesse Schellインタビュー](https://www.invenglobal.com/articles/315/inven-global-meets-jesse-schell-of-the-art-of-game-design)
- 参照箇所：[Meaningful Choices（公開PDFの該当章）](https://scharloth.w.waseda.jp/game/docs/schell.pdf#page=256)

「レンズ」は、ゲームを一つの正解理論で判断せず、複数の問いから見直す方法。意味のある選択には、結果に実質的な違いが必要。常に最善となる支配的戦略が存在すれば、他の選択肢は実質的な選択ではなくなる。

**本企画への適用**
- 同じ兵数・兵種でも、形状・向き・接触位置・支援関係で結果が変わるかを検証する。
- ただし、固定的な「陣形Aは陣形Bに勝つ」という単純な相性表にしない。敵の配置、戦場の幅、接触の偏り、他部隊の支援によって選択理由が変わるようにする。
- どの陣形にも使いどころと代償を作り、いつでも一つの形が最善になる状態を避ける。
- 選択肢の数を増やすより、各選択肢が実際に違う戦場を生むことを優先する。

### 1-4. Subset Games — Into the Breach / FTL

- 開発者講演：[GDC: Into the Breach Design Postmortem](https://www.gdcvault.com/play/1025772/)
- 講演紹介：[How Subset Games designed Into the Breach](https://www.gamedeveloper.com/design/video-how-subset-games-designed-i-into-the-breach-i-)
- 開発者インタビュー：[Road to the IGF: Subset Games' Into the Breach](https://www.gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-)
- Justin Ma講演記録：[Design Lessons from FTL and Into the Breach](https://prepublish.ai/youtube-transcript/4LDazcvZwzI)

『Into the Breach』では敵の行動予告が戦術の中心となり、プレイヤーは敵の意図を見て対策を選ぶ。開発では、当初の大きな戦略マップや管理要素を試した後、面白さが弱いと判断した仕組みを削り、戦闘の核へ集中した。情報を一目で理解できるUIの必要性が、マップや武器のルールの単純化にも影響した。開発者は「AIが賢いから面白い」構造ではなく、敵の行動が読み取れ、プレイヤーがその状況を攻略すること自体に面白さを置いた。

**本企画への適用**
- 敵AIの賢さや内部判断の複雑さを、面白さの代替にしない。
- 敵がどこを守ろうとしているか、どこに攻撃を集中しているか、次にどこが危険かを予測できる表現を検討する。
- 開発用テストボタン・内部設定と、通常プレイに必要な情報を分離する。
- 面白さに寄与しないリアリズム・管理要素・操作は、実装済みでも削除・簡略化の対象にする。
- ただし本作はリアルタイムの陣形戦なので、敵の全行動を完全予告する『Into the Breach』方式をそのまま採用する必要はない。予兆・傾向・危険度など、読み取れる範囲を選ぶ。

### 1-5. Fabian Fischer — Criteria for Strategy Game Design

- 出典：[Criteria for Strategy Game Design](https://www.gamedeveloper.com/design/criteria-for-strategy-game-design)

戦略ゲームを「意思決定の競争」として評価し、判断の面白さ、判断の密度、透明性、エレガンス、多様性、一貫性、創造性、バランスなどを論じる。

重要な点：
- 判断には、選択を支える情報が必要だが、最適解が完全に確定していてもいけない。
- 選択には結果・代償が伴わなければならない。
- 透明性とは、正解を教えることではなく、現在の状況がどう生まれ、選択肢が何で、直近の結果がどうなるかを理解できること。
- 簡単な要素の組み合わせから、創発的な深さが生まれることが望ましい。
- 中心メカニズムと関係の薄い機能は削除候補。
- 多様な状況が生まれ、プレイヤーが経験から経験則を作り、それを状況に応じて更新できることが重要。

**本企画への適用**
- 戦場を読めるが、勝つ方法が一つに固定されない情報設計にする。
- 一時停止・命令・結果確認を通じ、無意味な待ち時間や頻繁な微調整を減らす。
- 陣形、兵種、支援、地形、敵反応を独立した機能として増やすのではなく、局所的な前線の維持・崩し・立て直しに相互作用させる。
- プレイヤーの自由描画は、見た目だけでなく、前線幅・密度・弱点・旋回時間などの意味ある違いにつなげる。

### 1-6. 初回プレイ体験の研究 — Cheung, Zimmermann, Nagappan

- 出典：[The First Hour Experience: How the Initial Play can Engage (or Lose) New Players](https://www.microsoft.com/en-us/research/publication/the-first-hour-experience-how-the-initial-play-can-engage-or-lose-new-players/)
- CHI PLAY 2014 / ACM

初回プレイは、プレイヤーが継続するかどうかを決める重要な時間。最初からすべての面白さを見せるだけでなく、興味を引く出来事や、ゲームを理解するための情報を提供することが継続意欲に関係すると論じる。

**本企画への適用**
- 初回に6兵種・4将軍・多数の設定・陣形編集・経路編集を一度に提示しない。
- 最初のシナリオは、少数部隊と少数命令で「敵の弱点を見つけて崩す」経験を提供する。
- 最初の戦闘の後に、何が起きたか・次に何を試せるかを理解できるようにする。
- 初見プレイヤーが説明なしで何を理解し、どこで迷ったかを実際に観察する。

## 2. 外部基準と現行企画の照合

| 評価軸 | 現在の企画・実装 | 判定 | 必要な検証 |
|---|---|---|---|
| 意味のある判断 | 陣形・移動・支援・再編・側面攻撃を設計 | 有望だが未証明 | 選択によって戦況と代償が変わるか |
| 結果のフィードバック | 局所圧力・崩壊・穴・突破の内部状態あり | 高リスク | プレイヤーが視覚だけで変化を認識できるか |
| パターン学習 | 拘束→側面→局所崩壊という仮説 | 有望だが未証明 | 初見でも因果を理解し、次に再現できるか |
| 選択肢のバランス | 複数陣形・兵種・将軍を実装 | 未証明 | 支配的な陣形・兵種・戦法が存在しないか |
| 戦略の透明性 | 多数の内部状態・係数を持つ | 高リスク | 結果の原因が読め、かつ正解を教えすぎないか |
| エレガンス | 兵士単位・区画単位・支援・予約など複雑な仕組み | 要整理 | 少数の基本ルールから戦術的な深さが生まれるか |
| 創発性・多様性 | 自由描画・複数部隊・接触・支援・敵反応 | 有望だが未証明 | 同じ攻略の繰り返しにならず、状況に応じて判断が変わるか |
| 操作効率 | マウスによる陣形・経路編集、Pause／速度変更 | 高リスク | 命令回数・誤操作・判断に使える時間 |
| 初回プレイ | 現在は開発・検証用パネル中心 | 未達 | 最初の1試合で理解・達成感・再挑戦意欲が生まれるか |
| 中心機構との一貫性 | 陣形・前線・支援・再編を統合 | 要監査 | 各機能が「陣形を作り、ぶつけ、崩し、立て直す」に寄与するか |

## 3. 現企画に対する重要な判断

### 3-1. 企画の核は維持する

「兵が強いから勝つのではない。あなたの戦術で戦う」「陣形を作り、ぶつけ、崩し、立て直す」という方向性は、意味のある判断・学習・創発性を作れる可能性がある。

特に、複数部隊を使って一方で敵を拘束し、別の場所に圧力を集中し、戦場の形を変える体験は、このゲーム固有の強みになり得る。

### 3-2. 内部のリアルさを面白さと取り違えない

兵士ID、接触距離、区画HP、圧力、乱れ、支援係数、再編経路予約などは、内部システムの実装詳細である。これらの数値が正しく計算されても、プレイヤーが判断できる情報・結果・手応えにつながらなければゲームの価値にはならない。

内部の精密さは、プレイヤーに見せる複雑さではなく、少ない命令から自然な戦場の変化を生み出すために使う。

### 3-3. リアルタイムの忙しさを戦略性と取り違えない

常に画面を見て細かく命令し続けることは、戦術的な深さとは限らない。Pauseを使って戦況を読み、少数の命令を出し、結果を観察する時間構成を優先する。

ただし、すべてを止めて最適解を計算するゲームにするか、時間圧力を残すかは、実際に遊んで面白さを比較して決める。

### 3-4. 自由描画を「意味のある選択」にする

自由に線を描けること自体は、操作上の特徴であって戦略の深さの証明ではない。描いた線が部隊の幅・密度・前線の形・側面の弱さ・旋回負荷などに影響し、その違いが戦闘結果に現れる必要がある。

また、毎回すべてを描かせるのではなく、プリセットや既存陣形の編集で意図を素早く表現できるようにする。

### 3-5. 敵AIは「賢さ」より「読み取れる反応」を優先する

敵が最適行動を選ぶことより、プレイヤーが敵の狙い・弱点・反応を読み取れることを優先する。敵の行動が不透明なまま強いと、敗北は戦術の失敗ではなく理不尽なAI判定に見える。

敵はプレイヤーの集中攻撃に対して守備を寄せる、支援を切る、弱い側面を補うなどの反応を示す。ただし、その反応には予兆や読み取れる傾向を与え、プレイヤーが再対応できるようにする。

## 4. No.296〜299に追加する検証観点

### No.296：戦術ループ
- 弱点を発見するための視覚情報は十分か。
- A部隊が敵を拘束し、B部隊が側面攻撃することで、狙った局所崩壊が発生するか。
- 敵が守備を寄せる／反撃するなどの反応を読み取れるか。
- 正面攻撃・側面攻撃・支援切断・予備投入がそれぞれ違う結果を生むか。
- プレイヤーが結果の原因を説明できるか。
- 命令を出してから結果が見えるまでの時間が長すぎないか。

### No.297：陣形の選択価値
- 横陣・縦深・中央集中・両翼が同じ条件で異なる利点と代償を生むか。
- 形状差が単なる係数差ではなく、接触幅・密度・局所弱点・支援・再編に現れるか。
- どの陣形にも有効な状況があり、常時最善の陣形がないか。
- プレイヤーが状況を見て陣形を変える理由を理解できるか。

### No.298：操作効率・透明性
- 最初の有効な命令までの時間、命令回数、誤操作数を記録。
- 兵士単位・区画単位の情報を通常画面に出しすぎていないか。
- 味方の命令受理、移動開始、接敵、局所崩壊、支援切断を視覚的に認識できるか。
- テスト用UIを通常プレイから分離できているか。
- Pause中に考え、再生して結果を見るサイクルが快適か。

### No.299：初見プレイ
- 事前説明を最小限にし、初見プレイヤーの最初の1試合を観察。
- 敵の弱点・味方の危機・命令の結果を自分で発見できるか。
- 戦闘後に勝敗の理由を説明できるか。
- 別の陣形や戦術を試したいと思うか。
- 分からなかった操作・表示・概念を記録し、説明を増やす前にUIやルールを簡略化できないか。

## 5. 今後の優先順位

1. **プレイヤーが戦場を読めること**：維持／圧迫／崩壊、弱点、支援、敵の狙いを視覚化する。
2. **少数の命令で戦術が成立すること**：拘束・側面・支援・予備の一連の流れを操作できる。
3. **選択による結果の違い**：陣形・攻撃方向・支援配置が戦場を変える。
4. **結果を学習できること**：成功・失敗の因果を理解できる。
5. **初見プレイの成立**：最初の一戦で理解と再挑戦意欲を生む。
6. その後に兵種・将軍・地形・リアリズムの詳細を再調整する。

## 6. 参照資料一覧

- Sid Meier, GDC 2012, [Interesting Decisions](https://www.gdcvault.com/play/1015756/Do-Say-The-Right-Thing)
- Game Developer, [GDC 2012: Sid Meier on interesting decisions](https://www.gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions)
- Raph Koster, [A Theory of Fun](https://www.theoryoffun.com/)
- Raph Koster, [The Nature of Gaming](https://www.raphkoster.com/games/interviews-and-panels/raph-koster-the-nature-of-gaming/)
- Jesse Schell, [Interview on The Art of Game Design](https://www.invenglobal.com/articles/315/inven-global-meets-jesse-schell-of-the-art-of-game-design)
- Jesse Schell, [The Art of Game Design: Meaningful Choices](https://scharloth.w.waseda.jp/game/docs/schell.pdf#page=256)
- Matthew Davis / Subset Games, [Into the Breach Design Postmortem](https://www.gdcvault.com/play/1025772/)
- Justin Ma / Subset Games, [Design Lessons from FTL and Into the Breach](https://prepublish.ai/youtube-transcript/4LDazcvZwzI)
- Fabian Fischer, [Criteria for Strategy Game Design](https://www.gamedeveloper.com/design/criteria-for-strategy-game-design)
- Gifford Cheung, Tom Zimmermann, Nachi Nagappan, ACM CHI PLAY 2014, [The First Hour Experience](https://www.microsoft.com/en-us/research/publication/the-first-hour-experience-how-the-initial-play-can-engage-or-lose-new-players/)

---
本資料は公開講演・記事・研究をもとにした設計上の解釈であり、各著者の理論を唯一の正解として扱うものではない。最終判断は実際のプレイテストで行う。
