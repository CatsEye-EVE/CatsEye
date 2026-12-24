/* The window of the sync (app/sync.js): switching it on, the code, characters, off and delete. Loaded with its first opening.
   window.WCSyncWin. Its texts stand here, in the order of LANGS in app/map.js, so that they weigh on nobody else. */
(function (root) {
  'use strict';
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  var TX = {
    title: ['기기 간 연동', 'Sync between devices', 'Синхронизация устройств', '端末間の同期', 'Geräte abgleichen', 'Sincronizar dispositivos', 'Synchro entre appareils'],
    lead: ['PC, 노트북, 폰에서 같은 즐겨찾기와 설정을 써요. 기기마다 한 번만 켜면 돼요.', 'The same bookmarks and settings on your PC, laptop and phone. Switch it on once on each device.', 'Одни и те же закладки и настройки на ПК, ноутбуке и телефоне. Включается один раз на каждом устройстве.', 'PC・ノートPC・スマホで同じブックマークと設定を使えます。端末ごとに一度オンにするだけです。', 'Dieselben Lesezeichen und Einstellungen auf PC, Laptop und Handy. Einmal je Gerät einschalten.', 'Los mismos marcadores y ajustes en el PC, el portátil y el móvil. Se activa una vez en cada dispositivo.', 'Les mêmes signets et réglages sur PC, portable et téléphone. À activer une fois par appareil.'],
    moves: ['함께 쓰는 것', 'Shared', 'Общее', '共有するもの', 'Gemeinsam', 'Se comparte', 'Partagé'],
    movesV: ['즐겨찾기와 회피 성계, 저장한 경로, 추적 대상, 집 성계, 관심 품목과 내 가격, 알림 켜기와 범위, 점프 함선과 정박지, 수수료·PI·감정 설정', 'Bookmarks and avoided systems, saved routes, tracked names, home systems, watched items and your prices, alerts and their range, jump ship and docking spots, settings for fees, PI and appraisal', 'Закладки и избегаемые системы, сохранённые маршруты, отслеживаемые имена, домашние системы, избранные предметы и ваши цены, оповещения и их радиус, корабль для прыжков и места стоянки, настройки комиссий, PI и оценки', 'ブックマークと回避星系、保存したルート、追跡対象、家の星系、ウォッチ中のアイテムと自分の価格、通知のオン・オフと範囲、ジャンプ艦と停泊地、手数料・PI・査定の設定', 'Lesezeichen und gemiedene Systeme, gespeicherte Routen, verfolgte Namen, Heimatsysteme, beobachtete Items und eigene Preise, Warnungen und ihre Reichweite, Sprungschiff und Andockplätze, Einstellungen für Gebühren, PI und Schätzung', 'Marcadores y sistemas evitados, rutas guardadas, nombres seguidos, sistemas de casa, artículos vigilados y tus precios, avisos y su alcance, nave de salto y lugares de atraque, ajustes de comisiones, PI y tasación', 'Signets et systèmes évités, itinéraires enregistrés, noms suivis, bases, objets surveillés et vos prix, alertes et leur portée, vaisseau de saut et lieux d’amarrage, réglages des frais, de la PI et de l’estimation'],
    stays: ['이 기기에만 남는 것', 'Stays on this device', 'Остаётся на устройстве', 'この端末だけに残るもの', 'Bleibt auf diesem Gerät', 'Se queda en este dispositivo', 'Reste sur cet appareil'],
    staysV: ['EVE 로그인, 지갑과 거래 기록, 자산 목록, 붙여 넣은 디스캔·피팅·품목, 웜홀 체인, 그림, 디스코드 웹후크', 'EVE logins, wallet and trade records, assets, pasted D-scans, fits and items, the wormhole chain, drawings, the Discord webhook', 'Входы EVE, кошелёк и сделки, имущество, вставленные сканы, фиты и предметы, цепочка червоточин, рисунки, вебхук Discord', 'EVEログイン、ウォレットと取引記録、資産、貼り付けたDスキャン・フィット・アイテム、ワームホールチェーン、描画、Discordウェブフック', 'EVE-Logins, Wallet und Handelsdaten, Besitz, eingefügte D-Scans, Fittings und Items, die Wurmlochkette, Zeichnungen, der Discord-Webhook', 'Accesos de EVE, cartera y operaciones, bienes, D-scans, ajustes y artículos pegados, la cadena de agujeros, dibujos, el webhook de Discord', 'Connexions EVE, portefeuille et transactions, biens, D-scans, fits et objets collés, la chaîne de trous de ver, dessins, le webhook Discord'],
    where: ['보관하는 곳', 'Where it is kept', 'Где хранится', '保管場所', 'Wo es liegt', 'Dónde se guarda', 'Où c’est gardé'],
    whereV: ['이 기기에서 잠근 뒤 Cat\'s Eye 저장소(Cloudflare)에 보관해요. 여는 코드는 저장소로 보내지 않아서 Cat\'s Eye 운영자도 내용을 볼 수 없어요. 저장소에 보이는 건 캐릭터 ID, 기기 수, 날짜와 크기뿐이에요.', 'It is locked on this device, then kept in the Cat\'s Eye store (Cloudflare). The code that opens it is never sent there, so not even the people who run Cat\'s Eye can read it. The store sees only character IDs, how many devices, dates and size.', 'Данные шифруются на этом устройстве и хранятся в хранилище Cat\'s Eye (Cloudflare). Код для расшифровки туда не отправляется, поэтому прочитать их не может даже администратор Cat\'s Eye. Видны только ID персонажей, число устройств, даты и размер.', 'この端末で暗号化してからCat\'s Eyeの保管先(Cloudflare)に置きます。開くためのコードは送信しないので、Cat\'s Eyeの運営者も中身を見られません。保管先に見えるのはキャラクターID、端末の数、日付とサイズだけです。', 'Alles wird auf diesem Gerät verschlüsselt und dann im Cat\'s-Eye-Speicher (Cloudflare) abgelegt. Der Code zum Öffnen wird nie dorthin gesendet, deshalb kann auch der Betreiber von Cat\'s Eye nichts lesen. Sichtbar sind nur Charakter-IDs, Zahl der Geräte, Daten und Größe.', 'Se cifra en este dispositivo y se guarda en el almacén de Cat\'s Eye (Cloudflare). El código que lo abre nunca se envía, así que ni quien lleva Cat\'s Eye puede leerlo. El almacén solo ve los ID de personaje, cuántos dispositivos hay, fechas y tamaño.', 'Tout est chiffré sur cet appareil, puis gardé dans l’espace Cat\'s Eye (Cloudflare). Le code qui l’ouvre n’y est jamais envoyé : même l’équipe de Cat\'s Eye ne peut rien lire. On n’y voit que les ID de personnage, le nombre d’appareils, les dates et la taille.'],
    tier: ['Ruby 이상 멤버십 기능이에요. 묶은 캐릭터 중 하나만 멤버여도 모든 기기에서 돼요. 백업 파일은 지금처럼 무료예요.', 'For members from Ruby up. One member among your joined characters is enough for all devices. Backup files stay free, as now.', 'Для членства от Ruby. Достаточно одного персонажа с членством среди связанных. Файлы резервных копий по-прежнему бесплатны.', 'Ruby以上のメンバーシップ機能です。まとめたキャラクターのうち1人がメンバーなら全端末で使えます。バックアップファイルは今までどおり無料です。', 'Ab Ruby-Mitgliedschaft. Ein Mitglied unter deinen verbundenen Charakteren genügt für alle Geräte. Sicherungsdateien bleiben kostenlos.', 'Para miembros desde Ruby. Basta con que uno de tus personajes unidos sea miembro. Los archivos de copia siguen siendo gratis.', 'Pour les membres à partir de Ruby. Un seul membre parmi vos personnages liés suffit. Les fichiers de sauvegarde restent gratuits.'],
    tiers: ['멤버십 안내', 'Membership', 'Членство', 'メンバーシップ', 'Mitgliedschaft', 'Membresía', 'Adhésion'],
    go: ['EVE 로그인하고 켜기', 'Log in with EVE and switch on', 'Войти через EVE и включить', 'EVEでログインしてオンにする', 'Mit EVE anmelden und einschalten', 'Acceder con EVE y activar', 'Se connecter avec EVE et activer'],
    goAs: ['{0}: 켜기', 'Switch on as {0}', 'Включить: {0}', '{0}でオンにする', 'Als {0} einschalten', 'Activar con {0}', 'Activer avec {0}'],
    goOther: ['다른 캐릭터로', 'Another character', 'Другой персонаж', '別のキャラクターで', 'Anderer Charakter', 'Otro personaje', 'Un autre personnage'],
    login: ['이름만 확인하는 로그인이에요. 다른 권한은 받지 않아요.', 'This login only confirms your name. It asks for no other permission.', 'Этот вход только подтверждает имя, других прав он не просит.', '名前を確認するだけのログインです。ほかの権限は求めません。', 'Dieser Login bestätigt nur deinen Namen, ohne weitere Rechte.', 'Este acceso solo confirma tu nombre, sin más permisos.', 'Cette connexion confirme seulement votre nom, sans autre droit.'],
    wait: ['잠시만요…', 'One moment…', 'Секунду…', '少々お待ちください…', 'Einen Moment…', 'Un momento…', 'Un instant…'],
    newH: ['{0}: 연동이 처음이에요', '{0} is not in a sync yet', '{0}: синхронизации ещё нет', '{0}はまだ同期していません', '{0} ist noch in keinem Abgleich', '{0} aún no está en una sincronización', '{0} n’est pas encore synchronisé'],
    newV: ['다른 기기에서 이미 켜 두셨다면 그때 쓴 캐릭터로 로그인하세요. 아니면 이 기기의 설정으로 새로 시작해요.', 'If another device has it on already, log in with the character you used there. Otherwise it starts with the settings of this device.', 'Если на другом устройстве синхронизация уже включена, войдите тем же персонажем. Иначе она начнётся с настроек этого устройства.', '別の端末ですでにオンにしているなら、そのとき使ったキャラクターでログインしてください。そうでなければ、この端末の設定から始めます。', 'Ist er auf einem anderen Gerät schon an, melde dich mit dem dort benutzten Charakter an. Sonst beginnt er mit den Einstellungen dieses Geräts.', 'Si ya está activa en otro dispositivo, accede con el personaje que usaste allí. Si no, empieza con los ajustes de este dispositivo.', 'Si elle est déjà active sur un autre appareil, connectez-vous avec le personnage utilisé là-bas. Sinon, elle part des réglages de cet appareil.'],
    newGo: ['새로 시작', 'Start here', 'Начать здесь', '新しく始める', 'Hier beginnen', 'Empezar aquí', 'Commencer ici'],
    code: ['연동 코드', 'Sync code', 'Код синхронизации', '同期コード', 'Abgleichcode', 'Código de sincronización', 'Code de synchro'],
    codeV: ['다른 기기에서 켤 때 한 번 넣어요. 아무에게도 알려 주지 마세요. 연동된 기기에서는 언제든 다시 볼 수 있지만, 모든 기기에서 꺼 버리면 찾을 방법이 없어요.', 'Type it once when you switch on another device. Do not give it to anyone. A synced device can always show it again, but once all of them are off nobody can recover it.', 'Введите его один раз при включении на другом устройстве. Никому его не сообщайте. Подключённое устройство всегда покажет его снова, но если отключить все, восстановить код нельзя.', '別の端末でオンにするときに一度だけ入力します。誰にも教えないでください。同期中の端末ならいつでも確認できますが、すべての端末でオフにすると復元できません。', 'Einmal eingeben, wenn du ein weiteres Gerät einschaltest. Gib ihn niemandem. Ein verbundenes Gerät zeigt ihn jederzeit wieder; sind alle aus, kann ihn niemand wiederherstellen.', 'Escríbelo una vez al activar otro dispositivo. No se lo des a nadie. Un dispositivo sincronizado siempre puede mostrarlo, pero si los desactivas todos nadie podrá recuperarlo.', 'À saisir une fois en activant un autre appareil. Ne le donnez à personne. Un appareil synchronisé peut toujours le réafficher, mais si tous sont désactivés, il est perdu.'],
    copy: ['복사', 'Copy', 'Копировать', 'コピー', 'Kopieren', 'Copiar', 'Copier'],
    copied: ['복사했어요', 'Copied', 'Скопировано', 'コピーしました', 'Kopiert', 'Copiado', 'Copié'],
    show: ['코드 보기', 'Show code', 'Показать код', 'コードを表示', 'Code zeigen', 'Ver código', 'Voir le code'],
    enterH: ['연동 코드를 넣어 주세요', 'Enter the sync code', 'Введите код синхронизации', '同期コードを入力してください', 'Abgleichcode eingeben', 'Escribe el código de sincronización', 'Saisissez le code de synchro'],
    enterV: ['먼저 켠 기기의 캐릭터 메뉴 → 기기 간 연동 → 코드 보기에 있어요.', 'On the device that has it on: character menu → Sync between devices → Show code.', 'На уже подключённом устройстве: меню персонажа → Синхронизация устройств → Показать код.', '先にオンにした端末の キャラクターメニュー → 端末間の同期 → コードを表示 で確認できます。', 'Auf dem Gerät, das schon verbunden ist: Charaktermenü → Geräte abgleichen → Code zeigen.', 'En el dispositivo que ya la tiene: menú de personaje → Sincronizar dispositivos → Ver código.', 'Sur l’appareil déjà activé : menu du personnage → Synchro entre appareils → Voir le code.'],
    open: ['열기', 'Open', 'Открыть', '開く', 'Öffnen', 'Abrir', 'Ouvrir'],
    lost: ['코드를 찾을 수 없어요', 'I cannot find the code', 'Код потерян', 'コードが見つからない', 'Ich finde den Code nicht', 'No encuentro el código', 'Je ne retrouve pas le code'],
    lostQ: ['저장소에 있는 설정을 지우고 이 기기부터 새로 시작할까요? 연동하던 다른 기기는 연동만 꺼지고 설정은 그대로 남아요.', 'Delete what the store has and start again from this device? The other devices only drop out of the sync, their settings stay.', 'Удалить данные из хранилища и начать заново с этого устройства? На других устройствах синхронизация отключится, но настройки останутся.', '保管先の設定を削除して、この端末から新しく始めますか？ほかの端末は同期がオフになるだけで、設定は残ります。', 'Den Stand im Speicher löschen und von diesem Gerät neu beginnen? Andere Geräte fallen nur aus dem Abgleich, ihre Einstellungen bleiben.', '¿Borrar lo guardado y empezar de nuevo desde este dispositivo? Los demás solo salen de la sincronización; sus ajustes se quedan.', 'Effacer ce qui est gardé et repartir de cet appareil ? Les autres sortent seulement de la synchro, leurs réglages restent.'],
    bothH: ['이 기기에도 설정이 있어요', 'This device has settings of its own', 'На этом устройстве есть свои настройки', 'この端末にも設定があります', 'Dieses Gerät hat eigene Einstellungen', 'Este dispositivo tiene sus propios ajustes', 'Cet appareil a ses propres réglages'],
    bothV: ['연동된 설정과 다른 것이 {0}개예요. 합치면 즐겨찾기 같은 목록은 모두 남고, 서로 다른 설정은 연동된 쪽을 따라요. 지금 설정은 사본을 남겨서 30일 안에는 되돌릴 수 있어요.', '{0} entries differ from the synced ones. Merging keeps everything in lists such as bookmarks; where a setting differs, the synced one is used. A copy of what is here now is kept, so you can go back for 30 days.', 'Отличается записей: {0}. При объединении списки, например закладки, сохраняются целиком, а при разных настройках берутся синхронизированные. Копия текущих настроек хранится 30 дней, и их можно вернуть.', '同期済みの設定と違うものが{0}件あります。統合するとブックマークなどの一覧はすべて残り、食い違う設定は同期側に合わせます。今の設定は控えを残すので、30日以内なら元に戻せます。', '{0} Einträge weichen ab. Beim Zusammenführen bleibt in Listen wie Lesezeichen alles erhalten; bei abweichenden Einstellungen gilt die abgeglichene. Eine Kopie des jetzigen Stands bleibt 30 Tage, so lange kannst du zurück.', '{0} entradas son distintas. Al unir se conserva todo en las listas, como los marcadores; si un ajuste difiere, vale el sincronizado. Se guarda una copia de lo que hay ahora y puedes volver atrás durante 30 días.', '{0} éléments diffèrent. En fusionnant, les listes comme les signets gardent tout ; si un réglage diffère, celui de la synchro l’emporte. Une copie de l’état actuel est gardée 30 jours pour revenir en arrière.'],
    both: ['합치기', 'Merge', 'Объединить', '統合する', 'Zusammenführen', 'Unir', 'Fusionner'],
    theirs: ['연동된 설정만 쓰기', 'Use only the synced ones', 'Только синхронизированные', '同期側の設定だけを使う', 'Nur die abgeglichenen', 'Usar solo los sincronizados', 'Garder ceux de la synchro'],
    holdAt: ['멈춤 · 마지막 {0}', 'Paused · last synced {0}', 'Пауза · последний раз {0}', '停止中 · 最終 {0}', 'Pausiert · zuletzt {0}', 'En pausa · última vez {0}', 'En pause · dernière fois {0}'],
    onAt: ['연동 중 · 마지막 {0}', 'On · last synced {0}', 'Включено · последний раз {0}', '同期中 · 最終 {0}', 'An · zuletzt {0}', 'Activa · última vez {0}', 'Active · dernière fois {0}'],
    now: ['지금 맞추기', 'Sync now', 'Синхронизировать', '今すぐ同期', 'Jetzt abgleichen', 'Sincronizar ahora', 'Synchroniser'],
    chars: ['묶은 캐릭터', 'Joined characters', 'Связанные персонажи', 'まとめたキャラクター', 'Verbundene Charaktere', 'Personajes unidos', 'Personnages liés'],
    charsV: ['이 중 아무 캐릭터로 로그인해도 같은 설정이 열려요.', 'Any of them opens the same settings on a new device.', 'Любой из них открывает те же настройки на новом устройстве.', 'どのキャラクターでログインしても同じ設定が開きます。', 'Jeder davon öffnet auf einem neuen Gerät dieselben Einstellungen.', 'Cualquiera de ellos abre los mismos ajustes en otro dispositivo.', 'N’importe lequel ouvre les mêmes réglages sur un nouvel appareil.'],
    add: ['캐릭터 추가', 'Add character', 'Добавить персонажа', 'キャラクターを追加', 'Charakter hinzufügen', 'Añadir personaje', 'Ajouter un personnage'],
    addNo: ['이 캐릭터는 이미 묶여 있어요.', 'This character is joined already.', 'Этот персонаж уже связан.', 'このキャラクターはすでに追加済みです。', 'Dieser Charakter ist schon verbunden.', 'Este personaje ya está unido.', 'Ce personnage est déjà lié.'],
    taken: ['{0} 캐릭터는 따로 연동 중이에요. 여기로 옮길까요? 그쪽에 이 캐릭터뿐이면 그쪽 저장본은 지워져요. 그쪽 기기의 설정은 그대로 남으니, 그 기기에서 다시 켜면 합쳐져요.', '{0} is in another sync. Move it here? If it is the only character there, what that sync has in the store is deleted. The settings on those devices stay, and switching it on there again merges them.', '{0} состоит в другой синхронизации. Перенести сюда? Если там больше нет персонажей, её данные в хранилище удалятся. Настройки на тех устройствах останутся и объединятся, когда вы включите её там снова.', '{0}は別の同期に入っています。こちらに移しますか？そちらがこのキャラクターだけなら、保管先のデータは削除されます。その端末の設定は残るので、もう一度オンにすれば統合されます。', '{0} ist in einem anderen Abgleich. Hierher holen? Ist er dort der einzige Charakter, wird dessen Stand im Speicher gelöscht. Die Einstellungen auf jenen Geräten bleiben; schaltest du dort wieder ein, werden sie zusammengeführt.', '{0} está en otra sincronización. ¿Traerlo aquí? Si es el único personaje allí, lo guardado de esa sincronización se borra. Los ajustes de esos dispositivos se quedan, y al activarla allí otra vez se unen.', '{0} est dans une autre synchro. Le déplacer ici ? S’il y est seul, ce qu’elle garde est effacé. Les réglages de ces appareils restent, et la réactiver là-bas les fusionnera.'],
    move: ['여기로 옮기기', 'Move it here', 'Перенести', 'こちらに移す', 'Hierher holen', 'Traerlo aquí', 'Déplacer ici'],
    remove: ['빼기', 'Remove', 'Убрать', '外す', 'Entfernen', 'Quitar', 'Retirer'],
    devices: ['연동 중인 기기: {0}대', 'Synced devices: {0}', 'Устройств: {0}', '同期中の端末: {0}台', 'Abgeglichene Geräte: {0}', 'Dispositivos: {0}', 'Appareils synchronisés : {0}'],
    others: ['다른 기기 모두 끊기', 'Drop all other devices', 'Отключить остальные', 'ほかの端末をすべて外す', 'Alle anderen trennen', 'Quitar los demás', 'Déconnecter les autres'],
    othersQ: ['이 기기만 남기고 모두 끊을까요? 다른 기기의 설정은 그대로 남고, 코드를 넣으면 다시 연동할 수 있어요.', 'Keep only this device? The others keep their settings and can join again with the code.', 'Оставить только это устройство? На остальных настройки сохранятся, и их можно подключить снова по коду.', 'この端末だけを残しますか？ほかの端末の設定は残り、コードを入れればまた同期できます。', 'Nur dieses Gerät behalten? Die anderen behalten ihre Einstellungen und können mit dem Code wieder dazu.', '¿Dejar solo este dispositivo? Los demás conservan sus ajustes y pueden volver con el código.', 'Garder seulement cet appareil ? Les autres conservent leurs réglages et peuvent revenir avec le code.'],
    undo: ['합치기 전으로 되돌리기', 'Go back to before the merge', 'Вернуть как до объединения', '統合前に戻す', 'Zurück zum Stand davor', 'Volver a antes de unir', 'Revenir avant la fusion'],
    undoQ: ['이 기기를 {0}의 설정으로 되돌리고 연동을 끌까요? 이 기기에서 넘어간 항목도 다른 기기에서 빠져요.', 'Put this device back to its settings of {0} and switch the sync off? What it brought along goes from the other devices too.', 'Вернуть настройки этого устройства от {0} и отключить синхронизацию? То, что пришло с него, исчезнет и на других устройствах.', 'この端末を{0}の設定に戻して同期をオフにしますか？この端末から加わった項目は、ほかの端末からも消えます。', 'Dieses Gerät auf die Einstellungen vom {0} zurücksetzen und den Abgleich ausschalten? Was es mitgebracht hat, verschwindet auch auf den anderen.', '¿Devolver este dispositivo a sus ajustes del {0} y desactivar la sincronización? Lo que aportó también sale de los demás.', 'Remettre cet appareil à ses réglages du {0} et désactiver la synchro ? Ce qu’il avait apporté part aussi des autres.'],
    undone: ['합치기 전 설정으로 되돌렸어요.', 'The settings from before the merge are back.', 'Настройки до объединения восстановлены.', '統合前の設定に戻しました。', 'Der Stand vor dem Zusammenführen ist wieder da.', 'Han vuelto los ajustes de antes de unir.', 'Les réglages d’avant la fusion sont de retour.'],
    off: ['이 기기에서 끄기', 'Switch off here', 'Отключить здесь', 'この端末でオフにする', 'Hier ausschalten', 'Desactivar aquí', 'Désactiver ici'],
    offQ: ['이 기기의 연동을 끌까요? 설정은 이 기기에 그대로 남아요.', 'Switch the sync off on this device? Its settings stay here.', 'Отключить синхронизацию на этом устройстве? Настройки останутся.', 'この端末の同期をオフにしますか？設定はこの端末に残ります。', 'Den Abgleich auf diesem Gerät ausschalten? Die Einstellungen bleiben hier.', '¿Desactivar la sincronización en este dispositivo? Sus ajustes se quedan.', 'Désactiver la synchro sur cet appareil ? Ses réglages restent.'],
    offLast: ['연동된 기기가 이 기기뿐이에요. 끄기 전에 코드를 적어 두지 않으면 저장소에 있는 설정은 다시 열 수 없어요. 이 기기의 설정은 그대로 남아요. 끌까요?', 'This is the only synced device. Unless you write the code down first, what the store has can never be opened again. The settings on this device stay. Switch off?', 'Это единственное подключённое устройство. Если не записать код, данные в хранилище больше не открыть. Настройки на этом устройстве останутся. Отключить?', '同期中の端末はこれだけです。コードを控えておかないと、保管先の設定は二度と開けません。この端末の設定は残ります。オフにしますか？', 'Das ist das einzige verbundene Gerät. Ohne notierten Code lässt sich der Stand im Speicher nie mehr öffnen. Die Einstellungen auf diesem Gerät bleiben. Ausschalten?', 'Es el único dispositivo sincronizado. Si no apuntas antes el código, lo guardado no se podrá abrir nunca más. Los ajustes de este dispositivo se quedan. ¿Desactivar?', 'C’est le seul appareil synchronisé. Sans noter le code, ce qui est gardé ne pourra plus jamais être ouvert. Les réglages de cet appareil restent. Désactiver ?'],
    wipe: ['저장소에서 모두 지우기', 'Delete everything in the store', 'Удалить всё из хранилища', '保管先からすべて削除', 'Alles im Speicher löschen', 'Borrar todo lo guardado', 'Tout effacer du stockage'],
    wipeQ: ['저장소에 있는 설정과 캐릭터 묶음을 모두 지울까요? 모든 기기에서 연동이 꺼지고, 각 기기의 설정은 그대로 남아요. 지운 저장본은 되돌릴 수 없어요.', 'Delete the stored settings and the list of joined characters? The sync goes off on every device, the settings on each stay. What is deleted cannot be brought back.', 'Удалить сохранённые настройки и список связанных персонажей? Синхронизация отключится везде, настройки на устройствах останутся. Удалённое не восстановить.', '保管先の設定とまとめたキャラクターをすべて削除しますか？全端末で同期がオフになり、各端末の設定は残ります。削除したデータは元に戻せません。', 'Den gespeicherten Stand und die verbundenen Charaktere löschen? Der Abgleich geht überall aus, die Einstellungen auf jedem Gerät bleiben. Gelöschtes kommt nicht zurück.', '¿Borrar los ajustes guardados y la lista de personajes unidos? La sincronización se apaga en todos, y los ajustes de cada dispositivo se quedan. Lo borrado no se puede recuperar.', 'Effacer les réglages gardés et la liste des personnages liés ? La synchro s’arrête partout, les réglages de chaque appareil restent. Ce qui est effacé ne revient pas.'],
    wiped: ['저장소에서 모두 지웠어요. 이 기기의 설정은 그대로예요.', 'Everything in the store is deleted. The settings on this device are as they were.', 'Всё удалено из хранилища. Настройки на этом устройстве не изменились.', '保管先からすべて削除しました。この端末の設定はそのままです。', 'Im Speicher ist alles gelöscht. Die Einstellungen auf diesem Gerät sind unverändert.', 'Se ha borrado todo lo guardado. Los ajustes de este dispositivo siguen igual.', 'Tout est effacé du stockage. Les réglages de cet appareil n’ont pas changé.'],
    out: ['캐릭터 메뉴에서 모두 로그아웃하면 이 기기의 연동도 꺼져요.', 'Signing out all characters in the menu switches the sync off here too.', 'Выход всех персонажей в меню отключает и синхронизацию здесь.', 'キャラクターメニューで全員ログアウトすると、この端末の同期もオフになります。', 'Meldest du im Menü alle Charaktere ab, geht der Abgleich hier auch aus.', 'Si cierras la sesión de todos en el menú, la sincronización también se apaga aquí.', 'Déconnecter tous les personnages dans le menu coupe aussi la synchro ici.'],
    back: ['취소', 'Cancel', 'Отмена', 'キャンセル', 'Abbrechen', 'Cancelar', 'Annuler'],
    close: ['닫기', 'Close', 'Закрыть', '閉じる', 'Schließen', 'Cerrar', 'Fermer'],
    eTier: ['멤버십이 없어 연동을 멈췄어요. 이 기기의 설정은 그대로 쓸 수 있어요. 저장본은 {0}까지 두고, 그 전에 멤버십이 돌아오면 이어져요.', 'No membership, so the sync is paused. The settings on this device go on working. The store keeps its copy until {0}; with a membership before that it goes on.', 'Членства нет, синхронизация приостановлена. Настройки на этом устройстве работают как прежде. Копия хранится до {0}; если членство вернётся раньше, всё продолжится.', 'メンバーシップがないため同期を止めています。この端末の設定はそのまま使えます。保管データは{0}まで残り、それまでに戻れば再開します。', 'Keine Mitgliedschaft, der Abgleich pausiert. Die Einstellungen auf diesem Gerät gelten weiter. Der Stand bleibt bis {0} gespeichert; kommt vorher eine Mitgliedschaft, geht es weiter.', 'Sin membresía la sincronización está en pausa. Los ajustes de este dispositivo siguen funcionando. Lo guardado se conserva hasta el {0}; si vuelve antes, continúa.', 'Sans adhésion, la synchro est en pause. Les réglages de cet appareil restent utilisables. La copie est gardée jusqu’au {0} ; si l’adhésion revient avant, tout reprend.'],
    eTierNew: ['{0}: Ruby 이상 멤버십이 확인되지 않았어요. 방금 후원하셨다면 등록까지 1~2시간쯤 걸려요.', 'No membership from Ruby up was found for {0}. After a donation it usually takes one to two hours.', 'Членство от Ruby для {0} не найдено. После пожертвования обычно проходит 1–2 часа.', '{0}のRuby以上のメンバーシップが確認できません。寄付の直後は登録まで通常1〜2時間かかります。', 'Für {0} wurde keine Mitgliedschaft ab Ruby gefunden. Nach einer Spende dauert es meist ein bis zwei Stunden.', 'No se ha encontrado una membresía desde Ruby para {0}. Tras una donación suele tardar una o dos horas.', 'Aucune adhésion à partir de Ruby trouvée pour {0}. Après un don, comptez une à deux heures.'],
    eNet: ['저장소에 연결하지 못했어요. 바꾼 설정은 이 기기에 있고, 연결되면 자동으로 맞춰요.', 'The store could not be reached. Your changes are on this device and go out when it answers again.', 'Нет связи с хранилищем. Изменения сохранены на этом устройстве и уйдут, когда связь вернётся.', '保管先に接続できませんでした。変更はこの端末にあり、つながり次第自動で同期します。', 'Der Speicher ist nicht erreichbar. Änderungen liegen auf diesem Gerät und gehen hinaus, sobald er antwortet.', 'No se pudo conectar con el almacén. Los cambios están en este dispositivo y se enviarán cuando responda.', 'Stockage injoignable. Vos changements sont sur cet appareil et partiront dès qu’il répondra.'],
    eDay: ['오늘 저장할 수 있는 횟수를 다 썼어요. 내일 이어서 맞춰요.', 'Today\'s number of saves is used up. It goes on tomorrow.', 'Дневной лимит сохранений исчерпан. Продолжится завтра.', '今日の保存回数を使い切りました。明日再開します。', 'Die Speicherungen für heute sind aufgebraucht. Morgen geht es weiter.', 'Se han agotado los guardados de hoy. Continúa mañana.', 'Le nombre d’enregistrements du jour est atteint. Reprise demain.'],
    eForm: ['설정이 너무 커서 저장하지 못했어요. 즐겨찾기나 추적 목록을 줄여 주세요.', 'The settings are too large to store. Shorten the bookmarks or the tracking list.', 'Настройки слишком велики. Сократите закладки или список слежения.', '設定が大きすぎて保存できません。ブックマークか追跡リストを減らしてください。', 'Die Einstellungen sind zu groß. Kürze Lesezeichen oder die Verfolgungsliste.', 'Los ajustes ocupan demasiado. Reduce los marcadores o la lista de seguimiento.', 'Les réglages sont trop volumineux. Réduisez les signets ou la liste de suivi.'],
    eClosed: ['지금은 연동을 잠시 멈춰 두었어요. 설정은 이 기기에 그대로 있어요.', 'The sync is paused for everyone at the moment. Your settings are on this device.', 'Синхронизация временно приостановлена для всех. Настройки остаются на устройстве.', '現在、同期を一時停止しています。設定はこの端末に残っています。', 'Der Abgleich pausiert gerade für alle. Deine Einstellungen sind auf diesem Gerät.', 'La sincronización está en pausa para todos. Tus ajustes están en este dispositivo.', 'La synchro est en pause pour tout le monde. Vos réglages sont sur cet appareil.'],
    eVersion: ['다른 기기의 Cat\'s Eye가 더 새 버전이에요. 이 기기를 업데이트하면 이어져요.', 'Another device runs a newer Cat\'s Eye. Update this one to go on.', 'На другом устройстве более новая версия Cat\'s Eye. Обновите эту.', '別の端末のCat\'s Eyeのほうが新しい版です。この端末を更新すると再開します。', 'Ein anderes Gerät hat ein neueres Cat\'s Eye. Aktualisiere dieses hier.', 'Otro dispositivo tiene un Cat\'s Eye más nuevo. Actualiza este.', 'Un autre appareil a une version plus récente de Cat\'s Eye. Mettez celui-ci à jour.'],
    eCode: ['코드가 맞지 않아요. 다시 확인해 주세요.', 'That code does not fit. Check it again.', 'Код не подходит. Проверьте ещё раз.', 'コードが違います。もう一度確認してください。', 'Der Code passt nicht. Bitte prüfen.', 'El código no coincide. Revísalo.', 'Ce code ne correspond pas. Vérifiez-le.'],
    eOpen: ['저장본을 열지 못했어요. 이 기기의 설정은 그대로예요. 다른 기기가 괜찮다면 여기서 껐다가 다시 켜 주세요.', 'The stored copy could not be opened. The settings on this device are untouched. If another device works, switch it off and on again here.', 'Не удалось открыть сохранённую копию. Настройки здесь не тронуты. Если другое устройство работает, отключите и включите здесь снова.', '保管データを開けませんでした。この端末の設定はそのままです。ほかの端末が正常なら、ここでオフにしてからもう一度オンにしてください。', 'Der gespeicherte Stand ließ sich nicht öffnen. Hier ist nichts verändert. Läuft ein anderes Gerät, schalte hier aus und wieder ein.', 'No se pudo abrir la copia guardada. Los ajustes de aquí no han cambiado. Si otro dispositivo funciona, desactiva y activa aquí.', 'La copie gardée n’a pas pu être ouverte. Rien n’a changé ici. Si un autre appareil fonctionne, désactivez puis réactivez ici.'],
    eDevice: ['다른 기기에서 이 기기의 연동을 껐어요. 설정은 그대로 남아 있어요.', 'The sync of this device was switched off from another one. The settings are still here.', 'Синхронизация этого устройства отключена с другого. Настройки остались.', '別の端末からこの端末の同期がオフにされました。設定は残っています。', 'Der Abgleich dieses Geräts wurde von einem anderen aus beendet. Die Einstellungen sind noch da.', 'Otro dispositivo desactivó la sincronización de este. Los ajustes siguen aquí.', 'La synchro de cet appareil a été coupée depuis un autre. Les réglages sont toujours là.'],
    eMany: ['캐릭터는 20개까지 묶을 수 있어요.', 'Up to 20 characters can be joined.', 'Можно связать до 20 персонажей.', 'まとめられるのは20キャラクターまでです。', 'Bis zu 20 Charaktere lassen sich verbinden.', 'Se pueden unir hasta 20 personajes.', 'Jusqu’à 20 personnages peuvent être liés.'],
    eLogin: ['로그인을 확인하지 못했어요. 다시 로그인해 주세요.', 'The login could not be confirmed. Log in again.', 'Не удалось подтвердить вход. Войдите снова.', 'ログインを確認できませんでした。もう一度ログインしてください。', 'Der Login ließ sich nicht bestätigen. Bitte neu anmelden.', 'No se pudo confirmar el acceso. Vuelve a acceder.', 'La connexion n’a pas pu être confirmée. Reconnectez-vous.'],
    more: ['다른 기기에 있는 목록이 더 길어서 {0}개는 여기 보이지 않아요. 지워진 건 아니에요.', '{0} entries of longer lists do not show here. They are not lost.', 'Записей из длинных списков, не показанных здесь: {0}. Они не потеряны.', '一覧の上限を超えた{0}件はここに表示されません。消えてはいません。', '{0} Einträge aus längeren Listen erscheinen hier nicht. Sie sind nicht verloren.', '{0} entradas de listas más largas no se ven aquí. No se han perdido.', '{0} éléments de listes trop longues ne s’affichent pas ici. Ils ne sont pas perdus.']
  };
  var E = null, Y = null, el = null, from = null, st = { at: 'home' }, names = {}, GO = 'wcmap:syncGo', GO_MS = 30 * 60000;

  function T(k) { var a = arguments, r = TX[k]; return String(r[Math.max(0, LANGS.indexOf(E.lang()))] || r[1]).replace(/\{(\d)\}/g, function (_, n) { return a[+n + 1] == null ? '' : a[+n + 1]; }); }
  function day(ms) { return new Date(ms).toLocaleDateString(E.locale(), { year: 'numeric', month: 'short', day: 'numeric' }); }
  function time(ms) { return new Date(ms).toLocaleString(E.locale(), new Date(ms).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function why(e) {   // what went wrong, in the player's words
    var m = e && e.message;
    return m === 'tier' ? (st.me && !(e.body && e.body.until) ? T('eTierNew', st.me.name) : T('eTier', day((e.body && e.body.until) || Date.now()))) : m === 'code' ? T('eCode') : m === 'day' ? T('eDay') : m === 'form' ? T('eForm') : m === 'closed' ? T('eClosed') : m === 'version' ? T('eVersion') :
      m === 'many' ? T('eMany') : ['login', 'old', 'scope', 'owner', 'state', 'token'].indexOf(m) >= 0 ? T('eLogin') : T('eNet');
  }
  function btn(act, text, cls, more) { return '<button type="button" data-sy="' + act + '"' + (cls ? ' class="' + cls + '"' : '') + (more || '') + '>' + E.esc(text) + '</button>'; }
  function p(text, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + E.esc(text) + '</p>'; }
  function facts() { return '<dl class="sy-facts">' + ['moves', 'stays', 'where'].map(function (k) { return '<dt>' + E.esc(T(k)) + '</dt><dd>' + E.esc(T(k + 'V')) + '</dd>'; }).join('') + '</dl>'; }
  function codeBox() { return '<div class="sy-code"><code>' + E.esc(Y.showCode(Y.conf().code)) + '</code>' + btn('copy', st.copied ? T('copied') : T('copy')) + '</div>' + p(T('codeV'), 'note'); }

  function home() {
    var c = Y.conf(), S = E.sso(), cur = S && S.current(), w = S && S.plain(), h = '';
    if (!c) {
      if (Y.state.err === 'device') h += p(T('eDevice'), 'sy-warn');
      var easy = cur && w && w.id === cur.id;   // logged in for the name alone: that login says who it is
      return h + p(T('lead'), 'sy-lead') + facts() + p(T('tier')) + '<div class="adm-acts">' + (easy ? btn('goAs', T('goAs', cur.name), 'adm-go') + btn('go', T('goOther')) : btn('go', T('go'), 'adm-go')) + btn('tiers', T('tiers')) + '</div>' + p(T('login'), 'note');
    }
    var err = Y.state.err, dis = Y.state.busy ? ' disabled' : '', hid = hiddenN();
    if (err) h += p(err === 'tier' ? T('eTier', day(Y.state.until || Date.now())) : err === 'code' ? T('eOpen') : why({ message: err }), 'sy-warn') + (err === 'tier' ? '<div class="adm-acts">' + btn('tiers', T('tiers')) + '</div>' : '');
    h += '<div class="sy-row"><b role="status">' + E.esc(Y.state.busy ? T('wait') : err && err !== 'net' ? T('holdAt', time(c.at)) : T('onAt', time(c.at))) + '</b>' + btn('now', T('now'), '', dis) + '</div>';
    if (hid) h += p(T('more', hid), 'note');
    h += '<section><h3>' + E.esc(T('code')) + '</h3>' + (st.code ? codeBox() : '<div class="adm-acts">' + btn('show', T('show')) + '</div>') + '</section>';
    h += '<section><h3>' + E.esc(T('chars')) + '</h3>' + p(T('charsV'), 'note') + '<ul class="adm-list sy-chars">' + (c.chars || []).map(function (id) {
      return '<li><span><img src="https://images.evetech.net/characters/' + (+id) + '/portrait?size=64" width="28" height="28" alt=""> ' + E.esc(names[id] || '#' + id) + '</span>' + ((c.chars || []).length > 1 ? btn('remove', T('remove'), 'link', ' data-id="' + (+id) + '"') : '') + '</li>';
    }).join('') + '</ul><div class="adm-acts">' + btn('add', T('add')) + '</div></section>';
    h += '<section class="sy-end"><div class="sy-row"><span>' + E.esc(T('devices', c.devices || 1)) + '</span>' + (c.devices > 1 ? btn('others', T('others')) : '') + '</div><div class="adm-acts">' + (Y.undoOf() ? btn('undo', T('undo')) : '') + btn('off', T('off')) + btn('wipe', T('wipe'), 'bad') + '</div>' + p(T('out'), 'note') + '</section>';
    return h + '<details class="tip"><summary>' + E.esc(T('moves') + ' · ' + T('stays') + ' · ' + T('where')) + '</summary>' + facts() + p(T('tier')) + '</details>';
  }
  function hiddenN() { var s = Y.parts.entries(), n = 0; Object.keys(s.l).forEach(function (k) { if (s.l[k] === '' && s.e[k] && s.e[k].length > 1) n++; }); return n; }
  function body() {
    if (st.busy) return p(T('wait'));
    if (st.at === 'new') return '<h3>' + E.esc(T('newH', st.me.name)) + '</h3>' + p(T('newV')) + '<div class="adm-acts">' + btn('new', T('newGo'), 'adm-go') + btn('go', T('goOther')) + btn('home', T('back')) + '</div>';
    if (st.at === 'code') return '<form data-syf="code"><label for="syCode"><h3>' + E.esc(T('enterH')) + '</h3></label>' + p(T('enterV')) + '<div class="sy-code"><input id="syCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="XXXX-XXXX-XXXX" value="' + E.esc(st.typed || '') + '"><button type="submit" class="adm-go">' + E.esc(T('open')) + '</button></div></form><div class="adm-acts">' + btn('lost', T('lost'), 'link') + btn('home', T('back'), 'link') + '</div>';
    if (st.at === 'both') return '<h3>' + E.esc(T('bothH')) + '</h3>' + p(T('bothV', st.n)) + '<div class="adm-acts">' + btn('both', T('both'), 'adm-go') + btn('theirs', T('theirs')) + btn('home', T('back')) + '</div>';
    if (st.at === 'taken') return p(T('taken', st.me.name)) + '<div class="adm-acts">' + btn('move', T('move'), 'adm-go') + btn('home', T('back')) + '</div>';
    if (st.at === 'ask') return p(st.q) + '<div class="adm-acts">' + btn('yes', st.yes, st.bad ? 'bad' : 'adm-go') + btn('home', T('back')) + '</div>';
    return home();
  }
  function draw() {
    if (!el) return;
    var f = root.document.activeElement, had = f && el.contains(f) && (f.dataset.sy || f.id), t = el.querySelector('#syCode'), top = el.querySelector('.adm-body');
    if (t) st.typed = t.value;
    var y = top ? top.scrollTop : 0;
    el.innerHTML = '<div class="adm-win sy-win"><header class="adm-head"><h2 id="syH">' + E.esc(T('title')) + '</h2>' + btn('close', '×', 'adm-x', ' aria-label="' + E.esc(T('close')) + '"') + '</header>' + (st.msg ? '<p class="adm-msg' + (st.ok ? '' : ' bad') + '" role="alert">' + E.esc(st.msg) + '</p>' : '') + '<div class="adm-body">' + body() + '</div></div>';
    el.querySelector('.adm-body').scrollTop = y;
    var to = el.querySelector('#syCode') || (had && (el.querySelector('[data-sy="' + had + '"]'))) || el.querySelector('.adm-body .adm-go') || el.querySelector('.adm-x');
    if (to && to !== root.document.activeElement) to.focus({ preventScroll: true });
    needNames();
  }
  function needNames() {
    var c = Y.conf(), S = E.sso(), want;
    if (S) S.chars().forEach(function (x) { names[x.id] = x.name; });
    want = ((c && c.chars) || []).filter(function (id) { return names[id] === undefined; });
    if (!want.length) return;
    want.forEach(function (id) { names[id] = ''; });
    E.names(want).then(function (l) { l.forEach(function (x) { names[x.id] = x.name; }); if (st.at === 'home') draw(); }, function () { /* the number stands there */ });
  }
  function go(at, more) { st = Object.assign({ at: at }, more); draw(); }
  function wait(job, keep) {   // keep: what the window shows when it failed
    var was = st; st = Object.assign({}, st, { busy: true, msg: '' }); draw();
    return job.catch(function (e) { st = Object.assign({}, keep || was, { busy: false, msg: why(e), ok: false }); draw(); });
  }
  function ask(q, yes, job, bad) { go('ask', { q: q, yes: yes, job: job, bad: bad }); }

  // ---------- logins: on the web the page leaves for EVE and comes back to back() ----------
  function login(what) {
    try { root.sessionStorage.setItem(GO, JSON.stringify({ at: Date.now(), what: what })); } catch (e) { /* the window opens again, then */ }
    st = Object.assign({}, st, { busy: true, msg: '' }); draw();
    E.sso().who().then(function (c) { if (c && c.who) back(c); else go('home'); }, function (e) { go('home', e && e.message === 'stay' ? {} : { msg: why(e && e.message ? e : { message: 'login' }) }); });
  }
  function back(c) {
    var g = null; try { g = JSON.parse(root.sessionStorage.getItem(GO) || 'null'); root.sessionStorage.removeItem(GO); } catch (e) { /* none */ }
    names[c.id] = c.name; show();
    if (g && g.what === 'add' && Date.now() - g.at < GO_MS && Y.active()) add(c); else if (Y.active()) go('home'); else look(c);
  }
  function look(c) {
    st = { at: 'home', me: c };
    wait(Y.ask('peek', 'Bearer ' + c.who, {}).then(function (j) { go('code', { me: c, j: j }); }, function (e) { if (e.message !== 'none') throw e; go('new', { me: c }); }), { at: 'home' });
  }
  function add(c, move) {
    if (!move && (Y.conf().chars || []).indexOf(c.id) >= 0) { go('home', { msg: T('addNo'), ok: true }); return; }
    st = { at: 'home' };
    wait(Y.mine('add', { token: c.who, move: move ? 1 : 0 }).then(function (j) { Y.note(j); go('home'); if (Y.state.err === 'tier') Y.retry(); }, function (e) { if (e.message !== 'taken') throw e; go('taken', { me: c }); }), { at: 'home' });
  }
  function join(how) { var s = st; wait(Y.join(s.me.who, s.got, s.j.doc, s.j.rev, how).then(function () { go('home'); }), s); }
  function submit() {
    var s = st, code = Y.cleanCode(el.querySelector('#syCode').value);
    s.typed = el.querySelector('#syCode').value;
    if (code.length !== Y.CODE_N) { s.msg = T('eCode'); s.ok = false; draw(); return; }
    wait(Y.tryCode(code, s.j.doc).then(function (got) { s.got = got; s.n = Y.apart(got.d); s.busy = false; s.msg = ''; st = s; if (s.n) { s.at = 'both'; draw(); } else join('both'); }), s);
  }

  function press(e) {
    if (e.target === el) { close(); return; }
    var b = e.target.closest('[data-sy]'), a = b && b.dataset.sy, c = Y.conf(), s = st, S = E.sso(), cur = S && S.current();
    if (!a) return;
    if (a === 'close') close();
    else if (a === 'home') go('home');
    else if (a === 'tiers') { close(); E.tiers(); }
    else if (a === 'go') login('on');
    else if (a === 'goAs') wait(S.proof().then(function (tok) { look({ id: cur.id, name: cur.name, who: tok }); }));
    else if (a === 'new') wait(Y.begin(s.me.who).then(function () { go('home', { code: true }); }));
    else if (a === 'both' || a === 'theirs') join(a);
    else if (a === 'lost') ask(T('lostQ'), T('newGo'), function () { return Y.ask('reset', 'Bearer ' + s.me.who, {}).then(function () { return Y.begin(s.me.who); }).then(function () { go('home', { code: true }); }); }, true);
    else if (a === 'now') Y.retry();
    else if (a === 'show') { st.code = true; draw(); }
    else if (a === 'copy') { root.navigator.clipboard.writeText(Y.showCode(c.code)).then(function () { st.copied = true; draw(); }, function () { /* it stands there to be typed */ }); }
    else if (a === 'add') login('add');
    else if (a === 'move') add(s.me, true);
    else if (a === 'remove') wait(Y.mine('remove', { char: +b.dataset.id }).then(function (j) { Y.note(j); go('home'); }));
    else if (a === 'others') ask(T('othersQ'), T('others'), function () { return Y.mine('others').then(function (j) { Y.note(j); go('home'); }); });
    else if (a === 'undo') ask(T('undoQ', day(Y.undoOf().at)), T('undo'), function () { return Y.undo().then(function () { go('home', { msg: T('undone'), ok: true }); }); });
    else if (a === 'off') ask(T(c.devices > 1 ? 'offQ' : 'offLast'), T('off'), function () { return Y.off().then(function () { go('home'); }); });
    else if (a === 'wipe') ask(T('wipeQ'), T('wipe'), function () { return Y.wipe().then(function () { go('home', { msg: T('wiped'), ok: true }); }); }, true);
    else if (a === 'yes') wait(s.job(), s);
  }
  function key(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    var l = Array.from(el.querySelectorAll('button:not(:disabled), input, summary, a[href]')).filter(function (x) { return x.getClientRects().length; }), D = root.document;
    if (!l.length) return;
    if (e.shiftKey && D.activeElement === l[0]) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && D.activeElement === l[l.length - 1]) { e.preventDefault(); l[0].focus(); }
  }
  function show() {
    if (el) return;
    var D = root.document;
    from = D.activeElement;
    el = D.createElement('div'); el.className = 'adm sy'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'syH');
    el.addEventListener('click', function (e) { e.stopPropagation(); press(e); });
    el.addEventListener('keydown', key);
    el.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    D.body.appendChild(el);
  }
  function close() { if (!el) return; el.remove(); el = null; st = { at: 'home' }; if (from && from.isConnected) from.focus(); }
  function open() { show(); go('home'); if (Y.active() && !Y.held()) Y.run(true); }
  // env: as for WCSync.init, with locale()
  function init(env, sync) { E = env; Y = sync; Y.on(function () { if (el && st.at === 'home' && !st.busy) draw(); }); }

  var X = { init: init, open: open, back: back, setLang: draw, TX: TX, LANGS: LANGS };
  if (typeof module === 'object' && module.exports) module.exports = X; else root.WCSyncWin = X;
})(typeof window !== 'undefined' ? window : globalThis);
