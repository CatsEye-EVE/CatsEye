/* Owner window: notices, banners and who uses the analyses without the daily count ("unlimited": read by app/sso.js) in
   the notice repository (banners.json and assets/banners/), written through the GitHub API, plus the anonymous usage lines of the online counter. Opened with #admin.
   Entry is a password: a fine-grained token limited to that repository, sealed with AES-256-GCM under a PBKDF2-SHA256
   key from the password, kept on this device only (wcmap:adminBox). Older versions published the sealed token in the
   public repository as admin.json, where anyone could try passwords offline; setting up deletes that file.
   The open token stays in this page's memory only: nothing readable is written to localStorage or sessionStorage, and
   what older versions kept there (wcmap:admin, wcmap:adminToken) is wiped on load. A token that can also reach the app
   repository (CatsEye) is refused, so the notice token can never change the site's code. */
(function (root) {
  'use strict';
  var API = 'https://api.github.com', FILE = 'banners.json', KEYFILE = 'admin.json', IMG_DIR = 'assets/banners/';
  var AUTHOR = { name: 'Enso Mighty', email: 'noreply@catseye-eve.github.io' };
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], LANG_NAME = { ko: '한국어', en: 'English', ru: 'Русский', ja: '日本語', de: 'Deutsch', es: 'Español', fr: 'Français' };
  var IMG_MAX = 1024 * 1024, TEXT_MAX = 2000, TITLE_MAX = 120, SECS = 8, SECS_MIN = 3, SECS_MAX = 120, PW_MIN = 12, ITER = 600000, SESSION = 'wcmap:adminToken';
  var S = {
    ko: {
      title: '관리자', close: '닫기', tNotice: '공지', tBanner: '배너', tFree: '후원자 등급', tTell: '제보', tStats: '접속 통계', tSet: '설정',
      loading: '불러오는 중입니다.', loadFail: '불러오지 못했습니다: {0}', saving: '저장하는 중입니다.',
      saved: '저장했습니다. 새로 여는 화면에는 5분, 이미 열려 있는 화면에는 15분 안에 뜹니다.',
      saveFail: '저장하지 못했습니다: {0}', conflict: '그사이 다른 곳에서 파일이 바뀌었습니다. 새로 불러왔으니 다시 저장해 주세요.',
      changed: '항목이 바뀌었거나 삭제되었습니다. 작성한 내용은 그대로 남아 있습니다.',
      keyLoading: '설정을 불러오는 중입니다.', pw: '관리자 비밀번호',
      unlockGo: '들어가기', opening: '여는 중입니다.', pwBad: '비밀번호가 맞지 않습니다.',
      noKey: '이 기기에는 아직 설정이 없습니다. 아래 순서대로 설정해 주세요.',
      oldKey: '공개 저장소에 예전 열쇠 파일(admin.json)이 남아 있습니다. GitHub에서 예전 토큰을 지우고, 아래에서 새 토큰으로 설정해 주세요. 설정하면 이 파일은 지워집니다.',
      oldGone: '공개 저장소의 예전 열쇠 파일을 지웠습니다.', setupHead: '처음 설정 · 열쇠 바꾸기', setupSteps: [
        '아래 링크를 누르면 GitHub 토큰 만들기 화면이 이름, 소유자({0}), 기간 1년, 권한(Contents 쓰기)이 채워진 채로 열립니다. GitHub 로그인이 필요합니다.',
        'Repository access에서 Only select repositories를 고르고 {1} 저장소 하나만 고릅니다.',
        '맨 아래 Generate token을 누르고, 나온 github_pat_… 글자를 복사합니다.',
        '아래 칸에 붙여 넣고 새 비밀번호를 정한 뒤 설정하기를 누릅니다. 1년 뒤 만료되면 같은 순서로 열쇠만 바꾸면 됩니다.'],
      tokenLink: 'GitHub 토큰 만들기 화면 열기', tokenField: 'GitHub 토큰 (github_pat_로 시작)',
      pwNew: '새 비밀번호 (12자 이상, 문장처럼 길게)', pwAgain: '새 비밀번호 한 번 더', setupGo: '설정하기',
      checking: '열쇠를 확인하는 중입니다.', sealing: '비밀번호로 잠그는 중입니다.',
      setupDone: '설정했습니다. 이 기기에서는 비밀번호만 넣으면 됩니다. 다른 기기에서는 토큰을 새로 만들어 같은 순서로 설정해 주세요.',
      noRepo: '이 토큰으로는 {0} 저장소를 열 수 없습니다. 저장소 선택을 확인해 주세요.', noPush: '이 토큰으로는 {0}에 쓸 수 없습니다. Contents 권한을 Read and write로 해 주세요.',
      ePwShort: '비밀번호는 12자 이상이어야 합니다.', ePwSame: '두 비밀번호가 다릅니다.',
      keyNote: '토큰은 비밀번호로 잠가서 이 기기에만 저장하고, 어디에도 올리지 않습니다. 풀린 토큰은 api.github.com 말고는 보내지 않습니다. 비밀번호를 잊으면 열쇠 바꾸기로 새로 설정하면 됩니다.',
      setSession: '열린 토큰은 이 화면에만 있고 어디에도 저장하지 않습니다. 새로 고치거나 창을 닫으면 다시 비밀번호를 물어봅니다.',
      classic: 'github_pat_로 시작하는 토큰만 쓸 수 있습니다. 예전 방식 토큰은 모든 저장소에 쓸 수 있어서 받지 않습니다.',
      wide: '이 토큰은 앱 저장소({0})에도 닿습니다. 토큰을 만들 때 Only select repositories에서 {1} 저장소 하나만 골라 새로 만들어 주세요.',
      wideCheck: '토큰 범위를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      lock: '이 기기에서 잠그기', locked: '잠갔습니다.', pwHead: '비밀번호 바꾸기', pwGo: '바꾸기',
      pwDone: '이 기기의 비밀번호를 바꿨습니다.',
      expired: '열쇠가 만료되었거나 지워졌습니다. 아래에서 열쇠를 바꿔 주세요.',
      autoNotice: '앱에 지금 보이는 버전 공지 (patches.json에서 자동)', autoNone: '버전 공지를 아직 못 읽었습니다. 사이트의 data/patches.json에서 자동으로 만듭니다.',
      oldPatch: '앱에 안 보이는 옛 버전 공지입니다. 버전 공지는 patches.json에서 자동으로 만들어서 이 줄은 지워도 됩니다.',
      newNotice: '새 공지', newBanner: '새 배너', edit: '수정', up: '위로', top: '맨 위로', del: '삭제', hide: '숨기기', show: '보이기',
      save: '저장', cancel: '취소', none: '없습니다.', delAsk: '"{0}"을(를) 지울까요?',
      fTitle: '제목', fText: '내용', fMore: '다른 언어 (ru, ja, de, es, fr)', fUrl: '링크 (https:// 또는 mailto:, 없어도 됨)',
      fChannel: '게임 채널 이름 (링크가 없을 때 누르면 복사, 없어도 됨)', fLangs: '보여 줄 화면 언어 (하나도 안 고르면 전부)',
      fFrom: '시작일 (EVE 시간)', fUntil: '마지막 날 (EVE 시간)', fRenew: '닫은 사람에게도 다시 보이기',
      fName: '이름 (마우스를 올리면 보임)', fImg: '그림 (1200×200, PNG·JPG·WebP·GIF, 1MB까지)', fImgKeep: '그림을 바꿀 때만 고르세요.',
      eText: '한국어나 영어 내용 중 하나는 있어야 합니다.', eLong: '{0}이(가) 너무 깁니다.', eUrl: '링크는 https:// 또는 mailto:로 시작해야 합니다.',
      eDate: '날짜가 맞지 않습니다.', eName: '이름을 넣어 주세요.', eImg: '그림을 골라 주세요.', eImgType: 'PNG·JPG·WebP·GIF 그림만 됩니다.',
      eImgBig: '그림이 1MB를 넘습니다.', wRatio: '그림이 {0}×{1}입니다. 1200×200(6:1)이 아니면 잘리거나 늘어나 보입니다.',
      secs: '보이는 시간', secsUnit: '초', secsSave: '시간 저장', secsNote: '배너마다 몇 초 동안 보일지 정할 수 있습니다. {0}초부터 {1}초까지 되고, 따로 정하지 않으면 {2}초입니다. 여러 개를 바꾼 뒤 한 번만 저장해도 모두 저장됩니다.', eSecs: '보이는 시간은 {0}초부터 {1}초까지 정수로 넣어 주세요.', byLang: '화면 언어별로 보기', byAll: '전체',
      stHidden: '숨김', stOver: '기간 끝남', stSoon: '시작 전', stOn: '보이는 중', stAll: '모든 언어', stEver: '기간 없음',
      newFree: '직접 등록', freeWhat: 'Ruby는 캐릭터 1개, Obsidian은 콥 전체에 적용됩니다. Ruby는 콥·얼라 분석에서 독트린 4개와 FC까지, Obsidian은 독트린 6개와 피팅, 플릿 주축 파일럿까지 볼 수 있고 둘 다 분석 횟수가 무제한이고 윈도우 프로그램 Cat\'s Eye Preview를 쓸 수 있습니다. VIP는 후원과 관계없이 직접 지정하는 등급으로, Obsidian의 모든 기능을 쓸 수 있습니다. 캐릭터, 콥, 얼라이언스 모두 지정할 수 있습니다. 얼라이언스 단위 후원은 자동 등록하지 않습니다. 직접 상담한 뒤 [직접 등록]으로 추가하세요.',
      giftHead: '받은 후원', giftGo: '받은 후원 불러오기', giftWhat: '{0}의 지갑에서 최근 30일 입금 내역을 읽습니다. EVE가 1시간마다 갱신하므로 방금 들어온 ISK는 늦게 보일 수 있습니다. 콥 버튼은 보낸 캐릭터의 콥에 등록하니, 사유의 콥 이름과 같은지 확인하세요.',
      giftPlan: '{0} · {1} · 1개월당 {2} ISK', giftNone: '최근 30일 입금 내역이 없습니다.', giftDone: '등록함', giftLow: '1개월 금액 미만',
      giftBtn: '{2} · {0} {1}개월', giftAsk: '{0} "{1}"을(를) {3} 등급으로 {2}까지 등록할까요?', giftNote: '사유: {0}', giftPart: '지갑 기록 일부를 받지 못했습니다. 잠시 뒤 다시 불러와 주세요.',
      giftLogin: '이 기기에서 {0} 캐릭터로 로그인하고 자산·지갑 읽기를 허용해야 볼 수 있습니다. 로그인하고 돌아오면 관리자 비밀번호를 다시 넣어 주세요.', giftGuess: '추정 · {2} · {0} {1}개월', giftUnsure: '사유로 콥을 확정하지 못했습니다.', giftAlly: '얼라이언스 단위로 보이는 후원입니다. 직접 상담한 뒤 등록하세요.',
      autoHead: '자동 등록', autoWhat: 'GitHub 서버가 1시간마다 {0}의 지갑을 확인해 새 후원을 자동으로 등록합니다. EVE의 지갑 기록도 1시간마다 갱신되므로 입금 후 등록까지 보통 1~2시간 걸립니다. 콥을 확정하지 못한 후원과, 얼라이언스가 이미 Obsidian인 캐릭터와 콥의 입금은 등록하지 않고 아래 목록에 남깁니다.',
      autoOff: '설정 전', autoOn: '작동 중', autoLate: '확인 지연', autoBad: '로그인이 거부되었습니다. 다시 연결해 주세요.', autoFail: '마지막 실행 실패', autoLast: '마지막 확인 {0}', autoHeld: '확인 필요 {0}건', autoGo: '지갑 연결', autoRe: '지갑 다시 연결',
      autoKey: '{0} 지갑 로그인이 준비되었습니다. 지갑 읽기 권한만 있고 이 화면을 닫으면 사라집니다.', autoWrong: '{0} 캐릭터로 로그인했습니다. {1} 캐릭터로 다시 연결해 주세요.', autoDone: '완료',
      autoSteps: ['[로그인 키 복사]를 누릅니다.', '[GitHub Secrets 화면 열기]를 누릅니다. 목록 화면이 나오면 초록색 New repository secret 버튼을 누릅니다.', '위쪽 Name 칸에 {0}, 아래쪽 Secret 칸에 복사한 키를 넣고 Add secret을 누릅니다. 이미 있으면 {0} 옆 연필 버튼으로 값을 바꿉니다.', '다른 콥에 있는 본인 부캐가 ISK를 보낼 일이 있으면 {1}이라는 이름의 Secret을 하나 더 만들고 캐릭터 이름을 한 줄에 하나씩 넣습니다. 그 캐릭터는 공개 목록에 등록되지 않습니다.'],
      autoCopy: '로그인 키 복사', autoCopied: '복사했습니다', autoOpen: 'GitHub Secrets 화면 열기', giftLoginGo: 'EVE 로그인', giftFail: '지갑을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      freePublic: '이 목록은 공개 저장소에 저장됩니다. 등록한 이름, 등급, 기간은 누구나 볼 수 있습니다.',
      fTier: '등급', fWho: '캐릭터·콥·얼라이언스 이름 또는 티커', find: '찾기', finding: '찾는 중입니다.', findNone: '"{0}"에 맞는 캐릭터, 콥, 얼라이언스가 없습니다.', findPick: '등록할 대상 선택',
      kCharacter: '캐릭터', kCorporation: '콥', kAlliance: '얼라이언스', eWho: '이름을 찾은 뒤 대상을 골라 주세요.', eTwice: '{0}은(는) 이미 같은 등급으로 목록에 있습니다. 그 줄에서 기간을 바꾸세요.',
      quick: '기간 선택', month: '{0}개월', ever: '기한 없음', extend: '1개월 연장', frOn: '이용 중', frEver: '기한 없음', frLeft: '{0}일 남음',
      sHead: '중복을 뺀 접속 세션 {0}개', sCounter: '접속자 수 표시: {0}', sWait: '중계 서버에 붙는 중입니다.', sNow: '지금 접속 중',
      sUp: '연결됨', sDown: '재연결 중',
      sNote: '3.4.0 이상에서 집계에 참여한 세션의 최근 250초간 보고입니다. 3분마다 무작위 번호, 언어, 버전, 웹/앱 구분을 받습니다. 서버를 옮긴 세션은 양쪽에 보여도 합계에는 한 번만 들어갑니다.',
      sApp: '웹 / 앱', sLang: '화면 언어', sVer: '버전', web: '웹', app: '앱'
    },
    en: {
      title: 'Admin', close: 'Close', tNotice: 'Notices', tBanner: 'Banners', tFree: 'Supporters', tTell: 'Reports', tStats: 'Usage', tSet: 'Settings',
      loading: 'Loading.', loadFail: 'Could not load: {0}', saving: 'Saving.',
      saved: 'Saved. New pages show it within 5 minutes, pages already open within 15 minutes.',
      saveFail: 'Could not save: {0}', conflict: 'The file changed elsewhere in the meantime. It was loaded again; save once more.',
      changed: 'This entry changed or was removed. Your draft is still here.',
      keyLoading: 'Loading the setup.', pw: 'Admin password',
      unlockGo: 'Open', opening: 'Opening.', pwBad: 'Wrong password.',
      noKey: 'Not set up on this device yet. Follow the steps below.',
      oldKey: 'The public repository still holds the old key file (admin.json). Delete the old token on GitHub, then set up below with a new token. Setting up deletes that file.',
      oldGone: 'Deleted the old key file from the public repository.', setupHead: 'First setup · replace the key', setupSteps: [
        'The link below opens the GitHub new token form with the name, owner ({0}), one year and Contents write filled in. It needs the GitHub login.',
        'Under Repository access choose Only select repositories and pick the {1} repository only.',
        'Press Generate token at the bottom and copy the github_pat_… text.',
        'Paste it below, choose a new password and press Set up. When it expires after a year, replace the key the same way.'],
      tokenLink: 'Open the GitHub token form', tokenField: 'GitHub token (starts with github_pat_)',
      pwNew: 'New password (12 characters or more, a long phrase)', pwAgain: 'New password again', setupGo: 'Set up',
      checking: 'Checking the key.', sealing: 'Sealing it with the password.',
      setupDone: 'Set up. On this device the password is enough. On other devices make a new token and set up the same way.',
      noRepo: 'This token cannot open {0}. Check the repository selection.', noPush: 'This token cannot write to {0}. Set Contents to Read and write.',
      ePwShort: 'The password needs 12 characters or more.', ePwSame: 'The two passwords differ.',
      keyNote: 'The token is sealed with the password and kept on this device only; it is uploaded nowhere. The open token is sent nowhere but api.github.com. A forgotten password is replaced by setting up again.',
      setSession: 'The open token lives only on this screen and is saved nowhere. Reloading or closing asks for the password again.',
      classic: 'Only tokens starting with github_pat_ work here. Classic tokens can write to every repository, so they are refused.',
      wide: 'This token also reaches the app repository ({0}). Make a new one with Only select repositories set to {1} alone.',
      wideCheck: "Couldn't check what this token can reach. Try again in a moment.",
      lock: 'Lock on this device', locked: 'Locked.', pwHead: 'Change the password', pwGo: 'Change',
      pwDone: 'Password changed on this device.',
      expired: 'The key expired or was removed. Replace it below.',
      autoNotice: 'Version notice the app shows now (made from patches.json)', autoNone: 'The version notice has not been read yet. It is made from the site\'s data/patches.json.',
      oldPatch: 'Old version notice the app does not show. Version notices are made from patches.json, so this row can be deleted.',
      newNotice: 'New notice', newBanner: 'New banner', edit: 'Edit', up: 'Up', top: 'To the top', del: 'Delete', hide: 'Hide', show: 'Show',
      save: 'Save', cancel: 'Cancel', none: 'None.', delAsk: 'Delete "{0}"?',
      fTitle: 'Title', fText: 'Text', fMore: 'Other languages (ru, ja, de, es, fr)', fUrl: 'Link (https:// or mailto:, optional)',
      fChannel: 'In-game channel (copied on click when there is no link, optional)', fLangs: 'Page languages (none = all)',
      fFrom: 'First day (EVE time)', fUntil: 'Last day (EVE time)', fRenew: 'Show again to people who closed it',
      fName: 'Name (shown on hover)', fImg: 'Picture (1200×200, PNG, JPG, WebP or GIF, up to 1 MB)', fImgKeep: 'Pick one only to replace the picture.',
      eText: 'Korean or English text is required.', eLong: '{0} is too long.', eUrl: 'Links start with https:// or mailto:.',
      eDate: 'The dates do not fit.', eName: 'Enter a name.', eImg: 'Pick a picture.', eImgType: 'Only PNG, JPG, WebP or GIF pictures.',
      eImgBig: 'The picture is over 1 MB.', wRatio: 'The picture is {0}×{1}. Anything but 1200×200 (6:1) is cropped or stretched.',
      secs: 'Shown for', secsUnit: 's', secsSave: 'Save times', secsNote: 'Set how long each banner stays, from {0} to {1} seconds; {2} seconds if you set nothing. Change several and save once: all of them are saved.', eSecs: 'The time is a whole number from {0} to {1} seconds.', byLang: 'Show by page language', byAll: 'All',
      stHidden: 'Hidden', stOver: 'Ended', stSoon: 'Not started', stOn: 'Showing', stAll: 'All languages', stEver: 'No dates',
      newFree: 'Add by hand', freeWhat: 'Ruby is for one character, Obsidian for a whole corporation. Ruby shows four doctrines and the FCs in the corp and alliance analysis, Obsidian six doctrines with their fits and the fleet regulars; neither has a daily limit, and both include Cat\'s Eye Preview. VIP is yours to give, without ISK: everything Obsidian has, for a character, a corporation or an alliance. A gift for a whole alliance is never registered by itself: arrange it with them, then add it by hand.',
      giftHead: 'ISK received', giftGo: 'Load ISK received', giftWhat: 'Reads the ISK others sent to {0} in the last 30 days. EVE refreshes this record once an hour, so a gift sent just now may show late. The corporation button adds the corporation of the sender: check that it is the one named in the reason.',
      giftPlan: '{0} · {1} · {2} ISK per month', giftNone: 'No ISK received in the last 30 days.', giftDone: 'Added', giftLow: 'Less than one month',
      giftBtn: '{2} · {0}, {1} mo.', giftAsk: 'Add {0} "{1}" as {3} until {2}?', giftNote: 'Reason: {0}', giftPart: 'Part of the wallet record did not come. Load it again in a moment.',
      giftLogin: 'Log in on this device as {0} and allow reading assets and wallet. After the login, enter the admin password again.', giftGuess: 'Guess · {2} · {0}, {1} mo.', giftUnsure: 'The reason does not settle which corporation is meant.', giftAlly: 'This looks like a whole alliance. Arrange it with them, then add it by hand.',
      autoHead: 'Automatic registration', autoWhat: 'GitHub checks the wallet of {0} once an hour and registers new gifts by itself. EVE refreshes the wallet record once an hour too, so a gift is usually registered within one to two hours. Gifts whose corporation is unclear, and ISK for characters and corporations whose alliance has Obsidian already, are not registered and stay in the list below.',
      autoOff: 'Not set up', autoOn: 'Running', autoLate: 'Late', autoBad: 'The login was refused. Connect again.', autoFail: 'The last run failed', autoLast: 'last check {0}', autoHeld: 'to decide: {0}', autoGo: 'Connect the wallet', autoRe: 'Connect the wallet again',
      autoKey: 'The wallet login of {0} is ready. It can only read the wallet and is gone when this page closes.', autoWrong: 'You logged in as {0}. Connect again as {1}.', autoDone: 'Done',
      autoSteps: ['Press “Copy the login key”.', 'Press “Open the secrets page”. If GitHub shows a list, press the green “New repository secret” button.', 'Enter {0} in the Name box at the top, paste the key into the Secret box below it and press “Add secret”. If it is there already, change it with the pencil beside {0}.', 'If a character of yours in another corporation may send ISK, add one more secret named {1} with the names of such characters, one per line. They are never put on the public list.'],
      autoCopy: 'Copy the login key', autoCopied: 'Copied', autoOpen: 'Open the secrets page', giftLoginGo: 'Log in with EVE', giftFail: 'The wallet could not be read. Try again in a moment.',
      freePublic: 'This list is saved in a public repository: anyone can see the names, tiers and dates.',
      fTier: 'Tier', fWho: 'Name or ticker of a character, corporation or alliance', find: 'Find', finding: 'Searching.', findNone: 'No character, corporation or alliance matches "{0}".', findPick: 'Pick who gets it',
      kCharacter: 'Character', kCorporation: 'Corporation', kAlliance: 'Alliance', eWho: 'Find a name and pick one first.', eTwice: '{0} is on the list in that tier already. Change the dates of that row.',
      quick: 'Set the period', month: '{0} mo.', ever: 'No end', extend: 'Add 1 month', frOn: 'Active', frEver: 'No end', frLeft: '{0} days left',
      sHead: '{0} distinct sessions', sCounter: 'Online counter: {0}', sWait: 'Connecting to the relay.', sNow: 'Online now',
      sUp: 'Connected', sDown: 'Reconnecting',
      sNote: 'Reports from participating sessions on 3.4.0 or later in the last 250 seconds. Random ID, language, version and web or app arrive every 3 minutes. Sessions switching relays count only once in the total.',
      sApp: 'Web / app', sLang: 'Page language', sVer: 'Version', web: 'Web', app: 'App'
    }
  };

  // ---------- pure helpers (tested) ----------
  function eveDay(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function okDay(s) { return s === '' || s == null || (/^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'))); }
  function okUrl(s) { return !s || /^(https:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+)$/.test(s); }
  function serialize(doc) { return JSON.stringify(doc, null, 1) + '\n'; }
  function utf8b64(text) {
    var b = new TextEncoder().encode(text), s = '';
    for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64utf8(b64) {
    var s = atob(String(b64).replace(/\s+/g, '')), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return new TextDecoder('utf-8').decode(b);
  }
  function bytesB64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function sniff(b) {   // picture type from its first bytes
    if (!b || b.length < 12) return null;
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
    return null;
  }
  function slug(name) {
    var s = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
    return s || 'banner';
  }
  function perLang(src) {   // {ko: '', en: ''} with empty languages dropped
    var o = {};
    LANGS.forEach(function (l) { var v = String((src && src[l]) || '').trim(); if (v) o[l] = v; });
    return o;
  }
  function common(f, out, L) {   // url, langs, from, until shared by notices and banners
    var url = String(f.url || '').trim(), from = String(f.from || ''), until = String(f.until || '');
    if (!okUrl(url)) return L.eUrl;
    if (!okDay(from) || !okDay(until) || (from && until && from > until)) return L.eDate;
    if (url) out.url = url;
    var langs = (f.langs || []).filter(function (l) { return LANGS.indexOf(l) >= 0; });
    if (langs.length && langs.length < LANGS.length) out.langs = langs;
    if (from) out.from = from;
    if (until) out.until = until;
    return '';
  }
  // form -> notice; {error} when something is missing
  function cleanNotice(f, L, now) {
    L = L || S.en;
    var title = perLang(f.title), text = perLang(f.text), n = {};
    if (!text.ko && !text.en) return { error: L.eText };
    var long = Object.keys(text).some(function (k) { return text[k].length > TEXT_MAX; }) ? L.fText
      : Object.keys(title).some(function (k) { return title[k].length > TITLE_MAX; }) ? L.fTitle : '';
    if (long) return { error: L.eLong.replace('{0}', long) };
    n.id = f.id && !f.renew ? String(f.id) : 'n-' + Math.floor((now || Date.now()) / 1000).toString(36);
    if (Object.keys(title).length) n.title = title;
    n.text = text;
    var e = common(f, n, L);
    return e ? { error: e } : { notice: n };
  }
  function cleanBanner(f, L) {
    L = L || S.en;
    var name = String(f.name || '').trim(), b = {};
    if (!name) return { error: L.eName };
    if (name.length > TITLE_MAX) return { error: L.eLong.replace('{0}', L.fName) };
    if (!f.img || f.img.indexOf(IMG_DIR) !== 0 || !/^[a-z0-9._-]+$/.test(f.img.slice(IMG_DIR.length))) return { error: L.eImg };
    b.name = name; b.img = f.img;
    var e = common(f, b, L);
    if (e) return { error: e };
    var ch = String(f.channel || '').trim().slice(0, 60);
    if (ch && !b.url) b.channel = ch;
    return { banner: b };
  }
  // ---- how long each banner stays (app/promo.js: stay). typed: {secsKey: what stands in the box}; the usual time is not written ----
  function secsKey(b) { return b.img + '|' + (b.langs || []).join(','); }
  // the banners a page in this language shows ('' = the whole list), as places in the list
  function inLang(b, l) { return !l || !(b.langs && b.langs.length) || b.langs.indexOf(l) >= 0; }
  function ofLang(items, l) { return items.map(function (b, i) { return inLang(b, l) ? i : -1; }).filter(function (i) { return i >= 0; }); }
  function lift(items, i, to) { var out = items.slice(); if (to >= 0 && to < i) out.splice(to, 0, out.splice(i, 1)[0]); return out; }   // the others keep their order
  function secsOf(b) { return Number.isInteger(b.secs) && b.secs >= SECS_MIN && b.secs <= SECS_MAX ? b.secs : SECS; }
  function withSecs(items, typed, L) {
    L = L || S.en;
    var bad = null, out = items.map(function (b) {
      var k = secsKey(b), v = typed[k], n, o;
      if (v == null) return b;
      v = String(v).trim(); n = v === '' ? SECS : /^\d{1,3}$/.test(v) ? +v : 0;
      if (n < SECS_MIN || n > SECS_MAX) { bad = bad || k; return b; }
      o = Object.assign({}, b); delete o.secs;
      if (n !== SECS) o.secs = n;
      return o;
    });
    return bad ? { error: L.eSecs.replace('{0}', SECS_MIN).replace('{1}', SECS_MAX), key: bad } : { items: out };
  }
  // hidden = last day yesterday, so released apps that know only from/until stop showing it too
  function hideBanner(b, now) {
    var o = Object.assign({}, b);
    if (o.hidden) return o;
    o.hidden = true;
    if (o.until) o.keptUntil = o.until;
    o.until = eveDay((now || Date.now()) - 864e5);
    if (o.from && o.from > o.until) { o.keptFrom = o.from; delete o.from; }
    return o;
  }
  function showBanner(b) {
    var o = Object.assign({}, b);
    if (!o.hidden) return o;
    delete o.hidden; delete o.until;
    if (o.keptUntil) { o.until = o.keptUntil; delete o.keptUntil; }
    if (o.keptFrom) { o.from = o.keptFrom; delete o.keptFrom; }
    return o;
  }
  function state(x, now) {
    var day = eveDay(now || Date.now());
    if (x.hidden) return 'stHidden';
    if (x.until && x.until < day) return 'stOver';
    if (x.from && x.from > day) return 'stSoon';
    return 'stOn';
  }
  // ---- unlimited use of the analyses: {kind, id, name, from, until}, both days included, EVE time ----
  var TIERS = ['Ruby', 'Obsidian'], PICK = TIERS.concat('VIP');   // the tiers ISK pays for, as saved in the list; VIP is given by hand alone
  function tierOf(x) { return x && PICK.indexOf(x.tier) >= 0 ? x.tier : 'Ruby'; }
  var KINDS = { character: 'kCharacter', corporation: 'kCorporation', alliance: 'kAlliance' };
  function addDays(day, n) { return eveDay(Date.parse(day + 'T00:00:00Z') + n * 864e5); }
  // the last day of n months that begin on this day: 23 December and one month -> 22 January; 31 January -> 28 February
  function monthsEnd(day, n) {
    var y = +day.slice(0, 4), m = +day.slice(5, 7) - 1 + n, d = +day.slice(8, 10), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return d > last ? eveDay(Date.UTC(y, m, last)) : addDays(eveDay(Date.UTC(y, m, d)), -1);
  }
  // one month more: after the last day, or from today when it is over
  function extended(x, now) {
    var day = eveDay(now || Date.now()), o = Object.assign({}, x);
    if (o.until) { if (o.until < day) o.from = day; o.until = monthsEnd(o.until < day ? day : addDays(o.until, 1), 1); }
    return o;
  }
  // ---- ISK received: how many months of a plan it pays, and the list with the giver, their corporation or alliance added ----
  // what the amount pays for somebody: whole months of the tier that is for pilots or for corporations
  function giftFor(v, plan, kind) {
    var y = TIERS.filter(function (x) { return plan.tiers[x].kind === kind; })[0], n = y ? Math.floor(v / plan.tiers[y].isk) : 0;
    return n ? { tier: y, months: n } : null;
  }
  // a membership is deleted: what paid for it stays in the file as numbers alone, or the next run would register the same
  // ISK again. The numbers grow with time, so the newest are kept
  function keepPay(next, x) {
    if (!Array.isArray(x.pay) || !x.pay.length) return;
    var refs = (Array.isArray(next.paid) ? next.paid : []).concat(x.pay).filter(function (n) { return Number.isInteger(n) && n > 0; });
    next.paid = Array.from(new Set(refs)).sort(function (a, b) { return b - a; }).slice(0, 5000);
  }
  function giftDone(list, ref, paid) { return (Array.isArray(paid) && paid.indexOf(ref) >= 0) || (list || []).some(function (x) { return Array.isArray(x.pay) && x.pay.indexOf(ref) >= 0; }); }
  // on the list already: the months go on after its last day. pay: the journal entries that paid for it, so that no device
  // offers them again (a number only the receiver can look up; no amount and no note, the list is public)
  // somebody may have a row for each tier; the higher one counts while both run
  function gifted(list, who, months, ref, now, tier) {
    tier = tierOf({ tier: tier });
    var day = eveDay(now || Date.now()), l = (list || []).slice(), i = l.findIndex(function (x) { return x.kind === who.kind && x.id === who.id && tierOf(x) === tier; }), o;
    if (i < 0) { i = l.length; o = { kind: who.kind, id: who.id, name: String(who.name).slice(0, TITLE_MAX), tier: tier, from: day, until: monthsEnd(day, months) }; }
    else {
      o = Object.assign({}, l[i]);
      if (o.until) { if (o.until < day) o.from = day; o.until = monthsEnd(o.until < day ? day : addDays(o.until, 1), months); }
    }
    o.pay = (Array.isArray(o.pay) ? o.pay : []).concat([ref]); l[i] = o;
    return { list: l, entry: o };
  }
  // ---- whom a gift is for (owner, 2026-12-23): below the price of Obsidian, or without a reason, it is Ruby for the sender.
  // With a reason the corporation is guessed from free text: "Cat4u 입니다", "for Catalyst for you", "캣포유 콥". The sender's own
  // corporation is compared loosely, any other one only by its whole name or ticker. Used here and by tools/gift-bot.js ----
  var PLAYER_CORP = 2000000;   // ids below are the game's own corporations
  var SAID = { 4: 'for', 2: 'to', u: 'you', r: 'are', '&': 'and' };
  var RUBY = /ruby|루비|рубин|ルビー/i;
  var OWN_CORP = /corp|콥|코퍼|obsidian|옵시디언|오브시디언|흑요석|корп|обсидиан|コープ|オブシディアン/i;
  var ALLY = /얼라|allianc|allianz|alianza|альянс|アライアンス/i;   // a whole alliance is arranged with the owner, never registered by a guess
  var HANGUL = /[가-힣]/;
  var FILLER = ('a an the this is its it i am im we are my our for from to by of hi hello hey dear please pls thanks thank thx ty you guys corp corps corporation corporations inc ltd llc obsidian tier plan sub ' +
    'subscription month months mo days isk bil billion b donation donate support supporter payment pay catseye name ticker gift love good great nice app tool o7 und für danke gracias merci').split(' ');
  var FILLER_KO = /^(안녕|안녕하세요|안녕하십니까|감사|감사합니다|감사해요|고맙습니다|고마워요|후원|후원금|후원합니다|콥|콥이름|콥명|코퍼레이션|코프|저희|우리|저는|이름|이름은|티커|옵시디언|개월|달|한달|한|두|세|부탁|부탁드립니다|드립니다|드려요|보냅니다|보내요|신청|신청합니다|등록|잘|쓰겠습니다|쓸게요|쓰고|있습니다|입니다|이에요|예요|이요|요|수고|수고하세요|화이팅|캣츠아이)$/;
  var ENDING = /(이라고|입니다|합니다|이에요|이예요|예요|에요|이요|코퍼레이션|코프|콥|소속|앞으로|에서|으로|로|을|를|은|는|이|가|의|요|용|님)$/;
  // words of a text: Latin letters, Hangul and digits each on their own, accents dropped
  function words(s) {
    return (String(s || '').normalize('NFKC').toLowerCase().replace(/[\u00c0-\u024f]/g, function (c) { return c.normalize('NFD').charAt(0); }).replace(/['’`´]/g, '')
      .match(new RegExp('[가-힣]+|\\d+|&|(?:(?![가-힣])\\p{L})+', 'gu')) || []);
  }
  function canon(l, gap) { return l.map(function (w) { return Object.prototype.hasOwnProperty.call(SAID, w) ? SAID[w] : w; }).join(gap || ''); }
  function far(a, b) {   // edit distance
    var p = [], i, j, q;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
    return p[b.length];
  }
  function alike(a, b) { var n = Math.max(a.length, b.length); return n ? 1 - far(a, b) / n : 0; }
  // the consonants of a word, Hangul or Latin, in one alphabet: 카탈리스트 포 유 and "catalyst for you" are both KTLSTP
  var LEAD = 'KKNTTLMPPSS-JJJKTP-', TAIL = '-KKKNNNTLKMLLLPLMPPTTNTTKTP-';
  function bones(s) {
    var o = '', i, c, n, t;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i) - 0xac00;
      if (c >= 0 && c < 11172) { o += LEAD[Math.floor(c / 588)] + TAIL[c % 28]; continue; }
      c = s[i]; n = s[i + 1] || '';
      if (c === 'c') { t = n === 'h' ? 'J' : /[eiy]/.test(n) ? 'S' : 'K'; } else if (c === 'x') t = 'KS';
      else if (c === 'p') t = 'P'; else if (c === 'r') t = /[aeiouy]/.test(n) ? 'L' : ''; else t = { k: 'K', q: 'K', g: 'K', d: 'T', t: 'T', b: 'P', f: 'P', v: 'P', s: 'S', z: 'J', j: 'J', l: 'L', m: 'M', n: 'N' }[c] || '';
      o += t;
    }
    return o.replace(/-/g, '').replace(/(.)\1+/g, '$1');
  }
  function filler(w) {
    if (FILLER.indexOf(w) >= 0 || /^\d+$/.test(w)) return true;
    for (var k = HANGUL.test(w) ? w : ''; k; k = k.replace(ENDING, '') === k ? '' : k.replace(ENDING, '')) if (FILLER_KO.test(k) || !k.replace(ENDING, '')) return true;
    return false;
  }
  function cleanNote(s) { return String(s || '').replace(/^\s*DESC:\s*/i, '').replace(/cat['’]?s\s*eye|캣츠\s*아이/gi, ' ').trim(); }
  // how well a text names this corporation: 2 its whole name or ticker, 1 close to it, 0 not at all
  function named(note, corp) {
    if (!corp || !corp.name) return 0;
    var all = words(corp.name), w = core(all), l = words(note), best = 0, corpWord = /콥|코퍼|corp/i.test(note), i, j, c, k, raw, sure = '\n' + String(note).toLowerCase() + '\n';
    var name = canon(all), short = canon(w), tick = canon(words(corp.ticker)), init = w.map(function (x) { return x[0]; }).join(''), first, whole = canon(l), bn = [all, w, words(corp.ticker)].map(function (x) { return bones(canon(x, ' ')); });
    if (corp.ticker && sure.replace(/[[({<]\s*/g, '[').replace(/\s*[\])}>]/g, ']').indexOf('[' + String(corp.ticker).toLowerCase() + ']') >= 0) return 2;
    for (i = 0; i < l.length; i++) for (j = i + 1; j <= Math.min(l.length, i + 9); j++) {
      raw = l.slice(i, j); c = canon(raw);
      if (c === name || (c === short && (w.length > 1 || c.length > 3)) || (tick && c === tick && (c.length > 2 || c === whole))) return 2;
      if (raw.every(filler)) continue;
      if (c.length > 4 && (alike(c, name) >= 0.75 || alike(c, short) >= 0.75)) best = 1;
      else if (c.length > (corpWord ? 2 : 3) && name.length > 5 && (name.indexOf(c) === 0 || short.indexOf(c) === 0)) best = 1;
      else if (raw.length === 1 && ((c.length > 4 && w.indexOf(c) >= 0) || (c.length > 2 && c === init))) best = 1;
      else if (HANGUL.test(c)) {
        for (k = canon(raw, ' '); k; k = k.replace(ENDING, '') === k ? '' : k.replace(ENDING, '')) {
          first = bones(k);
          if (bn.some(function (b) { return b.length > 2 && (first === b || (b.length > 4 && alike(first, b) >= 0.8)); })) { best = 1; break; }
        }
      }
    }
    return best;
  }
  // the pieces of a reason that may be the name of another corporation: [{text, sure}], with and without the words around
  // it ("for", "thanks", 입니다). sure: written like a ticker
  function pieces(note) {
    var out = [], seen = {}, add = function (s, sure) {
      s = s.replace(/^["'“”‘’\s]+|["'“”‘’\s.!?~]+$/g, '');
      var k = s.toLowerCase(); if (s.length < 2 || s.length > 50 || seen[k]) return;
      seen[k] = 1; out.push({ text: s, sure: !!sure || (!/\s/.test(s) && !HANGUL.test(s) && (/\d/.test(s) || s === s.toUpperCase())) });
    };
    var tick = /콥|corp|ticker|티커/i.test(note), cut = function (s) {
      var l = s.replace(new RegExp('([^가-힣\\s])([가-힣])', 'g'), '$1 $2').trim().split(/\s+/).filter(Boolean), all = function (w) { return words(w).every(filler); }, a = 0, b = l.length, i, j;
      while (a < b && all(l[a])) a++;
      while (b > a && all(l[b - 1])) b--;
      if (a === b) return;
      for (i = a; i >= 0; i--) for (j = b; j <= l.length; j++) if (i === a || j === b) { var x = l.slice(i, j), y = canon(words(x.join(' ')), ' '); add(x.join(' '), tick && x.length === 1); if (y !== words(x.join(' ')).join(' ')) add(y); }
    };
    note.replace(/[[({<]([^\])}>]{1,50})[\])}>]/g, function (m, s) { add(s, true); return m; });
    note.split(/[\n,;:/|()[\]{}<>"“”]+|\s-\s|[.!?](?:\s|$)/).forEach(cut);
    return out.slice(0, 12);
  }
  function core(l) { var w = l.filter(function (x) { return !/^(the|corp|corporation|inc|incorporated|ltd|limited|llc|co)$/.test(x); }); return w.length ? w : l; }
  // look: {names(texts) -> [{id, name, kind}] (ESI: whole names and tickers; kind 'alliance' for those), search(text) -> [{id, name, ticker}] (zKillboard),
  // corp(id) -> {kind, id, name, ticker, members}}. Gives the best fitting open corporations: 4 the name letter by letter, 3 written another way, 2 without
  // "Inc." or a ticker, 1 a spelling mistake away. One word alone counts only when it is written like a ticker or the
  // reason speaks of a corporation; the rest is for the owner to decide. The list has .ally when the text is the name or
  // ticker of an alliance and speaks of no corporation
  function other(note, look) {
    var p = pieces(note), hit = {}, ally = false, corpWord = /콥|코퍼|corp/i.test(note), seen = function (id, n) { hit[id] = Math.max(hit[id] || 0, n); };
    p.forEach(function (x) { x.w = words(x.text); x.c = canon(x.w); x.ok = x.w.length > 1 || x.sure || corpWord; });
    p = p.filter(function (x) { return x.c.length > 1; });
    if (!p.length) return Promise.resolve([]);
    return look.names(p.map(function (x) { return x.text; })).then(function (l) {
      l.forEach(function (y) {
        var n = canon(words(y.name)), same = p.filter(function (x) { return x.c === n; });
        if (!(same.length ? same.some(function (x) { return x.ok; }) : p.some(function (x) { return x.sure; }))) return;
        if (y.kind === 'alliance') ally = ally || !corpWord; else seen(y.id, !same.length ? 2 : same.some(function (x) { return x.text.toLowerCase() === y.name.toLowerCase(); }) ? 4 : 3);
      });
      // zKillboard is asked one after the other: the pieces like a ticker, then the shortest and the longest wording
      var some = p.slice().sort(function (a, b) { return b.sure - a.sure || a.text.length - b.text.length; });
      some = some.length > 4 ? some.slice(0, 2).concat(some.slice(-2)) : some;
      return some.reduce(function (q, x) {
        return q.then(function () { return look.search(x.text); }).then(function (r) {
          (r || []).forEach(function (y) {
            var w = words(y.name), n = canon(w), k = canon(core(w));
            p.forEach(function (z) {
              if (z.ok && n === z.c) seen(y.id, 3);
              else if (z.ok && k === z.c && k.length > 3) seen(y.id, 2);
              else if (z.sure && y.ticker && canon(words(y.ticker)) === z.c) seen(y.id, 2);
              else if (z.c.length > 8 && Math.max(alike(n, z.c), alike(k, z.c)) >= 0.85) seen(y.id, 1);
            });
          });
        });
      }, Promise.resolve());
    }).then(function () {
      var ids = Object.keys(hit), best = function (n) {
        var l = ids.filter(function (k) { return hit[k] === n; });
        return !n ? [] : !l.length ? best(n - 1) : Promise.all(l.slice(0, 5).map(function (k) { return look.corp(+k); })).then(function (x) { x = x.filter(function (y) { return y && y.members !== 0; }); return x.length ? x : best(n - 1); });
      };
      return best(4);
    }).then(function (l) { l.ally = ally; return l; });
  }
  // -> {who, tier, months, how} or {hold: 'low' (less than a month) | 'corp' (ISK of a corporation, less than Obsidian) | 'ally' (a whole alliance: the owner arranges that) | 'unsure'}
  function judge(g, plan, look) {
    var note = cleanNote(g.note), w = g.who || {}, corp = w.corporation && w.corporation.id >= PLAYER_CORP ? w.corporation : null;
    var ruby = giftFor(g.v, plan, 'character'), obs = giftFor(g.v, plan, 'corporation'), as = function (who, y, how) { return { who: { kind: who.kind || 'corporation', id: who.id, name: who.name }, tier: y.tier, months: y.months, how: how }; };
    if (!ruby && !obs) return Promise.resolve({ hold: 'low' });
    if (w.character && (!obs || !note || RUBY.test(note))) return Promise.resolve(as(w.character, ruby, 'sender'));
    if (!obs) return Promise.resolve({ hold: 'corp' });
    var own = named(note, corp), corpWord = /콥|코퍼|corp/i.test(note), ally = ALLY.test(note) && !(own === 2 && (corpWord || ALLY.test(corp.name)));
    if (corp && (own === 2 || !note) && !ally) return Promise.resolve(as(corp, obs, 'own'));
    if (ally || (!corpWord && named(note, w.alliance) === 2)) return Promise.resolve({ hold: 'ally' });
    return other(note, look).then(function (l) {
      var full = l.filter(function (x) { return words(x.name).length > 1 && canon(words(note)).indexOf(canon(words(x.name))) >= 0; });   // the whole name of another one
      if (own && (full.length !== 1 || full[0].id === corp.id)) return as(corp, obs, 'own');
      if (full.length === 1) return as(full[0], obs, 'named');
      if (l.ally) return { hold: 'ally' };
      if (l.length === 1) return as(l[0], obs, 'named');
      if (!l.length && corp && OWN_CORP.test(note) && !pieces(note).length) return as(corp, obs, 'own');
      return { hold: 'unsure' };
    });
  }
  // the searches of judge(): get(url) and post(url, body) give parsed JSON
  function finder(get, post) {
    var ESI = 'https://esi.evetech.net', DS = '?compatibility_date=2026-11-19';
    return {
      names: function (l) { return post(ESI + '/universe/ids' + DS, l).then(function (r) { return ((r && r.corporations) || []).concat(((r && r.alliances) || []).map(function (x) { return { id: x.id, name: x.name, kind: 'alliance' }; })); }); },
      search: function (q) {
        return get('https://zkillboard.com/autocomplete/' + encodeURIComponent(q) + '/').then(function (l) {
          return (Array.isArray(l) ? l : []).filter(function (x) { return x && x.type === 'corporation' && +x.id >= PLAYER_CORP; }).map(function (x) { var m = /^(.*) \[([^\]]{1,5})\]$/.exec(x.name); return { id: +x.id, name: m ? m[1] : String(x.name), ticker: m ? m[2] : '' }; });
        });
      },
      corp: function (id) { return get(ESI + '/corporations/' + id + DS).then(function (x) { return x && x.name ? { kind: 'corporation', id: id, name: x.name, ticker: x.ticker || '', members: x.member_count, ally: x.alliance_id || 0 } : null; }); }
    };
  }
  function cleanFree(f, list, i, L) {
    L = L || S.en;
    var x = f.who, out = {}, from = String(f.from || ''), until = String(f.until || '');
    if (!x || !KINDS[x.kind] || !(+x.id > 0) || !x.name) return { error: L.eWho };
    if ((list || []).some(function (y, k) { return k !== i && y.kind === x.kind && y.id === +x.id && tierOf(y) === tierOf(f); })) return { error: L.eTwice.replace('{0}', x.name) };
    if (!okDay(from) || !okDay(until) || (from && until && from > until)) return { error: L.eDate };
    out.kind = x.kind; out.id = +x.id; out.name = String(x.name).slice(0, TITLE_MAX); out.tier = tierOf(f);
    if (from) out.from = from;
    if (until) out.until = until;
    return { free: out };
  }
  function tally(rows) {
    var t = { total: rows.length, app: {}, lang: {}, ver: {} };
    rows.forEach(function (r) {
      t.lang[r[0]] = (t.lang[r[0]] || 0) + 1;
      t.ver[r[1]] = (t.ver[r[1]] || 0) + 1;
      t.app[r[2]] = (t.app[r[2]] || 0) + 1;
    });
    return t;
  }

  function b64bytes(b64) {
    var s = atob(String(b64)), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  function subtle() { return root.crypto && root.crypto.subtle; }
  function kdf(pw, salt, iter) {
    return subtle().importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  // token -> {v, kdf, iter, salt, iv, ct}; only this box is published
  function seal(secret, pw, iter) {
    iter = iter || ITER;
    var salt = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12));
    return kdf(pw, salt, iter).then(function (k) {
      return subtle().encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(secret));
    }).then(function (ct) {
      return { v: 1, kdf: 'PBKDF2-SHA256', iter: iter, salt: bytesB64(salt), iv: bytesB64(iv), ct: bytesB64(new Uint8Array(ct)) };
    });
  }
  function unseal(box, pw) {
    if (!box || box.v !== 1 || box.kdf !== 'PBKDF2-SHA256' || !(box.iter >= 1 && box.iter <= 5e6)) return Promise.reject(new Error('admin.json'));
    return kdf(pw, b64bytes(box.salt), box.iter).then(function (k) {
      return subtle().decrypt({ name: 'AES-GCM', iv: b64bytes(box.iv) }, k, b64bytes(box.ct));
    }).then(function (pt) { return new TextDecoder().decode(pt); });
  }
  function tokenUrl(owner) {
    return 'https://github.com/settings/personal-access-tokens/new?name=' + encodeURIComponent("Cat's Eye admin") +
      '&description=' + encodeURIComponent("Notices and banners from the Cat's Eye admin window") +
      '&target_name=' + encodeURIComponent(owner) + '&expires_in=366&contents=write';
  }

  // ---------- state ----------
  var api = null, box = null, tab = 'notice', token = null, keybox = null, oldKey = false, doc = null, sha = '';
  var busy = false, msg = '', msgBad = false, form = null, stats = null, stopStats = null, pick = null, typed = {}, bannerLang = '';

  function L() { return S[api && api.lang() === 'ko' ? 'ko' : 'en']; }
  function f(s) { var a = arguments; return String(s).replace(/\{(\d)\}/g, function (m, i) { return a[+i + 1] != null ? a[+i + 1] : m; }); }
  function esc(s) { return api.esc(s); }
  function ready() { return !!token; }
  function owner() { return api.repo.split('/')[0]; }
  function rawBase() { return 'https://raw.githubusercontent.com/' + api.repo + '/main/'; }
  function dropSession() { try { sessionStorage.removeItem(SESSION); } catch (e) { /* storage off */ } }
  // the open token is kept in memory only; anything older versions left in storage goes
  function keep(t) { token = t; wipe(); }
  function wipe() { if (api.load('admin', null) !== null) api.save('admin', null); dropSession(); }
  // the app's own repository next to the notice one: a token that may write there could change the site's code
  function appRepo() { return owner() + '/CatsEye'; }
  // resolves when the token cannot reach the app repository; listing collaborators needs a token granted that
  // repository, so 200 means it was (a token limited to the notice repository gets 403 or 404)
  function narrow(tok) {
    var T = L();
    if (!/^github_pat_/.test(tok)) { var c = new Error(T.classic); c.mine = true; return Promise.reject(c); }
    return gh('/repos/' + appRepo() + '/collaborators?per_page=1', { token: tok }).then(function () {
      var x = new Error(f(T.wide, appRepo(), api.repo.split('/')[1])); x.mine = true; throw x;
    }, function (e) {
      if (e.status === 403 || e.status === 404) return true;
      var x = new Error(T.wideCheck); x.mine = true; throw x;
    });
  }
  function lock(text) {
    token = null; doc = null; sha = ''; form = null;
    wipe(); endStats();
    msg = text || L().locked; msgBad = !!text;
    if (!keybox) fetchKeybox().then(function (k) { keybox = k; paint(); }, function () { keybox = false; paint(); });
  }

  function gh(path, opt) {
    opt = opt || {};
    var t = opt.anon ? null : opt.token || token, h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (t) h.Authorization = 'Bearer ' + t;
    if (opt.body) h['Content-Type'] = 'application/json';
    return window.WCNet.fetch(API + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store', referrerPolicy: 'no-referrer' }, 60000)
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var e = new Error((j && j.message) || 'HTTP ' + r.status); e.status = r.status; throw e; }
          return j;
        });
      });
  }
  function expired(e) {   // the token was revoked or ran out: back to the password screen
    if (e && e.status === 401 && token) { lock(L().expired); busy = false; paint(); return true; }
    return false;
  }
  function repo() { return '/repos/' + api.repo; }
  function readFile(ref) {
    return gh(repo() + '/contents/' + FILE + '?ref=' + encodeURIComponent(ref)).then(function (j) {
      return { sha: j.sha, doc: JSON.parse(b64utf8(j.content)) };
    });
  }
  // the sealed token on this device; the old public admin.json is only looked for so it can be flagged and deleted
  function okBox(b) { return !!(b && typeof b === 'object' && b.v === 1 && b.kdf === 'PBKDF2-SHA256' && b.salt && b.iv && b.ct); }
  function fetchKeybox() {
    var b = api.load('adminBox', null);
    return Promise.resolve(okBox(b) ? b : false);
  }
  function probeOldKey() {
    gh(repo() + '/contents/' + KEYFILE, { anon: true }).then(function (j) {
      if (!oldKey) { oldKey = j.sha || true; if (box && !box.hidden) paint(); }
    }, function () { /* 404: gone, or GitHub busy: nothing to flag */ });
  }
  // deletes the old public admin.json with the new token (its history still holds the old sealed token: revoke it)
  function dropOldKey(tok) {
    return gh(repo() + '/contents/' + KEYFILE, { token: tok }).then(function (j) {
      var who = Object.assign({ date: new Date().toISOString() }, AUTHOR);
      return gh(repo() + '/contents/' + KEYFILE, { token: tok, method: 'DELETE', body: { message: 'Remove the public admin key', sha: j.sha, author: who, committer: who } });
    }).then(function () { oldKey = false; return true; }, function (e) { if (e.status === 404) { oldKey = false; return false; } throw e; });
  }
  // the open form follows its row after a reload, wherever it stands now; a row that is gone or was changed takes no draft
  function rebind() {
    if (!form || !form.old) return;
    var old = JSON.stringify(form.old), matches = [];
    (doc[form.list] || []).forEach(function (x, i) {
      if (JSON.stringify(x) === old) matches.push(i);
    });
    form.stale = matches.length !== 1;
    if (!form.stale) form.i = matches[0];
  }
  function load() {
    busy = true; msg = L().loading; msgBad = false; paint();
    return gh(repo() + '/git/ref/heads/main').then(function (r) {
      return readFile(r.object.sha);
    }).then(function (x) {
      doc = x.doc; sha = x.sha;
      if (!Array.isArray(doc.items)) doc.items = [];
      if (!Array.isArray(doc.notices)) doc.notices = [];
      rebind();
      busy = false; msg = ''; paint();
    }, function (e) { if (expired(e)) return; busy = false; msg = f(L().loadFail, e.message); msgBad = true; paint(); });
  }
  // one commit on main by the site identity; check(base) may refuse before anything is written
  function push(entries, message, check, tok) {
    var base, o = function (x) { x = x || {}; if (tok) x.token = tok; return x; };
    return gh(repo() + '/git/ref/heads/main', o()).then(function (r) {
      base = r.object.sha;
      return check ? check(base) : null;
    }).then(function () {
      return gh(repo() + '/git/commits/' + base, o());
    }).then(function (c) {
      return Promise.all(entries.map(function (x) {
        if (x.text != null) return { path: x.path, mode: '100644', type: 'blob', content: x.text };
        return gh(repo() + '/git/blobs', o({ method: 'POST', body: { content: x.b64, encoding: 'base64' } })).then(function (bl) {
          return { path: x.path, mode: '100644', type: 'blob', sha: bl.sha };
        });
      })).then(function (tree) {
        return gh(repo() + '/git/trees', o({ method: 'POST', body: { base_tree: c.tree.sha, tree: tree } }));
      });
    }).then(function (t) {
      var who = Object.assign({ date: new Date().toISOString() }, AUTHOR);
      return gh(repo() + '/git/commits', o({ method: 'POST', body: { message: message, tree: t.sha, parents: [base], author: who, committer: who } }));
    }).then(function (c) {
      return gh(repo() + '/git/refs/heads/main', o({ method: 'PATCH', body: { sha: c.sha, force: false } }));
    });
  }
  // banners.json and an optional picture; refused when the file moved since it was read
  function commit(next, message, extra) {
    busy = true; msg = L().saving; msgBad = false; paint();
    var entries = [{ path: FILE, text: serialize(next) }], tiers = JSON.stringify(next.unlimited || []) !== JSON.stringify((doc && doc.unlimited) || []);
    if (extra) entries.push({ path: extra.path, b64: extra.b64 });
    return push(entries, message, function (base) {
      return readFile(base).then(function (x) { if (x.sha !== sha) { var e = new Error('conflict'); e.conflict = true; throw e; } });
    }).then(function () {
      form = null; pick = null; typed = {};
      if (tiers && root.WCSSO && root.WCSSO.recheck) root.WCSSO.recheck();   // the owner's own page shows it at once
      return load().then(function () { msg = L().saved; msgBad = false; paint(); });
    }, function (e) {
      if (expired(e)) return;
      busy = false;
      if (e.conflict || e.status === 422) return load().then(function () {
        if (msgBad) return;   // could not be loaded again: that is said
        msg = form && form.stale ? L().changed : L().conflict; msgBad = true; paint();
      });
      msg = f(L().saveFail, e.message); msgBad = true; paint();
    });
  }

  // ---------- painting ----------
  function capture() {   // typed values survive a repaint (busy state, errors, picture preview)
    var el = box.querySelector('[data-adm-form="notice"], [data-adm-form="banner"], [data-adm-form="free"]');
    if (el && form) form.draft = readForm(el);
  }
  function paintMsg() {
    var m = box.querySelector('.adm-msg');
    m.textContent = msg; m.classList.toggle('bad', msgBad); m.hidden = !msg;
  }
  function paint() {
    if (!box || box.hidden) return;
    if (form && form.fresh) form.fresh = false; else capture();   // fresh: the draft was just changed here, not on the screen
    var T = L(), h = '';
    var tabs = [['notice', T.tNotice], ['banner', T.tBanner], ['free', T.tFree], ['tell', T.tTell], ['stats', T.tStats], ['set', T.tSet]];
    box.querySelector('.adm-tabs').innerHTML = ready() ? tabs.map(function (x) {
      return '<button type="button" role="tab" data-adm-tab="' + x[0] + '" aria-selected="' + (tab === x[0]) + '"' + (tab === x[0] ? ' class="on"' : '') + '>' + esc(x[1]) + '</button>';
    }).join('') : '';
    if (!ready()) h = lockedHtml();
    else if (tab === 'set') h = setHtml();
    else if (tab === 'stats') h = statsHtml();
    else if (tab === 'tell') h = '<div id="admTell"></div>';
    else if (!doc) h = '';
    else if (form) h = form.kind === 'notice' ? noticeForm() : form.kind === 'free' ? freeForm() : bannerForm();
    else h = tab === 'notice' ? noticeList() : tab === 'free' ? freeList() : bannerList();
    var body = box.querySelector('.adm-body');
    body.innerHTML = (oldKey ? '<p class="note bad adm-oldkey">' + esc(L().oldKey) + '</p>' : '') + h;
    body.querySelectorAll('button, input, textarea, select').forEach(function (el) { if (busy && !el.closest('.adm-keep')) el.disabled = true; });
    paintMsg();
    if (tab === 'tell' && ready()) tellTab(body.querySelector('#admTell'), 'WCAdminReports', 'app/admin-reports.js');
    if (tab === 'stats' && ready()) tellTab(body.querySelector('#admDays'), 'WCAdminDays', 'app/admin-days.js');
  }
  // what players reported (app/admin-reports.js) and the users of each day (app/admin-days.js), loaded with the first look
  function tellTab(el, name, src) {
    if (root[name]) root[name].mount(el, api);
    else if (api.loadScript) api.loadScript(src).then(function () { if (el.isConnected) root[name].mount(el, api); }, function (e) { msg = f(L().loadFail, e.message); msgBad = true; paintMsg(); });
  }
  function start() {   // back from a login made for one of the tabs
    var back = ''; try { back = sessionStorage.getItem('wcmap:admBack'); sessionStorage.removeItem('wcmap:admBack'); } catch (e) { /* storage off */ }
    return api.reports && api.reports.who() ? (back === 'stats' ? 'stats' : 'tell') : api.key && api.key() ? 'free' : 'notice';
  }
  function setupForm(T) {
    var steps = T.setupSteps.map(function (x) { return '<li>' + esc(f(x, owner(), api.repo.split('/')[1])) + '</li>'; }).join('');
    return '<ol class="adm-help">' + steps + '</ol><p><a href="' + esc(tokenUrl(owner())) + '" target="_blank" rel="noopener noreferrer">' + esc(T.tokenLink) + '</a></p>' +
      '<form class="adm-form" data-adm-form="setup">' +
      '<label>' + esc(T.tokenField) + '<input type="password" name="token" autocomplete="off" spellcheck="false" placeholder="github_pat_…" required></label>' +
      '<label>' + esc(T.pwNew) + '<input type="password" name="pw" autocomplete="new-password" minlength="' + PW_MIN + '" required></label>' +
      '<label>' + esc(T.pwAgain) + '<input type="password" name="pw2" autocomplete="new-password" minlength="' + PW_MIN + '" required></label>' +
      '<div class="adm-acts"><button type="submit" class="adm-go">' + esc(T.setupGo) + '</button></div></form>' +
      '<p class="note">' + esc(T.keyNote) + '</p>';
  }
  function lockedHtml() {
    var T = L();
    if (keybox === null) return '<p>' + esc(T.keyLoading) + '</p>';
    var h = '';
    if (keybox) {
      h += '<form class="adm-form" data-adm-form="unlock"><label>' + esc(T.pw) +
        '<input type="password" name="pw" autocomplete="current-password" required></label>' +
          '<div class="adm-acts"><button type="submit" class="adm-go">' + esc(T.unlockGo) + '</button></div></form>';
    } else h += '<p>' + esc(T.noKey) + '</p>';
    return h + '<details class="adm-more"' + (keybox ? '' : ' open') + '><summary>' + esc(T.setupHead) + '</summary>' + setupForm(T) + '</details>';
  }
  function setHtml() {
    var T = L();
    return '<p>' + esc(T.setSession) + '</p>' +
      '<div class="adm-acts"><button type="button" class="bad" data-adm="lock">' + esc(T.lock) + '</button></div>' +
      '<h3>' + esc(T.pwHead) + '</h3><form class="adm-form" data-adm-form="pw">' +
      '<label>' + esc(T.pwNew) + '<input type="password" name="pw" autocomplete="new-password" minlength="' + PW_MIN + '" required></label>' +
      '<label>' + esc(T.pwAgain) + '<input type="password" name="pw2" autocomplete="new-password" minlength="' + PW_MIN + '" required></label>' +
      '<div class="adm-acts"><button type="submit">' + esc(T.pwGo) + '</button></div></form>' +
      '<h3>' + esc(T.setupHead) + '</h3>' + setupForm(T);
  }
  function pickText(x) {
    if (!x) return '';
    if (typeof x === 'string') return x;
    var l = api.lang();
    return x[l] || x.en || x.ko || x[Object.keys(x)[0]] || '';
  }
  function meta(x) {
    var T = L();
    var st = state(x);
    return '<span class="adm-st ' + st + '">' + esc(T[st]) + '</span> · ' + esc(x.langs && x.langs.length ? x.langs.join(', ') : T.stAll) +
      ' · ' + esc(x.from || x.until ? (x.from || '…') + ' ~ ' + (x.until || '…') : T.stEver) +
      (x.url ? ' · <span class="adm-url">' + esc(x.url) + '</span>' : x.channel ? ' · ' + esc(x.channel) : '');
  }
  // seen: the places of the rows on screen; a banner goes up among those, past the ones of other languages
  function rowActs(kind, i, n, x, seen) {
    var T = L(), k = seen ? seen.indexOf(i) : i;
    return '<div class="adm-row-acts">' +
      (kind === 'banner' ? '<button type="button" data-adm="' + (x.hidden ? 'show' : 'hide') + '" data-i="' + i + '">' + esc(x.hidden ? T.show : T.hide) + '</button>' : '') +
      '<button type="button" data-adm="edit" data-i="' + i + '">' + esc(T.edit) + '</button>' +
      (seen && k > 1 ? '<button type="button" data-adm="top" data-i="' + i + '" data-to="' + seen[0] + '">' + esc(T.top) + '</button>' : '') +
      (k > 0 ? '<button type="button" data-adm="up" data-i="' + i + '" data-to="' + (seen ? seen[k - 1] : i - 1) + '">' + esc(T.up) + '</button>' : '') +
      '<button type="button" class="bad" data-adm="del" data-i="' + i + '">' + esc(T.del) + '</button></div>';
  }
  // The app drops patch-* rows from the notice repository and builds the version notice from the site's patches.json (app/promo.js),
  // so the window shows that notice read-only on top and marks old patch-* rows as unseen instead of listing them as live.
  function oldPatch(n) { return !!(n && /^patch-/i.test(n.id)); }
  function relHtml(T) {
    var r = api.release && api.release();
    if (!r) return '<p class="note adm-auto">' + esc(T.autoNone) + '</p>';
    var text = pickText(r.text);
    return '<div class="adm-auto"><span class="note">' + esc(T.autoNotice) + '</span><b>' + esc(pickText(r.title) || r.id) + '</b>' +
      '<p class="adm-prev">' + esc(text.length > 160 ? text.slice(0, 160) + '…' : text) + '</p></div>';
  }
  function noticeList() {
    var T = L(), list = doc.notices;
    return '<div class="adm-acts"><button type="button" class="adm-go" data-adm="new">' + esc(T.newNotice) + '</button></div>' + relHtml(T) +
      (list.length ? '<ul class="adm-list">' + list.map(function (n, i) {
        var text = pickText(n.text), old = oldPatch(n);
        return '<li' + (old ? ' class="off"' : '') + '><div class="adm-row-main"><b>' + esc(pickText(n.title) || n.id) + '</b><span class="note">' + esc(n.id) + '</span>' +
          (old ? '<span class="note bad">' + esc(T.oldPatch) + '</span>' : '') +
          (n.img ? '<span class="note">' + esc(n.img) + '</span>' : '<p class="adm-prev">' + esc(text.length > 160 ? text.slice(0, 160) + '…' : text) + '</p>') +
          '<span class="note">' + meta(n) + '</span></div>' + rowActs('notice', i, list.length, n) + '</li>';
      }).join('') + '</ul>' : '<p class="note">' + esc(T.none) + '</p>');
  }
  function langPick(list) {
    var T = L();
    return '<div class="adm-acts adm-bylang" role="group" aria-label="' + esc(T.byLang) + '">' + [''].concat(LANGS).map(function (l) {
      return '<button type="button" data-adm="bylang" data-lang="' + l + '" aria-pressed="' + (bannerLang === l) + '"' + (bannerLang === l ? ' class="on"' : '') + '>' + esc(l ? LANG_NAME[l] : T.byAll) + ' ' + ofLang(list, l).length + '</button>';
    }).join('') + '</div>';
  }
  function bannerList() {
    var T = L(), list = doc.items, seen = ofLang(list, bannerLang);
    return '<div class="adm-acts"><button type="button" class="adm-go" data-adm="new">' + esc(T.newBanner) + '</button></div>' +
      (list.length ? langPick(list) + '<p class="note">' + esc(f(T.secsNote, SECS_MIN, SECS_MAX, SECS)) + '</p>' : '') +
      (seen.length ? '<ul class="adm-list">' + seen.map(function (i) {
        var b = list[i];
        return '<li' + (b.hidden ? ' class="off"' : '') + '><div class="adm-row-main"><img class="adm-ban" src="' + esc(rawBase() + b.img) + '" alt="' + esc(b.name) + '" loading="lazy">' +
          '<b>' + esc(b.name) + '</b><span class="note">' + meta(b) + '</span>' + secsBox(b, i) + '</div>' + rowActs('banner', i, list.length, b, seen) + '</li>';
      }).join('') + '</ul>' : '<p class="note">' + esc(T.none) + '</p>');
  }
  function secsBox(b, i) {
    var T = L(), t = typed[secsKey(b)];
    return '<form class="adm-secs" data-adm-form="secs" data-i="' + i + '" novalidate><label>' + esc(T.secs) + ' <input type="number" name="secs" inputmode="numeric" min="' + SECS_MIN + '" max="' + SECS_MAX + '" step="1" value="' + esc(t == null ? secsOf(b) : t) + '"> ' + esc(T.secsUnit) + '</label>' +
      '<button type="submit" class="adm-go"' + (t == null ? ' hidden' : '') + '>' + esc(T.secsSave) + '</button></form>';
  }
  function onSecs(input) {   // a changed time is kept until one save writes them all
    var b = doc.items[+input.form.getAttribute('data-i')], k = secsKey(b);
    if (input.value === String(secsOf(b))) delete typed[k]; else typed[k] = input.validity.badInput ? '?' : input.value;
    input.form.querySelector('button').hidden = typed[k] == null;
  }
  // the times typed in the list go along with whatever is saved next; false when one of them is out of range
  function takeSecs(next) {
    var r = withSecs(next.items, typed, L());
    if (!r.error) { next.items = r.items; return true; }
    var i = next.items.findIndex(function (b) { return secsKey(b) === r.key; }), at = '.adm-secs[data-i="' + i + '"] input', el;
    msg = r.error; msgBad = true;
    if (!form && !box.querySelector(at)) { bannerLang = ''; paint(); } else paintMsg();   // typed under another language
    el = box.querySelector(at);
    if (el) el.focus();
    return false;
  }
  function submitSecs() {
    var next = JSON.parse(JSON.stringify(doc)), n = Object.keys(typed).length;
    if (n && takeSecs(next)) commit(next, 'Banner times: ' + n);
  }
  function who(x) { return L()[KINDS[x.kind]] + ' · ' + x.name; }
  function freeList() {
    var T = L(), day = eveDay(Date.now()), rank = { stOn: 0, stSoon: 1, stOver: 2 };
    var list = (doc.unlimited || []).map(function (x, i) { return { x: x, i: i, st: state(x) }; }).sort(function (a, b) { return rank[a.st] - rank[b.st] || ((a.x.until || '9') < (b.x.until || '9') ? -1 : 1); });
    return '<p>' + esc(T.freeWhat) + '</p><p class="note">' + esc(T.freePublic) + '</p>' + autoBox() + giftBox() + '<div class="adm-acts"><button type="button" class="adm-go" data-adm="new">' + esc(T.newFree) + '</button></div>' +
      (list.length ? '<ul class="adm-list">' + list.map(function (r) {
        var x = r.x, left = x.until ? Math.round((Date.parse(x.until) - Date.parse(day)) / 864e5) + 1 : 0;
        return '<li' + (r.st === 'stOver' ? ' class="off"' : '') + '><div class="adm-row-main"><b>' + esc(x.name) + '</b><span class="note"><span class="adm-st ' + r.st + '">' + esc(r.st === 'stOn' ? T.frOn : T[r.st]) + '</span> · <b>' + tierOf(x) + '</b> · ' + esc(T[KINDS[x.kind]] || x.kind) +
          ' · ' + esc((x.from || '…') + ' ~ ' + (x.until || T.frEver)) + (r.st === 'stOn' && x.until ? ' · ' + esc(f(T.frLeft, left)) : '') + '</span></div><div class="adm-row-acts">' +
          (x.until ? '<button type="button" data-adm="extend" data-i="' + r.i + '">' + esc(T.extend) + '</button>' : '') + '<button type="button" data-adm="edit" data-i="' + r.i + '">' + esc(T.edit) + '</button>' +
          '<button type="button" class="bad" data-adm="del" data-i="' + r.i + '">' + esc(T.del) + '</button></div></li>';
      }).join('') + '</ul>' : '<p class="note">' + esc(T.none) + '</p>');
  }
  var gifts = null;   // what the wallet gave, for as long as the window is open
  function mil(v) { return v >= 1e9 ? Math.round(v / 1e7) / 100 + 'B' : Math.round(v / 1e4) / 100 + 'M'; }
  // the automatic registration (tools/gift-bot.js, run by the notice repository): how it is doing, and the login it needs
  var auto = null, copied = false, SECRET = 'EVE_WALLET', SKIP = 'EVE_SKIP', FLOW = 'gifts.yml';
  // a check is due every hour; GitHub starts scheduled ones late or not at all, so "running" is only said of a recent one
  function autoState(st, run, now) {
    return !st ? 'autoOff' : st.bad ? 'autoBad' : run && run.conclusion === 'failure' ? 'autoFail' : run && now - Date.parse(run.updated_at) > 3 * 36e5 ? 'autoLate' : 'autoOn';
  }
  function autoLoad() {
    if (auto) return;
    auto = {};
    gh(repo() + '/contents/gifts.json?ref=main').then(function (j) { return JSON.parse(b64utf8(j.content)); }, function (e) { if (e.status === 404) return null; throw e; }).then(function (st) {
      auto.st = st;
      return gh(repo() + '/actions/workflows/' + FLOW + '/runs?per_page=1&status=completed', { anon: true }).then(function (r) { return r.workflow_runs && r.workflow_runs[0]; }, function () { return null; });
    }).then(function (r) { auto.run = r; auto.ok = true; paint(); }, function () { auto.ok = false; paint(); });
  }
  function autoBox() {
    var T = L(), P = api.plan, k = api.key && api.key(), st = auto && auto.st, run = auto && auto.run, page = 'https://github.com/' + repo().replace(/^\/repos\//, '') + '/settings/secrets/actions', h;
    if (!api.walletKey) return '';
    autoLoad();
    var held = st && gifts && gifts.state === 'ok' ? gifts.list.filter(function (g) { return (st.held || []).indexOf(g.ref) >= 0 && !giftDone(doc.unlimited, g.ref, doc.paid); }).length : 0;
    h = '<section class="adm-gifts"><h3>' + esc(T.autoHead) + '</h3><p class="note">' + esc(f(T.autoWhat, P.to.name)) + '</p>';
    var s = autoState(st, run, Date.now());
    if (auto && auto.ok) h += '<p><b class="' + (s === 'autoOn' ? 'adm-st stOn' : s === 'autoLate' ? 'adm-st stSoon' : 'bad') + '">' + esc(T[s]) + '</b>' +
      (st && run ? ' <span class="note">' + esc(f(T.autoLast, new Date(run.updated_at).toLocaleString(api.lang()))) + (held ? ' · ' + esc(f(T.autoHeld, held)) : '') + '</span>' : '') + '</p>';
    if (k && k.key) {
      h += '<p>' + esc(f(T.autoKey, k.name)) + '</p><ol class="adm-steps">' + T.autoSteps.map(function (x) { return '<li>' + esc(f(x, x.indexOf('{0}') >= 0 ? SECRET : '', SKIP)) + '</li>'; }).join('') + '</ol><div class="adm-acts"><button type="button" class="adm-go" data-adm="keycopy">' + esc(copied ? T.autoCopied : T.autoCopy) + '</button>' +
        '<a href="' + esc(page + (st ? '' : '/new')) + '" target="_blank" rel="noopener">' + esc(T.autoOpen) + ' ↗</a><button type="button" data-adm="keydone">' + esc(T.autoDone) + '</button></div>';
    } else h += (k ? '<p class="bad">' + esc(f(T.autoWrong, k.name, P.to.name)) + '</p>' : '') + '<div class="adm-acts"><button type="button" data-adm="walletkey">' + esc(st ? T.autoRe : T.autoGo) + '</button></div>';
    return h + '</section>';
  }
  function giftBox() {
    var T = L(), P = api.plan, h;
    if (!P || !api.gifts) return '';
    h = '<section class="adm-gifts"><h3>' + esc(T.giftHead) + '</h3><p class="note">' + esc(f(T.giftWhat, P.to.name)) + TIERS.map(function (x) { return '<br>' + esc(f(T.giftPlan, x, T[KINDS[P.tiers[x].kind]], mil(P.tiers[x].isk))); }).join('') + '</p>';
    if (gifts && (gifts.state === 'none' || gifts.state === 'scope' || gifts.state === 'bad')) h += '<p>' + esc(f(T.giftLogin, P.to.name)) + '</p><div class="adm-acts"><button type="button" data-adm="giftlogin">' + esc(T.giftLoginGo) + '</button><button type="button" data-adm="gifts">' + esc(T.giftGo) + '</button></div>';
    else h += '<div class="adm-acts"><button type="button" data-adm="gifts">' + esc(T.giftGo) + '</button></div>';
    if (gifts && gifts.state === 'ok') {
      if (gifts.part) h += '<p class="bad">' + esc(T.giftPart) + '</p>';
      h += gifts.list.length ? '<ul class="adm-list">' + gifts.list.map(function (g, i) {
        var done = giftDone(doc.unlimited, g.ref, doc.paid), who = g.who || {}, giver = who.character || who.corporation || { name: '#' + g.from };
        var side = [who.character && who.corporation, who.alliance].filter(Boolean).map(function (x) { return x.name; }).join(', ');
        var btn = Object.keys(KINDS).map(function (k) {
          var y = who[k] && giftFor(g.v, P, k);
          return y ? '<button type="button" data-adm="gift" data-i="' + i + '" data-kind="' + k + '">' + esc(f(T.giftBtn, T[KINDS[k]], y.months, y.tier)) + '</button>' : '';
        }).join('');
        var gs = g.guess, y = gs && gs.who;
        if (y && !Object.keys(KINDS).some(function (k) { return who[k] && who[k].id === y.id; })) btn = '<button type="button" class="adm-go" data-adm="gift" data-i="' + i + '" data-kind="guess">' + esc(f(T.giftGuess, y.name, gs.months, gs.tier)) + '</button>' + btn;
        return '<li' + (done ? ' class="off"' : '') + '><div class="adm-row-main"><b>' + esc(giver.name) + ' · ' + mil(g.v) + ' ISK</b><span class="note">' + esc(eveDay(g.at) + (side ? ' · ' + side : '')) + '</span>' + (g.note ? '<span class="note">' + esc(f(T.giftNote, g.note)) + '</span>' : '') + (!done && gs && /^(unsure|ally)$/.test(gs.hold) ? '<span class="note">' + esc(gs.hold === 'ally' ? T.giftAlly : T.giftUnsure) + '</span>' : '') + '</div>' +
          '<div class="adm-row-acts">' + (done ? '<span class="note">' + esc(T.giftDone) + '</span>' : btn || '<span class="note">' + esc(T.giftLow) + '</span>') + '</div></li>';
      }).join('') + '</ul>' : '<p class="note">' + esc(T.giftNone) + '</p>';
    } else if (gifts && !/^(none|scope|bad)$/.test(gifts.state)) h += '<p class="bad">' + esc(T.giftFail) + '</p>';
    return h + '</section>';
  }
  function loadGifts() {
    busy = true; msg = L().loading; msgBad = false; paint();
    api.gifts().then(function (g) { gifts = g; }, function () { gifts = { state: 'fail', list: [] }; }).then(function () { busy = false; msg = ''; paint(); guess(gifts); });
  }
  // what the rules make of the gifts that are not on the list yet, one after the other
  function guess(g) {
    if (!api.look || !g || g.state !== 'ok') return;
    g.list.filter(function (x) { return x.note && !giftDone(doc.unlimited, x.ref, doc.paid); }).slice(0, 20).reduce(function (p, x) {
      return p.then(function () { return judge(x, api.plan, api.look); }).then(function (r) { x.guess = r; if (gifts === g && !form && tab === 'free' && (/^(unsure|ally)$/.test(r.hold) || r.how === 'named')) paint(); }, function () { /* no guess */ });
    }, Promise.resolve());
  }
  function takeGift(g, kind) {
    var own = kind !== 'guess', T = L(), who = g && (own ? g.who && g.who[kind] : g.guess && g.guess.who), y = who && (own ? giftFor(g.v, api.plan, kind) : g.guess), next, r;
    if (who) kind = who.kind;
    if (!y || giftDone(doc.unlimited, g.ref, doc.paid)) return;
    next = JSON.parse(JSON.stringify(doc)); r = gifted(next.unlimited, who, y.months, g.ref, 0, y.tier);
    if (!root.confirm(f(T.giftAsk, T[KINDS[kind]], who.name, r.entry.until || T.ever, y.tier))) return;
    next.unlimited = r.list;
    commit(next, 'Supporter (' + y.tier + '): ' + who.name + (r.entry.until ? ' until ' + r.entry.until : ''));
  }
  function freeForm() {
    var T = L(), old = form.old, x = form.draft || old || { from: eveDay(Date.now()), until: monthsEnd(eveDay(Date.now()), 1) };
    return '<form class="adm-form" data-adm-form="free">' + (old ? '<p><b>' + esc(who(old)) + '</b></p>' :
      '<label>' + esc(T.fWho) + '<span class="adm-find"><input type="text" name="q" maxlength="100" value="' + esc(x.q || '') + '" autocomplete="off" spellcheck="false"><button type="button" data-adm="find">' + esc(T.find) + '</button></span></label>' +
      (form.hits && form.hits.length ? '<fieldset class="adm-langs adm-hits"><legend>' + esc(T.findPick) + '</legend>' + form.hits.map(function (y, i) {
        return '<label><input type="radio" name="hit" value="' + i + '"' + (String(x.hit) === String(i) ? ' checked' : '') + '> ' + esc(who(y)) + '</label>';
      }).join('') + '</fieldset>' : '')) + '<label>' + esc(T.fTier) + '<select name="tier">' + PICK.map(function (y) { return '<option' + (tierOf(x) === y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>' + dates(x) +
      '<div class="adm-acts" role="group" aria-label="' + esc(T.quick) + '">' + [1, 3, 12, 120].map(function (n) { return '<button type="button" data-adm="months" data-n="' + n + '">' + esc(f(T.month, n)) + '</button>'; }).join('') +
      '<button type="button" data-adm="months" data-n="0">' + esc(T.ever) + '</button></div>' +
      '<div class="adm-acts"><button type="submit" class="adm-go">' + esc(T.save) + '</button><button type="button" data-adm="cancel">' + esc(T.cancel) + '</button></div></form>';
  }
  function langBoxes(sel) {
    return '<fieldset class="adm-langs"><legend>' + esc(L().fLangs) + '</legend>' + LANGS.map(function (l) {
      return '<label><input type="checkbox" name="langs" value="' + l + '"' + (sel && sel.indexOf(l) >= 0 ? ' checked' : '') + '> ' + l + '</label>';
    }).join('') + '</fieldset>';
  }
  function dates(x) {
    var T = L(), from = x.hidden && x.keptFrom ? x.keptFrom : x.from, until = x.hidden ? x.keptUntil : x.until;
    return '<div class="adm-dates"><label>' + esc(T.fFrom) + '<input type="date" name="from" value="' + esc(from || '') + '"></label>' +
      '<label>' + esc(T.fUntil) + '<input type="date" name="until" value="' + esc(until || '') + '"></label></div>';
  }
  function langFields(x, l) {
    var T = L(), title = x.title && typeof x.title === 'object' ? x.title[l] : l === 'en' ? x.title : '';
    var text = x.text && typeof x.text === 'object' ? x.text[l] : l === 'en' ? x.text : '';
    return '<div class="adm-lang"><span class="adm-lang-k">' + l + '</span>' +
      '<input type="text" name="title-' + l + '" maxlength="' + TITLE_MAX + '" placeholder="' + esc(T.fTitle) + '" value="' + esc(title || '') + '">' +
      '<textarea name="text-' + l + '" rows="' + (l === 'ko' || l === 'en' ? 5 : 3) + '" maxlength="' + TEXT_MAX + '" placeholder="' + esc(T.fText) + '">' + esc(text || '') + '</textarea></div>';
  }
  function noticeForm() {
    var T = L(), x = form.draft || form.old || {};
    return '<form class="adm-form" data-adm-form="notice">' + langFields(x, 'ko') + langFields(x, 'en') +
      '<details class="adm-more"><summary>' + esc(T.fMore) + '</summary>' + ['ru', 'ja', 'de', 'es', 'fr'].map(function (l) { return langFields(x, l); }).join('') + '</details>' +
      '<label>' + esc(T.fUrl) + '<input type="url" name="url" value="' + esc(x.url || '') + '"></label>' + langBoxes(x.langs) + dates(x) +
      (form.i >= 0 ? '<label class="check"><input type="checkbox" name="renew"' + (x.renew ? ' checked' : '') + '> ' + esc(T.fRenew) + '</label>' : '') +
      '<div class="adm-acts"><button type="submit" class="adm-go">' + esc(T.save) + '</button><button type="button" data-adm="cancel">' + esc(T.cancel) + '</button></div></form>';
  }
  function bannerForm() {
    var T = L(), old = form.old || {}, x = form.draft || (form.i < 0 && bannerLang ? { langs: [bannerLang] } : old);
    return '<form class="adm-form" data-adm-form="banner">' +
      '<label>' + esc(T.fName) + '<input type="text" name="name" maxlength="' + TITLE_MAX + '" value="' + esc(x.name || '') + '" required></label>' +
      '<label>' + esc(T.fImg) + '<input type="file" name="img" accept="image/png,image/jpeg,image/webp,image/gif"></label>' +
      (old.img ? '<p class="note">' + esc(T.fImgKeep) + '</p>' : '') +
      '<img class="adm-ban adm-pick" alt="" src="' + esc(pick ? pick.url : old.img ? rawBase() + old.img : '') + '"' + (pick || old.img ? '' : ' hidden') + '>' +
      (pick && pick.warn ? '<p class="note adm-warn">' + esc(pick.warn) + '</p>' : '') +
      '<label>' + esc(T.fUrl) + '<input type="url" name="url" value="' + esc(x.url || '') + '"></label>' +
      '<label>' + esc(T.fChannel) + '<input type="text" name="channel" maxlength="60" value="' + esc(x.channel || '') + '"></label>' +
      langBoxes(x.langs) + dates(x) +
      '<div class="adm-acts"><button type="submit" class="adm-go">' + esc(T.save) + '</button><button type="button" data-adm="cancel">' + esc(T.cancel) + '</button></div></form>';
  }
  function bars(obj, label) {
    var keys = Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a] || (a < b ? -1 : 1); }), max = keys.length ? obj[keys[0]] : 1;
    return '<h3>' + esc(label) + '</h3><ul class="adm-bars">' + keys.map(function (k) {
      return '<li><span>' + esc(k === 'web' || k === 'app' ? L()[k] : k) + '</span><i style="width:' + Math.round(obj[k] / max * 100) + '%"></i><b>' + obj[k] + '</b></li>';
    }).join('') + '</ul>';
  }
  function statsHtml() { return '<div id="admDays"></div><div id="admNow">' + nowHtml() + '</div>'; }
  function nowHtml() {
    var T = L(), n = api.online ? api.online() : null;
    var h = '<h3 class="add-h">' + esc(T.sNow) + '</h3><p class="note">' + esc(T.sNote) + '</p>';
    if (n != null) h += '<p>' + esc(f(T.sCounter, n)) + '</p>';
    if (stats && stats.relays) stats.relays.forEach(function (r) {
      h += '<p>' + esc(r.name) + ' · ' + esc(r.live ? T.sUp : T.sDown) + ' · ' + r.count + '</p>';
    });
    if (!stats || !stats.live) return h + '<p>' + esc(T.sWait) + '</p>';
    var t = tally(stats.rows);
    return h + '<p class="adm-total">' + esc(f(T.sHead, t.total)) + '</p>' + (t.total ? bars(t.app, T.sApp) + bars(t.lang, T.sLang) + bars(t.ver, T.sVer) : '');
  }

  // ---------- actions ----------
  function setTab(x) {
    tab = x; form = null; pick = null; typed = {}; msg = '';
    if (tab === 'stats') startStats(); else endStats();
    if ((tab === 'notice' || tab === 'banner' || tab === 'free') && !doc && !busy) { load(); return; }
    paint();
  }
  function startStats() {
    if (stopStats || !api.draw || !api.draw.watchStats) return;
    stopStats = api.draw.watchStats(function (s) { stats = s; var el = tab === 'stats' && box && box.querySelector('#admNow'); if (el) el.innerHTML = nowHtml(); });   // the part above keeps its place
  }
  function endStats() { if (stopStats) { stopStats(); stopStats = null; stats = null; } }
  function pwError(pw, pw2) {
    var T = L();
    if (pw.length < PW_MIN) return T.ePwShort;
    if (pw !== pw2) return T.ePwSame;
    return '';
  }
  function sealAndKeep(tok, pw) {
    msg = L().sealing; msgBad = false; paintMsg();
    return seal(tok, pw).then(function (bx) { api.save('adminBox', bx); keybox = bx; });
  }
  function setup(el) {
    var T = L(), tok = String(el.elements.token.value || '').trim(), pw = el.elements.pw.value, e = pwError(pw, el.elements.pw2.value);
    if (!tok) return;
    if (e) { msg = e; msgBad = true; paintMsg(); return; }
    busy = true; msg = T.checking; msgBad = false; paint();
    narrow(tok).then(function () { return gh(repo(), { token: tok }); }).then(function (j) {
      if (!j.permissions || !j.permissions.push) { var x = new Error(f(T.noPush, api.repo)); x.mine = true; throw x; }
      return sealAndKeep(tok, pw);
    }).then(function () {
      keep(tok);
      return dropOldKey(tok).catch(function () { return false; });
    }).then(function (dropped) {
      busy = false; tab = start();
      return load().then(function () { msg = T.setupDone + (dropped ? ' ' + T.oldGone : ''); msgBad = false; paint(); });
    }, function (x) {
      busy = false;
      msg = x.mine ? x.message : x.status === 401 || x.status === 403 || x.status === 404 ? f(T.noRepo, api.repo) : f(T.saveFail, x.message);
      msgBad = true; paint();
    });
  }
  function unlock(el) {
    var T = L(), pw = el.elements.pw.value;
    if (!pw || !keybox) return;
    busy = true; msg = T.opening; msgBad = false; paint();
    unseal(keybox, pw).then(function (tok) {
      // a token sealed before this check is held to it too; only a clear answer refuses it
      return narrow(tok).catch(function (x) { if (x.message === T.wideCheck) return true; throw x; }).then(function () {
        keep(tok);
        busy = false; msg = ''; tab = start(); if (tab === 'stats') startStats();
        load();
      }, function (x) { busy = false; msg = x.message; msgBad = true; paint(); });
    }, function () { busy = false; msg = T.pwBad; msgBad = true; paint(); });
  }
  function changePw(el) {
    var T = L(), pw = el.elements.pw.value, e = pwError(pw, el.elements.pw2.value);
    if (e) { msg = e; msgBad = true; paintMsg(); return; }
    busy = true; paint();
    sealAndKeep(token, pw).then(function () {
      busy = false; msg = T.pwDone; msgBad = false; paint();
    }, function (x) { if (expired(x)) return; busy = false; msg = f(T.saveFail, x.message); msgBad = true; paint(); });
  }
  function readForm(el) {
    var o = { title: {}, text: {}, langs: [] };
    Array.prototype.forEach.call(el.elements, function (x) {
      if (!x.name || x.type === 'file' || x.type === 'submit' || x.type === 'button') return;
      var m = /^(title|text)-([a-z]{2})$/.exec(x.name);
      if (m) o[m[1]][m[2]] = x.value;
      else if (x.name === 'langs') { if (x.checked) o.langs.push(x.value); }
      else if (x.type === 'radio') { if (x.checked) o[x.name] = x.value; }
      else if (x.type === 'checkbox') o[x.name] = x.checked;
      else o[x.name] = x.value;
    });
    return o;
  }
  function submitNotice(el) {
    var o = readForm(el), old = form.old;
    o.id = old && old.id;
    var r = cleanNotice(o, L());
    if (r.error) { msg = r.error; msgBad = true; paintMsg(); return; }
    if (old && old.img) r.notice.img = old.img;
    var next = JSON.parse(JSON.stringify(doc));
    if (old) next.notices[form.i] = r.notice; else next.notices.unshift(r.notice);
    commit(next, 'Notice: ' + r.notice.id);
  }
  function submitBanner(el) {
    var o = readForm(el), old = form.old, extra = null;
    if (pick) {
      o.img = IMG_DIR + slug(o.name) + '-' + Math.floor(Date.now() / 1000).toString(36) + '.' + pick.type;
      extra = { path: o.img, b64: pick.b64 };
    } else o.img = old && old.img;
    var r = cleanBanner(o, L());
    if (r.error) { msg = r.error; msgBad = true; paintMsg(); return; }
    if (old && old.hidden) r.banner = hideBanner(r.banner);
    var next = JSON.parse(JSON.stringify(doc));
    if (!takeSecs(next)) return;
    if (old && next.items[form.i].secs) r.banner.secs = next.items[form.i].secs;
    if (old) next.items[form.i] = r.banner; else next.items.unshift(r.banner);   // a new one leads the list
    if (!inLang(r.banner, bannerLang)) bannerLang = '';
    commit(next, 'Banner: ' + r.banner.name, extra);
  }
  // a name or ticker -> the characters, corporations and alliances it may mean (app/map.js: find)
  function findWho() {
    var T = L(), q = '';
    capture(); q = String((form.draft && form.draft.q) || '').trim();
    if (q.length < 2) return;
    busy = true; msg = T.finding; msgBad = false; paint();
    api.find(q).then(function (list) {
      busy = false; if (!form || form.kind !== 'free') return;
      capture(); form.hits = list.filter(function (x) { return KINDS[x.kind]; }); form.asked = q;
      form.draft.hit = form.hits.length === 1 ? '0' : ''; form.fresh = true;
      msg = form.hits.length ? '' : f(T.findNone, q); msgBad = !form.hits.length; paint();
    }, function (e) { busy = false; msg = f(T.loadFail, e.message); msgBad = true; paint(); });
  }
  function submitFree(el) {
    var o = readForm(el), old = form.old, list = doc.unlimited || [];
    if (!old && String(o.q || '').trim() !== (form.asked || '')) { findWho(); return; }   // Enter in the name box, or another name typed
    o.who = old || (o.hit && form.hits && form.hits[+o.hit]) || null;
    var r = cleanFree(o, list, form.i, L());
    if (r.error) { msg = r.error; msgBad = true; paintMsg(); return; }
    var next = JSON.parse(JSON.stringify(doc));
    next.unlimited = next.unlimited || [];
    if (old && old.pay) r.free.pay = old.pay;
    if (old) next.unlimited[form.i] = r.free; else next.unlimited.push(r.free);
    commit(next, 'Supporter: ' + r.free.name + (r.free.until ? ' until ' + r.free.until : ''));
  }
  function onFile(input) {
    var T = L(), file = input.files && input.files[0];
    if (pick && pick.url) URL.revokeObjectURL(pick.url);
    pick = null;
    if (!file) { paint(); return; }
    msg = ''; paintMsg();
    if (file.size > IMG_MAX) { msg = T.eImgBig; msgBad = true; input.value = ''; paintMsg(); return; }
    file.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), type = sniff(bytes);
      if (!type) { msg = T.eImgType; msgBad = true; input.value = ''; paintMsg(); return; }
      var url = URL.createObjectURL(new Blob([bytes], { type: 'image/' + (type === 'jpg' ? 'jpeg' : type) }));
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, hh = img.naturalHeight;
        pick = { type: type, b64: bytesB64(bytes), url: url, warn: w === 1200 && hh === 200 ? '' : Math.abs(w / hh - 6) > 0.15 ? f(T.wRatio, w, hh) : '' };
        msg = ''; paint();
      };
      img.onerror = function () { URL.revokeObjectURL(url); msg = T.eImgType; msgBad = true; input.value = ''; paintMsg(); };
      img.src = url;
    });
  }
  function onClick(e) {
    var t = e.target.closest('[data-adm-tab], [data-adm]');
    if (!t || busy) return;
    if (t.hasAttribute('data-adm-tab')) { setTab(t.getAttribute('data-adm-tab')); return; }
    var a = t.getAttribute('data-adm'), i = +t.getAttribute('data-i'), list = tab === 'banner' ? 'items' : tab === 'free' ? 'unlimited' : 'notices', next;
    if (a === 'close') { close(); return; }
    if (a === 'lock') { lock(); paint(); return; }
    if (a === 'new') { form = { kind: tab, i: -1 }; pick = null; msg = ''; paint(); return; }
    if (a === 'edit') { form = { kind: tab, i: i, list: list, old: doc[list][i] }; pick = null; msg = ''; paint(); return; }
    if (a === 'bylang') { bannerLang = t.getAttribute('data-lang'); paint(); return; }
    if (a === 'cancel') { form = null; pick = null; msg = ''; paint(); return; }
    if (a === 'find') { findWho(); return; }
    if (a === 'gifts') { loadGifts(); return; }
    if (a === 'giftlogin') { api.giftLogin().catch(function () { /* the login page shows its own error */ }); return; }
    if (a === 'walletkey') { api.walletKey().then(function (c) { if (c) { copied = false; paint(); } }, function () { /* the login page shows its own error */ }); return; }
    if (a === 'keycopy') { navigator.clipboard.writeText(api.key().key).then(function () { copied = true; paint(); }, function () { root.prompt(L().autoCopy, api.key().key); }); return; }
    if (a === 'keydone') { api.key(true); copied = false; auto = null; paint(); return; }
    if (a === 'gift') { takeGift(gifts && gifts.list[i], t.getAttribute('data-kind')); return; }
    if (a === 'months') {   // the period from the first day in the form, or from today
      var el = box.querySelector('[data-adm-form="free"]'), n = +t.getAttribute('data-n'), first = el.elements.from;
      if (!first.value) first.value = eveDay(Date.now());
      el.elements.until.value = n ? monthsEnd(first.value, n) : '';
      return;
    }
    if (!doc || !doc[list] || !doc[list][i]) return;
    next = JSON.parse(JSON.stringify(doc));
    if (list === 'items' && !takeSecs(next)) return;
    var x = next[list][i], name = list === 'notices' ? pickText(x.title) || x.id : x.name;
    if (a === 'up' || a === 'top') { next[list] = lift(next[list], i, +t.getAttribute('data-to')); commit(next, (list === 'items' ? 'Banner order: ' : 'Notice order: ') + name); }
    else if (a === 'hide') { next.items[i] = hideBanner(x); commit(next, 'Banner hidden: ' + name); }
    else if (a === 'show') { next.items[i] = showBanner(x); commit(next, 'Banner shown: ' + name); }
    else if (a === 'extend') { next.unlimited[i] = extended(x); commit(next, 'Supporter: ' + name + ' until ' + next.unlimited[i].until); }
    else if (a === 'del' && root.confirm(f(L().delAsk, name))) {
      if (list === 'unlimited') keepPay(next, x);
      next[list].splice(i, 1);
      commit(next, (list === 'items' ? 'Banner removed: ' : list === 'unlimited' ? 'Supporter removed: ' : 'Notice removed: ') + name);
    }
  }
  function onSubmit(e) {
    var el = e.target.closest('[data-adm-form]');
    if (!el) return;
    e.preventDefault();
    if (busy) return;
    if (form && form.stale) { msg = L().changed; msgBad = true; paintMsg(); return; }
    var k = el.getAttribute('data-adm-form');
    if (k === 'unlock') unlock(el);
    else if (k === 'setup') setup(el);
    else if (k === 'pw') changePw(el);
    else if (k === 'notice') submitNotice(el);
    else if (k === 'banner') submitBanner(el);
    else if (k === 'free') submitFree(el);
    else if (k === 'secs') submitSecs();
  }

  // ---------- window ----------
  function build() {
    box = document.createElement('div');
    box.className = 'adm'; box.id = 'admin'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'admT');
    box.innerHTML = '<div class="adm-win"><header class="adm-head"><h2 id="admT"></h2><button type="button" class="adm-x" data-adm="close"></button></header>' +
      '<nav class="adm-tabs" role="tablist"></nav><p class="adm-msg" role="status" hidden></p><div class="adm-body"></div></div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) { if (e.target === box) close(); else onClick(e); });
    box.addEventListener('submit', onSubmit);
    box.addEventListener('change', function (e) { if (e.target.name === 'img' && e.target.type === 'file') onFile(e.target); });
    box.addEventListener('input', function (e) { if (e.target.name === 'secs') onSecs(e.target); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box && !box.hidden) close(); });
  }
  function labels() {
    var T = L();
    box.querySelector('#admT').textContent = T.title;
    var x = box.querySelector('.adm-x');
    x.textContent = '×'; x.setAttribute('aria-label', T.close); x.title = T.close;
  }
  function open() {
    if (!api) return;
    if (!box) build();
    labels();
    box.hidden = false;
    msg = ''; form = null; pick = null;
    probeOldKey();
    if (!ready()) {
      keybox = null; paint();
      fetchKeybox().then(function (k) { keybox = k; paint(); }, function (e) { keybox = false; msg = f(L().loadFail, e.message); msgBad = true; paint(); });
      return;
    }
    if (tab !== 'set' && tab !== 'stats' && tab !== 'tell' && !doc) { load(); return; }
    if (tab === 'stats') startStats();
    paint();
  }
  function close() {
    if (!box) return;
    box.hidden = true; endStats();
    if (pick && pick.url) URL.revokeObjectURL(pick.url);
    pick = null; form = null; typed = {};
  }
  function init(a) {
    api = a; api.langs = LANG_NAME;
    token = null;
    wipe();   // a plain token older versions kept on this device or in this tab
  }

  var X = {
    init: init, open: open, close: close, ready: ready, setLang: function () { if (box && !box.hidden) { labels(); paint(); } },
    cleanNotice: cleanNotice, cleanBanner: cleanBanner, hideBanner: hideBanner, showBanner: showBanner, withSecs: withSecs, ofLang: ofLang, lift: lift, state: state, cleanFree: cleanFree, monthsEnd: monthsEnd, extended: extended, gifted: gifted, giftFor: giftFor, giftDone: giftDone, judge: judge, autoState: autoState, named: named, pieces: pieces, finder: finder,
    tally: tally, sniff: sniff, slug: slug, serialize: serialize, utf8b64: utf8b64, b64utf8: b64utf8,
    seal: seal, unseal: unseal, tokenUrl: tokenUrl, oldPatch: oldPatch, S: S
  };
  if (typeof module === 'object' && module.exports) module.exports = X;
  else root.WCAdmin = X;
})(typeof window !== 'undefined' ? window : globalThis);
