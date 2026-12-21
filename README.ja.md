# Cat's Eye：EVE Online のマップとナビ

**ひとつのマップで、すべてのルートを。ニューエデンのすべてを。**

[English](README.md) · [한국어](README.ko.md) · 日本語 · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.0.0 · マップのプリセットと危険度表示の改善](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.0.0)**

- 設定から輸送・PvP・キャピタル・ワームホール・生産・取引用の表示を選べます。通知の確認頻度を変えずにマップ描画を30または15 FPSに制限できます。 惑星産業計算機は初回利用時に起動し、読み込みに失敗した場合は再試行できます。 相場画面と戦闘ログ解析は必要なときに読み込みます。相場画面を閉じていても注文の通知は届きます。 マップを動かさない間はゲートの接続線を再利用し、警告と危険度は引き続き更新します。
- ディクターやHICが撃墜に参加した時刻を表示します。バブル展開は未確認です。価格や装備情報が不足するとガンク判定を保留します。 EVE-Scoutの更新に失敗すると前回の取得時刻を表示し、期限切れの接続をルートから除外します。 同じ星系を再訪する場合も、実際に通るゲートのキャンプを表示します。ワームホール経由の移動はゲート判定から除外します。 古いキルや別のキルの攻撃者を合算してゲートキャンプと誤判定する問題を修正しました。
- 更新できなかったESIの項目をマップに表示します。キルフィードの受信が停止した場合は、しばらく待って再接続します。 キルフィードを取得中のタブを閉じると、別のアクティブなタブが直近の戦闘記録と再試行までの待ち時間を引き継ぎます。 キルレイヤーをオフにしても周辺通知は有効です。基準星系と位置の確認時刻、または停止理由を表示します。 キルフィードの遅延をルートに表示します。復旧時に同じキルの追跡通知が重複する問題を修正しました。
- 他のキャラクターの追加権限を新規ログインで要求しません。端末での一括ログアウトとDiscord Webhook削除に対応しました。 設定から未使用期間が30日、60日、90日を過ぎた際の自動ログアウトを選べます。初期設定はオフです。
- 本人確認のみでログインできます。位置・オンライン状態、艦船、スキル、ジャンプ疲労、経由地設定を選択できます。キルメールと注文は個別に許可します。注文取得失敗時の再試行ループを修正しました。 注文と価格履歴は提供元のキャッシュ期限が過ぎた後、次の照会時に更新します。
- チェーン: ワームホールのシグネチャは初確認から48時間、リンクのシグネチャはリンクが閉じると「閉鎖」と表示し、一覧に残します。24時間以上前のシグネチャは薄く表示し、まとめて整理できます。 自動追跡の停止時や位置の取得失敗時には、該当パイロットをチェーンの位置共有リストから外します。
- 設定でプライバシーと接続数の集計を管理できます。チェーンやキャラクター位置の共有は入室ごとに確認が必要です。 新しいウェブログインはタブのセッションに保存します。従来の接続は全ログアウト後に切り替わります。 集計をオフにすると一時 ID の送信を即座に停止します。
- デスクトップ版 5.0.0 への更新はアプリ全体のダウンロードが必要です。ログイン情報と Discord ウェブフックは OS で保護し、使えない場合はメモリにのみ保持します。
- 複数のタブでの重複通知を減らしました。オフライン時は保存済みの地図であることを示し、再接続時に更新します。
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

- **[ルートを作る](https://catseye-eve.github.io/CatsEye/guide-ja.html#route)**: 最短ルートと安全ルートを並べて表示。経由地は20か所まで入れられ、ジャンプが最も少ない順に並べ替えます。避けるシステムの指定や、テーラ・ターナーの近道(ワープ先のシグネチャ付き)も使えます。「反乱ローセク(バブル)」をオンにすると、バブルと爆弾が使えるローセクを避けます。
- **[ゲートキャンプとガンク](https://catseye-eve.github.io/CatsEye/guide-ja.html#camps)**: zKillboard のライブキルフィードから、ロー・ヌルのゲートキャンプとハイセクのガンクをマップと自分のルートに表示します。
- **[ライブキルと戦闘](https://catseye-eve.github.io/CatsEye/guide-ja.html#live)**: 直近1時間のプレイヤーキルをすべて地図に表示。進行中の戦闘は双方の陣営まで、ローミングギャングは通った道まで描きます。
- **[キャピタルのジャンプルート](https://catseye-eve.github.io/CatsEye/guide-ja.html#jump)**: 艦種とスキルに合わせて射程を計算し、ドックできる所を優先してジャンプルートを組みます。
- **[相場と運送](https://catseye-eve.github.io/CatsEye/guide-ja.html#market)**: 5つのハブの相場を並べて比較。板、手数料を引いたマージン、ジャンプあたり利益も計算します。
- **[エージェントを探す](https://catseye-eve.github.io/CatsEye/guide-ja.html#agents)**: レベル・勢力・部門を選ぶと、近い順に探します。
- **[ワームホールチェーン](https://catseye-eve.github.io/CatsEye/guide-ja.html#chain)**: (アルファ版) 自分のジャンプからチェーンを記録し、シグネチャ、スタティック、質量、残り時間を表示します。 Nexum のマップバックアップ（JSON）もチェーンに取り込めます。
- **[ワームホール参考表](https://catseye-eve.github.io/CatsEye/guide-ja.html#whref)**: ワームホール効果、スタティック、ワームホールの種類、質量別ジャンプ距離と、C1〜C6のスリーパーサイトのウェーブ、トリガー、ブルールートを調べられます。
- **[偵察](https://catseye-eve.github.io/CatsEye/guide-ja.html#intel)**: Dスキャンやローカル名簿を一つの欄に貼れば自動で見分けてまとめ、ゲームログやキルメールから戦闘を分析して3Dで再生します。
- **[描画と共有ルーム](https://catseye-eve.github.io/CatsEye/guide-ja.html#draw)**: マップに作戦を描き、暗号化されたルームでフリートと共有します。
- **[自分の資産](https://catseye-eve.github.io/CatsEye/guide-ja.html#assets)**: ログインすると、総資産、資産一覧、注文、取引履歴をまとめて見られます。取引・手数料・総資産の記録はこの端末に最大3年残ります。
- **[ユーティリティ](https://catseye-eve.github.io/CatsEye/guide-ja.html#start)**: ガンク危険度計算機、ワームホール参考表、PI収益計算、よくある質問を一つのタブにまとめました。ガンク計算機は「利益動機は最小」から「おいしい獲物」まで判定します。

<p><img src="assets/guide/route-en.webp" width="260" alt="反乱ローセクを避けたジタからアマメイクへのルート"> <img src="assets/guide/kills-en.webp" width="260" alt="システムでキルが起きる時間帯"> <img src="assets/guide/market-en.webp" width="260" alt="5つのハブの相場比較"></p>

<p><img src="assets/guide/whsites-en.webp" width="400" alt="ワームホール参考表のスリーパーサイト"> <img src="assets/guide/gank-en.webp" width="400" alt="輸送艦を「おいしい獲物」と判定したガンク危険度計算機"></p>

各機能は実例つきで[ガイド](https://catseye-eve.github.io/CatsEye/guide-ja.html)で順に説明しています。マップ上部の **?** ボタンからも開けます。

対応言語は日本語、英語、韓国語、ロシア語、ドイツ語、スペイン語、フランス語です。ブラウザの言語で開き、右上の地球儀メニューで切り替えられます。

## デスクトップアプリのインストール

### Windows 10/11

[最新版](../../releases/latest)から `CatsEye-<バージョン>.exe` を落として実行するだけです。インストールは要りません。まだコード署名がないので、初回は SmartScreen が警告を出すかもしれません。「詳細情報」から「実行」を押してください。ウイルス対策ソフトが exe を止める場合は `CatsEye-<バージョン>-win.zip` を落として展開し、`CatsEye.exe` を実行してください。

### macOS 13+

`CatsEye-<バージョン>-mac.dmg` を開き、CatsEye をアプリケーションフォルダへドラッグします。Apple シリコン、Intel とも使えます。Apple の公証を受けていないため、初回は起動が止められます。システム設定 → プライバシーとセキュリティで「このまま開く」を押してください。

### Linux x64

Ubuntu・Debian は `sudo apt install ./CatsEye-<バージョン>-linux-amd64.deb` でインストールし、`catseye` で起動します。Ubuntu 24.04 以降は .deb を使ってください。サンドボックスに必要な AppArmor プロファイルも入ります。その他のディストリビューションは `CatsEye-<バージョン>-linux-x86_64.AppImage` に `chmod +x` で実行権限を付けて起動します。

初回は約220MBのキルメールを読み込むので数分かかり、その後は新しい日の分だけを取ります。新しいバージョンが出るとアプリが自分でダウンロードし、左上に「アップデートを適用」ボタンを出します。4.6.0からは地図・データ・画面だけが変わるリリースを数MBで受け取るので、アプリのファイルを入れ直す必要はありません。アプリ本体が変わるまれなリリースだけ、「アップデート」ボタンで全体をダウンロードします。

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

新しいウェブログインはタブのセッションに保存します。従来の接続は全ログアウト後に切り替わります。 通常のトークンは EVE ログインと ESI にのみ送ります。鍵付きルームへの入室時は別の publicData トークンを暗号化して確認担当の参加者に送ります。 メール、連絡先、コーポの権限は求めません。詳しくは[ガイド](https://catseye-eve.github.io/CatsEye/guide-ja.html#login)をご覧ください。

## プライバシー

キャラクターの記録は端末に保存されます。初期設定では接続数カウンターが一時ID、言語、バージョン、ウェブ・アプリの区別を公開MQTT中継サーバーに送信します。カウンターから無効にできます。

<details>
<summary>どこに何を送るか、すべて見る</summary>

| 送り先 | 内容 | いつ |
|---|---|---|
| ESI、EVE-Scout、EVE Ref、zKillboard、Fuzzwork、このリポジトリ | 公開ゲームデータの取得 | 開いたときと更新のとき |
| ESI（Fenris） | ローカル偵察に貼り付けたキャラクター名 | ローカル名簿を貼り付けたとき（自動照会をオフにするとローカル照会を押したときだけ） |
| zKillboard | ローカル偵察のキャラクターID（60人まで） | ランサー・ジャンプ輸送艦の確認を押したときだけ |
| Fenris eveonline.com | 海賊の反乱状況の取得 | デスクトップアプリのみ、開いたときと更新のとき。Web版はサイト生成時の値を使用 |
| 公開 MQTT 中継サーバー | 接続人数用のランダムな番号1つ、30秒ごと。3分ごとに同じ番号に画面の言語、Cat's Eyeのバージョン、ウェブかアプリかを付けてもう一度 | ページを開いている間。人数表示を押すと止められる |
| 公開 MQTT 中継サーバー | 自分の描画（暗号化） | 共有ルームに入っている間だけ |
| 公開 MQTT 中継サーバー | 自分のチェーン（暗号化）：星系、つながり、シグネチャ、付けた名前 · オンライン中のキャラクター名・ID・位置・艦船 | 共有ルームで「ルームで共有」をオンにしている間だけ |
| CCP の画像サーバー（images.evetech.net） | 艦船の画像とアライアンス・コーポのマークの要求 | Dスキャン分析やローカル偵察が結果を表示するとき |
| GitHub（raw.githubusercontent.com）、だめならこのサイト | バナーとお知らせの一覧と画像の取得 | 開いたときと15分ごと |
| このサイト（GitHub Pages） | パッチノートのファイルの取得 | パッチノートを初めて開いたとき |
| このサイト（GitHub Pages） | 相場ヒートマップのファイルの取得 | 相場タブを開いたとき |
| このサイト（GitHub Pages） | スリーパーサイトのファイルの取得 | ワームホール参考表でスリーパーサイトを開いたとき |
| ESI (Fenris) | 追跡に入れた名前(IDを調べるため) | 追跡を押したときだけ |
| 自分の Discord ウェブフック | 通知の文面(タイトル、システム、リンク) | 自分のウェブフックURLを入れた後、ページかアプリを開いている間だけ |
| Web3Forms（api.web3forms.com）経由で evecatseye@gmail.com | 報告の本文と種類、キャラクター名とID、Cat's Eyeのバージョン、画面の言語、ウェブかアプリか、ブラウザ | 不具合報告で送信を押したときだけ |
| どこにも送らない | 戦闘分析で開いたゲームログ、Dスキャン分析に貼り付けた内容、自分の資産の1日ごとの合計、取引と手数料の台帳と「記録の保管」のバックアップファイル、ルート画面で開いた Nexum ファイル | 端末の中で読み、保存するだけ |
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
| zKillboard | ゲートキャンプ、ガンク、義勇軍の交戦、キルの時間帯、ローカルのグループがよくキルする場所、ローカルのパイロットのランサー・ジャンプ輸送艦の記録 |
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
