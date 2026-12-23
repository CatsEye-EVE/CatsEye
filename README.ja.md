# Cat's Eye：EVE Online のマップとナビ

**ひとつのマップで、すべてのルートを。ニューエデンのすべてを。**

[English](README.md) · [한국어](README.ko.md) · 日本語 · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.3.0 · コープ・アライアンスの90日分析、キル・ロスのグラフ、メンバー特典の追加](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.3.0)**

- コープ・アライアンス分析が、直近90日の公開キルメールをすべて読みます。対象は90日間で1,000件以上のグループで、それより小さいグループは最新のキルメールを1,000件まで読みます。これまでは最新200件で、大きなアライアンスでは数時間分でした。
- キル・ロスとISKの撃破・損失を、分析結果の一番上に左右の棒グラフで表示します。ソロ、少人数、直近7日の記録も同じグラフです。
- ドクトリンはRubyで最大6件、Obsidianで最大12件まで表示します。
- 活動の多いパイロットはキルメールを200件ではなく最大800件まで読み、活動時間、よく乗る艦、仲間をより正確に示します。
- サブをより多く見つけます。似た名前、同じフィットで一緒に失った艦、一日の最初と最後の戦闘の時刻が新しい手がかりです。
- 同じキルメールに出たことのないサブも見つけます。IDが近く、同じ瞬間に同じコーポへ加入したキャラクターです。メンバーの半数以上が一人のプレイヤーに見えるコーポは、そう表示します。
- メインをより多く特定します。1か月以上先に作られ、キルが5倍以上のキャラクターをメインと見なします。
- 大きなアライアンスのパイロットを分析すると画面が数秒止まる問題を減らしました。
- 無料プランの機能はそのままで、メンバー特典を増やしました。パイロット分析でRubyはよく交戦する相手を、Obsidianは増援の分析とサブキャラの詳細分析まで表示します。Silverでは隠されたカードに件数だけが出ます。
- マップにもメンバー特典があります。周辺の危険通知は3ジャンプからRubyで10、Obsidianで20ジャンプまで、追跡対象は50件から100件、200件まで増えます。追跡通知を近距離に限定でき、Obsidianではリストを一括登録してコープの仲間にコピーできます。
- メンバーシップの案内をISK寄付という表現にそろえました。
<!-- release:end -->

Cat's Eye は EVE Online の無料マップ兼ルートプランナーです。ブラウザでもデスクトップアプリでも使えます。ルートを引くと、その道のゲートキャンプやローミングギャングが一緒に表示されます。キャピタルのジャンプルートはドックできるシステムを優先し、テーラやターナーを通る近道があれば知らせ、運送の前には5つのハブの相場を並べて比べられます。

## すぐに使う

| Web版 | デスクトップアプリ |
|---|---|
| **[マップを開く](https://catseye-eve.github.io/CatsEye/)** | **[最新版をダウンロード](../../releases/latest)** |
| インストール不要。キルメールの集計は3時間ごとに作り直します。 | Windows 10/11、macOS 13以降、Linux x64。90日分のキルメールを PC で読み込み、オフラインでも開けます。 |

ウェブ版の初回は紹介ページが開きます。地図を開いて始めましょう。 デスクトップ版は初回の同期後、日ごとのキルメール集計を再利用し、抜けている日を再取得します。

マップ、ルート検索、公開価格、計算機はログイン不要です。個人資産、ウォレット取引、契約の表示には EVE SSO でのログインと各権限の承認が必要です。

![Cat's Eye の画面](assets/demo-ja.webp)

## できること

### マップとルート

- **[ルートを作る](https://catseye-eve.github.io/CatsEye/guide-ja.html#route)**: 最短ルートと安全ルートを並べて表示。経由地は20か所まで入れられ、ジャンプが最も少ない順に並べ替えます。避けるシステムの指定や、テーラ・ターナーの近道(ワープ先のシグネチャ付き)も使えます。「反乱ローセク(バブル)」をオンにすると、バブルと爆弾が使えるローセクを避けます。残りジャンプとこの先の危険は、小さなウィンドウでゲームの横に置けます。
- **[キャピタルのジャンプルート](https://catseye-eve.github.io/CatsEye/guide-ja.html#jump)**: ジャンプパネルに出発と到着を入れると、艦種とスキルに合わせて射程を計算し、ドックできる所を優先してジャンプルートを組みます。ジャンプごとの待ち時間と到着時の疲労も出ます。
- **[エージェントを探す](https://catseye-eve.github.io/CatsEye/guide-ja.html#agents)**: レベル・勢力・部門を選ぶと、近い順に探します。
- **[描画と共有ルーム](https://catseye-eve.github.io/CatsEye/guide-ja.html#draw)**: マップに作戦を描き、暗号化されたルームでフリートと共有します。

### インテルと戦闘

- **[ゲートキャンプとガンク](https://catseye-eve.github.io/CatsEye/guide-ja.html#camps)**: zKillboard のライブキルフィードから、ロー・ヌルのゲートキャンプとハイセクのガンクをマップと自分のルートに表示します。
- **[ライブキルと戦闘](https://catseye-eve.github.io/CatsEye/guide-ja.html#live)**: 直近1時間のプレイヤーキルをすべて地図に表示。進行中の戦闘は双方の陣営まで、ローミングギャングは通った道まで描きます。
- **[Dスキャン・ローカル情報](https://catseye-eve.github.io/CatsEye/guide-ja.html#intel)**: Dスキャンやローカルのリストを一つの欄に貼れば自動で見分けてまとめます。EVEでログインすると、その下のローカル脅威分析で、誰が危険で誰が一緒に動くかがわかります(1日3回)。[戦闘ログ分析](https://catseye-eve.github.io/CatsEye/guide-ja.html#pvp)はゲームログやキルメールから、ダメージ、DPS、命中率、相手を整理します。
- **[パイロット・コープ分析](https://catseye-eve.github.io/CatsEye/guide-ja.html#opi)**: EVEでログインしてパイロットを入れると、危険度、活動時間、よく乗る艦船、失ったフィット、サブと思われるキャラクター、次の交戦の予想を表示します。コーポやアライアンスを入れると、活動時間、戦う場所、よく乗る艦船がわかり、ISKを寄付した方はドクトリンと有力FCも見られます。公開キルメールに基づき、1日にパイロット3回、コーポ・アライアンス1回です。

### 相場と資産

- **[相場と運送](https://catseye-eve.github.io/CatsEye/guide-ja.html#market)**: 5つのハブの相場を並べて比較。板、手数料を引いたマージン、ジャンプあたり利益も計算します。
- **[自分の資産](https://catseye-eve.github.io/CatsEye/guide-ja.html#assets)**: ログインすると、総資産、資産一覧、注文、取引履歴をまとめて見られます。取引・手数料・総資産の記録はこの端末に最大3年残ります。

### ワームホール

- **[ワームホールチェーン](https://catseye-eve.github.io/CatsEye/guide-ja.html#chain)**: (アルファ版) 自分のジャンプからチェーンを記録し、シグネチャ、スタティック、質量、残り時間を表示します。 Nexum のマップバックアップ（JSON）もチェーンに取り込めます。
- **[ワームホール参考表](https://catseye-eve.github.io/CatsEye/guide-ja.html#whref)**: ワームホール効果、スタティック、ワームホールの種類、質量別ジャンプ距離と、C1〜C6のスリーパーサイトのウェーブ、トリガー、ブルールートを調べられます。

### ツールと設定

- **[ユーティリティ](https://catseye-eve.github.io/CatsEye/guide-ja.html#start)**: [アイテム査定](https://catseye-eve.github.io/CatsEye/guide-ja.html#ap)、ガンク危険度計算機、[輸送レポート](https://catseye-eve.github.io/CatsEye/guide-ja.html#trip)、ワームホール参考表、PI収益計算、よくある質問を一つのタブにまとめました。ガンク計算機は「利益動機は最小」から「おいしい獲物」まで判定します。
- **[自分に合わせて設定](https://catseye-eve.github.io/CatsEye/guide-ja.html#save)**: 輸送、PvP、キャピタル、ワームホール、産業、取引向けのマップ構成をまとめて選べます。複数クライアントの起動中はマップを30または15 FPSに制限できます。通知は種類ごとに端末と[Discord](https://catseye-eve.github.io/CatsEye/guide-ja.html#discord)のどちらで受けるかを選びます。

<p><img src="assets/guide/route-en.webp" width="260" alt="反乱ローセクを避けたジタからアマメイクへのルート"> <img src="assets/guide/kills-en.webp" width="260" alt="システムでキルが起きる時間帯"> <img src="assets/guide/market-en.webp" width="260" alt="5つのハブの相場比較"></p>

<p><img src="assets/guide/opi-en.webp" width="260" alt="架空のパイロットの分析"> <img src="assets/guide/jump-en.webp" width="260" alt="ジャンプパネルに出発と到着を入れたジャンプルート"> <img src="assets/guide/home-en.webp" width="260" alt="やりたいことごとに並ぶツール"></p>

<p><img src="assets/guide/whsites-en.webp" width="400" alt="ワームホール参考表のスリーパーサイト"> <img src="assets/guide/gank-en.webp" width="400" alt="輸送艦を「おいしい獲物」と判定したガンク危険度計算機"></p>

<p><img src="assets/guide/ap-en.webp" width="400" alt="5大ハブでのアイテム査定"> <img src="assets/guide/trip-en.webp" width="400" alt="3つのルートを比べる輸送レポート"></p>

各機能は実例つきで[ガイド](https://catseye-eve.github.io/CatsEye/guide-ja.html)で順に説明しています。マップ上部の **?** ボタンからも開けます。

対応言語は日本語、英語、韓国語、ロシア語、ドイツ語、スペイン語、フランス語です。ブラウザの言語で開き、右上の地球儀メニューで切り替えられます。

## デスクトップアプリのインストール

### Windows 10/11

[最新版](../../releases/latest)から `CatsEye-<バージョン>.exe` を落として実行するだけです。インストールは要りません。まだコード署名がないので、初回は SmartScreen が警告を出すかもしれません。「詳細情報」から「実行」を押してください。ウイルス対策ソフトが exe を止める場合は `CatsEye-<バージョン>-win.zip` を落として展開し、`CatsEye.exe` を実行してください。

### macOS 13+

`CatsEye-<バージョン>-mac.dmg` を開き、CatsEye をアプリケーションフォルダへドラッグします。Apple シリコン、Intel とも使えます。Apple の公証を受けていないため、初回は起動が止められます。システム設定 → プライバシーとセキュリティで「このまま開く」を押してください。

### Linux x64

Ubuntu・Debian は `sudo apt install ./CatsEye-<バージョン>-linux-amd64.deb` でインストールし、`catseye` で起動します。Ubuntu 24.04 以降は .deb を使ってください。サンドボックスに必要な AppArmor プロファイルも入ります。その他のディストリビューションは `CatsEye-<バージョン>-linux-x86_64.AppImage` に `chmod +x` で実行権限を付けて起動します。

初回は約220MBのキルメールを読み込むので数分かかり、その後は新しい日の分だけを取ります。新しいバージョンが出るとアプリが自分でダウンロードし、左上に「アップデートを適用」ボタンを出します。4.6.0からは地図・データ・画面だけが変わるリリースを数MBで受け取るので、アプリのファイルを入れ直す必要はありません。アプリ本体が変わるまれなリリースだけ、「アップデート」ボタンで全体をダウンロードします。5.0.0はそのリリースです。

<details>
<summary>ファイルの確認とデータの保存場所</summary>

- リリースごとにファイルの SHA256 を載せています。Windows は PowerShell で `Get-FileHash CatsEye-<バージョン>.exe`、Mac と Linux は `SHA256SUMS-mac.txt` と `SHA256SUMS-linux.txt` と比べてください。
- 2.7.0 からはリリースのファイルを GitHub Actions がこのリポジトリのソースからビルドし、署名付きのビルド証明を付けています: `gh attestation verify CatsEye-<バージョン>.exe --repo CatsEye-EVE/CatsEye`
- 実行前に virustotal.com で調べることもできます。
- Mac はシステム設定の代わりに、ターミナルで `xattr -dr com.apple.quarantine /Applications/CatsEye.app` を実行しても開けます。
- データ(約50MB)は `%APPDATA%\CatsEye`(Windows)、`~/Library/Application Support/CatsEye`(macOS)、`~/.config/CatsEye`(Linux)に保存されます。

</details>

## ログインは任意

マップ、ルート検索、公開価格、計算機はログイン不要です。個人資産、ウォレット取引、契約の表示には EVE SSO でのログインと各権限の承認が必要です。 何も選択しない場合はキャラクターの本人確認のみ行います。ログイン後にキャラクターメニューから権限を追加できます。キルメールと注文は各機能で個別に許可します。

Web版での新しいログインはタブを閉じると終わります。デスクトップアプリはOSの保護機能で暗号化してログインを保管します。5.0.0より前のWeb版のログインは「この端末ですべてログアウト」を選ぶまで続きます。 通常のトークンは EVE ログインと ESI にのみ送ります。鍵付きルームへの入室時は別の publicData トークンを暗号化して確認担当の参加者に送ります。 メール、連絡先、コーポの権限は求めません。詳しくは[ガイド](https://catseye-eve.github.io/CatsEye/guide-ja.html#login)をご覧ください。

## プライバシー

キャラクターの記録は端末に保存されます。初期設定では接続数カウンターが一時ID、言語、バージョン、ウェブ・アプリの区別を公開MQTT中継サーバーに送信します。カウンターから無効にできます。

<details>
<summary>どこに何を送るか、すべて見る</summary>

| 送り先 | 内容 | いつ |
|---|---|---|
| ESI、EVE-Scout、EVE Ref、zKillboard、Fuzzwork、このリポジトリ | 公開ゲームデータの取得 | 開いたときと更新のとき |
| ESI（Fenris） | Dスキャン・ローカル情報に貼り付けたキャラクター名 | ローカル名簿を貼り付けたとき（自動照会をオフにするとローカル照会を押したときだけ） |
| zKillboard | Dスキャン・ローカル情報のキャラクターID（60人まで） | ランサー・ジャンプ輸送艦の確認を押したときだけ |
| ESI（Fenris）、zKillboard | パイロット・コープ分析に入力した名前 · 分析するパイロットと一緒に動く、または自己紹介に書かれたキャラクターのID、ローカルのリストにいるパイロットのID | パイロット・コープ分析またはローカル脅威分析を押したとき（ログインが必要）。ローカルのリストとDスキャンの両方を貼ると、艦船と照合するため15人まで |
| Fenris eveonline.com | 海賊の反乱状況の取得 | デスクトップアプリのみ、開いたときと更新のとき。Web版はサイト生成時の値を使用 |
| 公開 MQTT 中継サーバー | 接続人数用のランダムな番号1つ、30秒ごと。3分ごとに同じ番号に画面の言語、Cat's Eyeのバージョン、ウェブかアプリかを付けてもう一度 | ページを開いている間。人数表示を押すと止められる |
| 公開 MQTT 中継サーバー | 自分の描画（暗号化） | 共有ルームに入っている間だけ |
| 公開 MQTT 中継サーバー | 自分のチェーン（暗号化）：星系、つながり、シグネチャ、付けた名前 · オンライン中のキャラクター名・ID・位置・艦船 | 共有ルームで「ルームで共有」をオンにしている間だけ |
| CCP の画像サーバー（images.evetech.net） | 艦船の画像とアライアンス・コーポのマークの要求 | Dスキャン・ローカル情報が結果を表示するとき |
| CCP の静的データ（sde.evetech.net） | 艦船の種類・星系・天体の ID | チェーンで通過した艦船の質量を数えるとき、自分の資産にワームホール星系があるとき、3D再生を開くとき |
| GitHub（raw.githubusercontent.com）、だめならこのサイト | バナーとお知らせの一覧と画像の取得 | 開いたときと15分ごと |
| このサイト（GitHub Pages） | パッチノートのファイルの取得 | パッチノートを初めて開いたとき |
| このサイト（GitHub Pages） | 相場ヒートマップのファイルの取得 | 相場タブを開いたとき |
| このサイト（GitHub Pages） | スリーパーサイトのファイルの取得 | ワームホール参考表でスリーパーサイトを開いたとき |
| ESI (Fenris) | 追跡に入れた名前(IDを調べるため) | 追跡を押したときだけ |
| 自分の Discord ウェブフック | 通知の文面(タイトル、システム、リンク) | 自分のウェブフックURLを入れた後、ページかアプリを開いている間だけ |
| Web3Forms（api.web3forms.com）経由で evecatseye@gmail.com | 報告の本文と種類、キャラクター名とID、Cat's Eyeのバージョン、画面の言語、ウェブかアプリか、ブラウザ | 不具合報告で送信を押したときだけ |
| どこにも送らない | 戦闘ログ分析で開いたゲームログ、貼り付けたDスキャン、自分の資産の1日ごとの合計と最後の資産一覧（一覧はログアウトで消去）、取引と手数料の台帳と「記録の保管」のバックアップファイル、ルート画面で開いた Nexum ファイル | 端末の中で読み、保存するだけ |
| Fenris (login.eveonline.com、esi.evetech.net) | ログインと、許可したキャラクター情報([ログイン](https://catseye-eve.github.io/CatsEye/guide-ja.html#login)参照) | ログインした後だけ |

</details>

設定、ブックマーク、保存したルート、描画、チェーンはこの端末にだけ残ります。Web版はプログラムのファイルと最後のデータもブラウザに
保存するので、次に開くときは変わったファイルだけを取り、ネットがなくても開けます。

## 配信者・YouTuber の方へ

配信や動画で Cat's Eye を使うなら、ロゴ、Twitch パネル、OBS オーバーレイ、サムネイル用バッジ、エンドカードを自由にお使いください。許可は要りません。

[キットをダウンロード (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [ファイル一覧と利用条件](assets/brand/streamer-kit/README.md) · [紹介ページ](https://catseye-eve.github.io/CatsEye/about.html?lang=ja)

## バナー広告・不具合報告

**バナー広告**: マップとマーケット画面の下に 1200×200 のバナーが表示されます。コーポやアライアンスの募集、EVE 関連のサイト、YouTube チャンネル、配信も歓迎です。画像(PNG、JPG、WebP、GIF)とリンク先かゲーム内チャンネル名を evecatseye@gmail.com まで送ってください。

**不具合・要望**: マップ左下のお知らせの下にある不具合報告から送れます(EVE ログインが必要)。メールでも受け付けます。バージョンごとの変更点は [Releases](../../releases) とアプリのパッチノートで確認できます。

## データの出典

| 出典 | 使い道 |
|---|---|
| ESI（Fenris） | 領有権、ファクションウォーフェア、直近1時間、マーケットの注文と履歴、スターゲート、キャラクターの所属、コーポとアライアンスの名前とティッカー |
| Fenris eveonline.com | 海賊の反乱（腐敗・鎮圧ステージ、勝利条件） |
| Fenris の静的データ | マップ、名前、NPC ステーション、エージェント |
| Fenris の画像サーバー | アイテムアイコン |
| EVE Ref | 日ごとのキルメールアーカイブ |
| zKillboard | ゲートキャンプ、ガンク、義勇軍の交戦、キルの時間帯、ローカルのグループがよくキルする場所、ローカルのパイロットのランサー・ジャンプ輸送艦の記録、パイロット・コープ分析とローカル脅威分析 |
| EVE-Scout | ターナー・テーラの接続とシグ（許可を得て使用） |
| Fuzzwork | ハブ相場の集計 |
| Electus Matari のポクヴェン入場マニュアル | C729 出口の候補 |
| EVE University wiki | ポクヴェンの特徴 |
| anoik.is | ワームホールのスタティック |
| Wormhole Site Guide（Rykki Atruin、Karr、Grubu NiminensonによるGoogleシート） | スリーパーサイト: ウェーブ、トリガー、ブルールート、ガス・鉱石の価値 |
| verite.space（StarFleetCommander 作成） | 中核アライアンスを毎日合わせる連合マップ |

皆さんに感謝します。

## ライセンス

All rights reserved。Cat's Eye のダウンロード、実行、ここでのコードの閲覧は自由です。改変、他の
プロジェクトへの流用、別の場所への再公開には Enso Mighty の許可が必要です。詳しくは
[LICENSE](LICENSE) をご覧ください。

## 作者

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

作者は **Enso Mighty** です。役に立ったら、ゲーム内で ISK の寄付やバグ・要望のメールを送ってください。
連絡先: [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. Fenris Creations(旧 CCP Games)とは関係のないファン制作ツールです。
