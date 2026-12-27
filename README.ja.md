# Cat's Eye：EVE Online のマップとナビ

**ひとつのマップで、すべてのルートを。ニューエデンのすべてを。**

[English](README.md) · [한국어](README.ko.md) · 日本語 · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.20.2 · 分析とLPランキングの数値を修正、アプリの更新をより安全に](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.20.2)**

- 修正(緊急): 端末間の同期に新しくつないだあとや、管理者ウィンドウで報告を確認したあとに、EVEのログインが切れることがある問題を直しました。
- 修正: LPランキングが多くのアイテムの取引量を実際より少なく数えていた問題を直しました。「セールの実質価格」のオメガの計算は、今日のPLEX価格を使います。
- 修正: コープ・アライアンス分析は戦闘ごとにそのときの味方で数え、途中で乗り換えた艦船もすべて数えます。パイロット分析のハイセクガンクの割合は、ハイセクのキルだけで計算します。ローカル脅威分析はNPCによる損失も見て、アビサルランナーを見分けます。
- 分析に出る配信者とYouTuberの表示を押すと、そのパイロットのチャンネルが開きます。いつも一緒にいるギャング仲間をサブキャラと見誤ることが減り、あとから作られた本キャラも見つけやすくなりました。
- 修正: 戦闘ログ分析は、名前を変えただけのログを二重に数えません。長くなったログを入れ直すと、新しい部分だけを加えます。ゲートを越えると戦闘を分けます。乗り換えて戻った艦船が、戦闘レポートと3D戦闘再生に出ます。
- 修正: 計算機が1,000,000.00のような小数付きのISKの金額を正しく読みます。輸送契約の荷物を何回かに分けて運ぶ計算はしません。PI収益計算は、ジタのようにPIができない18星系を見分けます。
- 修正: マップで、ブラックオプスもハイセクからジャンプを始められます。キャピタルジャンプのページからマップを開くと、ジャンプのカードがすぐに出ます。ルート確認のページは、韓国語名や日本語名が同じ星系を見分けます。
- 修正: 端末間の同期に新しくつなぐときに保存容量が足りなければ、元の設定をそのまま残します。バックアップの復元で保存できなかった項目があれば知らせます。別のタブで消したチェーンのシグネチャは復活しません。
- 査定と再処理の産出量の等級に、半分の-50%と2倍の+100%が加わりました。
- ガイドの誤った説明、実際と違うボタン名、不自然な文を、7言語で約270か所直しました。
- デスクトップアプリ: 更新中にディスクがいっぱいになったり新しいバージョンが開かなかったりしても、使っていたアプリは残ります。アプリ本体が変わったため、今回は全ファイルをダウンロードします。
<!-- release:end -->

Cat's Eye は EVE Online の無料マップ兼ルートプランナーです。ブラウザでもデスクトップアプリでも使えます。ルートを引くと、その道のゲートキャンプやローミングギャングが一緒に表示されます。キャピタルのジャンプルートはドックできるシステムを優先し、テーラやターナーを通る近道があれば知らせ、運送の前には5つのハブの相場を並べて比べられます。

## すぐに使う

| Web版 | デスクトップアプリ |
|---|---|
| **[マップを開く](https://catseye-eve.github.io/CatsEye/)** | **[最新版をダウンロード](../../releases/latest)** |
| インストール不要。キルメールの集計は約1時間ごとに更新されます。 | Windows 10/11、macOS 13以降、Linux x64。90日分のキルメールを PC で読み込み、オフラインでも開けます。 |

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
- **[セクター活動指数](https://catseye-eve.github.io/CatsEye/guide-ja.html#act)**: ハイセク、ローセク、ヌルセク、ワームホール、ポクヴェンの直近7日間のキルを過去1年の平均と比べる電光掲示板です。四大国家の領域の損失と、四大交易ハブの流通量も比べます。1年のグラフと、普段と違うリージョンも確認でき、ISKを寄付した方はリージョンごとの主な活動組織と交戦の多い星系も見られます。
- **[Dスキャン・ローカル情報](https://catseye-eve.github.io/CatsEye/guide-ja.html#intel)**: Dスキャンやローカルのリストを一つの欄に貼れば自動で見分けてまとめます。EVEでログインすると、その下のローカル脅威分析で、誰が危険で誰が一緒に動くかがわかります(1日3回)。[戦闘ログ分析](https://catseye-eve.github.io/CatsEye/guide-ja.html#pvp)はゲームログやキルメールから、ダメージ、DPS、命中率、相手を整理します。
- **[パイロット・コープ分析](https://catseye-eve.github.io/CatsEye/guide-ja.html#opi)**: EVEでログインしてパイロットを入れると、危険度、活動時間、よく乗る艦船、失ったフィット、サブと思われるキャラクター、次の交戦の予想を表示します。コーポやアライアンスを入れると、活動時間、戦う場所、よく乗る艦船、主要ドクトリンがわかり、ISKを寄付した方はさらに多くのドクトリン、有力FC、直近30日の変化、自コープとの対戦記録を見られます。公開キルメールに基づき、1日にパイロット3回、コーポ・アライアンス1回です。

### 相場と資産

- **[相場と運送](https://catseye-eve.github.io/CatsEye/guide-ja.html#market)**: 5つのハブの相場を並べて比較。板、手数料を引いたマージン、ジャンプあたり利益も計算します。 [アイテム査定](https://catseye-eve.github.io/CatsEye/guide-ja.html#ap)は貼り付けたリストをハブごとの価格で査定します。
- **[自分の資産](https://catseye-eve.github.io/CatsEye/guide-ja.html#assets)**: ログインすると、総資産、資産一覧、注文、取引履歴をまとめて見られます。取引・手数料・総資産の記録はこの端末に最大3年残ります。

### 産業と輸送

- **[PI収益計算](https://catseye-eve.github.io/CatsEye/#utab-pi)**: 品目ごとの1日の収益を材料まで開いて計算します。星系を入れると、そこの惑星で作れるものだけを表示します。
- **[再処理](https://catseye-eve.github.io/CatsEye/#utab-re)と[圧縮鉱石で購入](https://catseye-eve.github.io/CatsEye/#utab-ore)**: そのまま売るか再処理するかを品目ごとに比べ、必要な鉱物を一番安い圧縮鉱石で揃えます。素材の相場も同じタブにあります。
- **[LP換算機](https://catseye-eve.github.io/CatsEye/#utab-lp)**: NPCコーポのLPストアで何に交換すると1 LPあたりのISKが一番多く残るかを今の価格で表示します。必要なISK、アイテム、ブループリントの材料費は差し引き済みです。ログインすれば所持LPをゲームから読み込めます。
- **[輸送計算機](https://catseye-eve.github.io/CatsEye/guide-ja.html#trip)**: フィットと積荷から、3つのルートの危険度、往復回数、ジャンプあたり利益を比べます。[ガンク危険度計算機](https://catseye-eve.github.io/CatsEye/#utab-gank)は自分の艦が狙われるかを「利益動機は最小」から「おいしい獲物」まで判定します。

### ワームホール

- **[ワームホールチェーン](https://catseye-eve.github.io/CatsEye/guide-ja.html#chain)**: (アルファ版) 自分のジャンプからチェーンを記録し、シグネチャ、スタティック、質量、残り時間を表示します。 Nexum のマップバックアップ（JSON）もチェーンに取り込めます。
- **[ワームホール参考表](https://catseye-eve.github.io/CatsEye/guide-ja.html#whref)**: ワームホール効果、スタティック、ワームホールの種類、質量別ジャンプ距離と、C1〜C6のスリーパーサイトのウェーブ、トリガー、ブルールートを調べられます。

### ツールと設定

- **[ツール](https://catseye-eve.github.io/CatsEye/guide-ja.html#start)**: ツールタブに情報収集、ジャンプ・ゲートルート、ガイド、よくある質問、プライバシー、ライセンスがまとまっています。
- **[自分に合わせて設定](https://catseye-eve.github.io/CatsEye/guide-ja.html#save)**: 輸送、PvP、キャピタル、ワームホール、産業、取引向けのマップ構成をまとめて選べます。複数クライアントの起動中はマップを30または15 FPSに制限できます。通知は種類ごとに端末と[Discord](https://catseye-eve.github.io/CatsEye/guide-ja.html#discord)のどちらで受けるかを選びます。

<p><img src="assets/guide/route-ja.webp" width="260" alt="反乱ローセクを避けたジタからアマメイクへのルート"> <img src="assets/guide/kills-ja.webp" width="260" alt="システムでキルが起きる時間帯"> <img src="assets/guide/market-ja.webp" width="260" alt="5つのハブの相場比較"></p>

<p><img src="assets/guide/opi-ja.webp" width="260" alt="架空のパイロットの分析"> <img src="assets/guide/jump-ja.webp" width="260" alt="ジャンプパネルに出発と到着を入れたジャンプルート"> <img src="assets/guide/home-ja.webp" width="260" alt="やりたいことごとに並ぶツール"></p>

<p><img src="assets/guide/whsites-ja.webp" width="400" alt="ワームホール参考表のスリーパーサイト"> <img src="assets/guide/gank-ja.webp" width="400" alt="輸送艦を「おいしい獲物」と判定したガンク危険度計算機"></p>

<p><img src="assets/guide/ap-ja.webp" width="400" alt="5大ハブでのアイテム査定"> <img src="assets/guide/trip-ja.webp" width="400" alt="3つのルートを比べる輸送計算機"></p>

<p><img src="assets/guide/pi-ja.webp" width="400" alt="PI品目ごとの1日の収益"> <img src="assets/guide/re-ja.webp" width="400" alt="そのまま売る場合と再処理の比較"></p>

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

キャラクターの記録は端末に保存されます。初期設定では接続数カウンターが一時ID、言語、バージョン、ウェブ・アプリの区別を公開MQTT中継サーバーに送信し、1日1回はIDなしで Cat's Eye の保管先に知らせて日ごとの利用者を数えます。カウンターから無効にできます。

<details>
<summary>どこに何を送るか、すべて見る</summary>

| 送り先 | 内容 | いつ |
|---|---|---|
| ESI、EVE-Scout、EVE Ref、zKillboard、Fuzzwork、このリポジトリ | 公開ゲームデータの取得 | 開いたときと更新のとき |
| ESI（Fenris） | Dスキャン・ローカル情報に貼り付けたキャラクター名 | ローカル名簿を貼り付けたとき（自動照会をオフにするとローカル照会を押したときだけ） |
| zKillboard | 貼り付けたローカルの一覧のうち、最大8グループと20人のID | ローカルの照会時、主な活動とよく乗る艦船を表示するため。残りのパイロットはボタンを押したとき、またはランサー・ジャンプ輸送艦の確認（60人まで）を押したときだけ |
| ESI（Fenris）、zKillboard | パイロット・コープ分析に入力した名前 · 分析するパイロットと一緒に動く、または自己紹介に書かれたキャラクターのID、ローカルのリストにいるパイロットのID | パイロット・コープ分析またはローカル脅威分析を押したとき（ログインが必要）。ローカルのリストとDスキャンの両方を貼ると、艦船と照合するため15人まで |
| Cat's Eyeの報告の保存先（Cloudflare） | 報告したパイロットと内容、自分のキャラクターID、日付、公開記録で確認した結果 · 名前だけを確認するEVEログイン | パイロット分析の下の「報告する」で送信を押したときだけ |
| Cat's Eyeの短いリンクの保管先（Cloudflare） | 分析の最初のページの概要、またはDスキャンの艦船と物体の種類・数・距離帯とローカルの一覧の名前、作成時刻、365日間保管 · ログイン情報や作成者は残さない | 「短いリンクをコピー」か「短いリンクで共有」を押したとき、またはそのリンクを開いたときだけ |
| Cat's Eyeの同期の保管先（Cloudflare） | 端末で暗号化した設定（開くためのコードは送らない）、まとめたキャラクターのID、端末の数、日付 · 同期専用の一度限りのEVEログイン（経由地の権限を求めますが使いません） | メンバーが端末間の同期をオンにしたときだけ。キャラクターメニューでオフにも全削除にもできます |
| Fenris eveonline.com | 海賊の反乱状況の取得 | デスクトップアプリのみ、開いたときと更新のとき。Web版はサイト生成時の値を使用 |
| 公開 MQTT 中継サーバー | 接続人数用のランダムな番号1つ、30秒ごと。3分ごとに同じ番号に画面の言語、Cat's Eyeのバージョン、ウェブかアプリかを付けてもう一度 | ページを開いている間。人数表示を押すと止められる |
| Cat's Eyeの利用者数の保管先（Cloudflare） | 画面の言語、バージョン、ウェブかアプリか、今週・今月・全体で初めてかどうか、表示中の接続人数 · IDは送らず、日ごとの合計だけを保管 | 1日1回、画面に20秒より長く表示したとき。人数表示をオフにすると止まる |
| 公開 MQTT 中継サーバー | 自分の描画（暗号化） | 共有ルームに入っている間だけ |
| 公開 MQTT 中継サーバー | 自分のチェーン（暗号化）：星系、つながり、シグネチャ、付けた名前 · オンライン中のキャラクター名・ID・位置・艦船 | 共有ルームで「ルームで共有」をオンにしている間だけ |
| CCP の画像サーバー（images.evetech.net） | 艦船の画像、パイロットの顔写真、アライアンス・コーポのマークの要求 | Dスキャン・ローカル情報が結果を表示するとき |
| CCP の静的データ（sde.evetech.net） | 艦船の種類・星系・天体の ID | チェーンで通過した艦船の質量を数えるとき、自分の資産にワームホール星系があるとき、3D再生を開くとき |
| GitHub（raw.githubusercontent.com）、だめならこのサイト | バナーとお知らせの一覧と画像の取得 | 開いたときと15分ごと |
| このサイト（GitHub Pages） | パッチノートのファイルの取得 | パッチノートを初めて開いたとき |
| このサイト（GitHub Pages） | 相場ヒートマップのファイルの取得 | 相場タブを開いたとき |
| このサイト（GitHub Pages） | スリーパーサイトのファイルの取得 | ワームホール参考表でスリーパーサイトを開いたとき |
| ESI (Fenris) | 追跡に入れた名前(IDを調べるため) | 追跡を押したときだけ |
| 自分の Discord ウェブフック | 通知の文面(タイトル、システム、リンク) | 自分のウェブフックURLを入れた後、ページかアプリを開いている間だけ |
| Web3Forms（api.web3forms.com）経由で evecatseye@gmail.com | 報告の本文と種類、キャラクター名とID、Cat's Eyeのバージョン、画面の言語、ウェブかアプリか、ブラウザ | 不具合報告で送信を押したときだけ |
| どこにも送らない | 戦闘ログ分析で開いたゲームログ、貼り付けたDスキャンの原文、自分の資産の1日ごとの合計と最後の資産一覧（一覧はログアウトで消去）、取引と手数料の台帳と「記録の保管」のバックアップファイル、ルート画面で開いた Nexum ファイル | 端末の中で読み、保存するだけ |
| Fenris (login.eveonline.com、esi.evetech.net) | ログインと、許可したキャラクター情報([ログイン](https://catseye-eve.github.io/CatsEye/guide-ja.html#login)参照) | ログインした後だけ |

</details>

設定、ブックマーク、保存したルート、描画、チェーンはこの端末にだけ残ります。Web版はプログラムのファイルと最後のデータもブラウザに
保存するので、次に開くときは変わったファイルだけを取り、ネットがなくても開けます。
メンバーが端末間の同期をオンにすると、設定・ブックマーク・保存したルートは暗号化して同期の保管先にも置かれます。

## 配信者・YouTuber の方へ

配信や動画で Cat's Eye を使うなら、ロゴ、Twitch パネル、OBS オーバーレイ、サムネイル用バッジ、エンドカードを自由にお使いください。許可は要りません。

[キットをダウンロード (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [ファイル一覧と利用条件](assets/brand/streamer-kit/README.md) · [紹介ページ](https://catseye-eve.github.io/CatsEye/about.html?lang=ja)

## バナー広告・不具合報告

**バナー広告**: アプリのすべての画面に 1200×200 のバナーが表示され、スマホでは画面の下に固定されます。コーポやアライアンスの募集、EVE 関連のサイト、YouTube チャンネル、配信も歓迎です。画像(PNG、JPG、WebP、GIF)とリンク先かゲーム内チャンネル名を evecatseye@gmail.com まで送ってください。

**不具合・要望**: マップ左下のお知らせの下にある不具合報告から送れます(EVE ログインが必要)。メールでも受け付けます。バージョンごとの変更点は [Releases](../../releases) とアプリのパッチノートで確認できます。

## データの出典

| 出典 | 使い道 |
|---|---|
| ESI（Fenris） | 領有権、ファクションウォーフェア、直近1時間、マーケットの注文と履歴、スターゲート、キャラクターの所属、コーポとアライアンスの名前とティッカー |
| Fenris eveonline.com | 海賊の反乱（腐敗・鎮圧ステージ、勝利条件） |
| Fenris の静的データ | マップ、名前、NPC ステーション、エージェント |
| Fenris の画像サーバー | アイテムアイコン |
| EVE Ref | 日ごとのキルメールアーカイブ |
| zKillboard | ゲートキャンプ、ガンク、義勇軍の交戦、キルの時間帯、ローカルのグループがよくキルする場所、グループとパイロットの主な活動とよく乗る艦船、ローカルのパイロットのランサー・ジャンプ輸送艦の記録、パイロット・コープ分析とローカル脅威分析 |
| EVE-Scout | ターナー・テーラの接続とシグ（許可を得て使用） |
| Fuzzwork | ハブ相場の集計 |
| Electus Matari のポクヴェン入場マニュアル | C729 出口の候補 |
| EVE University wiki | ポクヴェンの特徴 |
| anoik.is | ワームホールのスタティック |
| Wormhole Site Guide（Rykki Atruin、Karr、Grubu NiminensonによるGoogleシート） | スリーパーサイト: ウェーブ、トリガー、ブルールート、ガス・鉱石の価値 |
| verite.space（StarFleetCommander 作成） | 中核アライアンスを毎日合わせる連合マップ |
| EVE Store、Steam、EVEニュース | PLEXとオメガのセールの価格と日付 |
| 欧州中央銀行(frankfurter.dev)、ロシア銀行 | セールの実質価格で使う為替レート |
| CEVE-History (MRD-E) | PLEXとオメガのセール一覧の照合 |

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
