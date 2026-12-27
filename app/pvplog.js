/* Fights from the EVE client's game logs (Documents/EVE/logs/Gamelogs/*.txt), read on the device only.
   The client writes each combat message there as it shows it, markup included. Line shapes come from the client's
   localization (en, ko, ru, ja, de, es, fr). Damage direction comes from the colour of the number (cyan: yours,
   red: to you), so it holds in any language; words are matched for hit quality, misses, remote repairs, capacitor
   warfare, tackle, jams and jumps.
   Event: {k: 'dmg'|'rep'|'cap'|'ewar'|'move', t: ms UTC, dir: 'out'|'in', n: amount, who, w: weapon or module,
           q: hit quality 0-5 (Wrecks..Grazes), 6 miss, -1 unknown; layer (rep); fx (cap, ewar); sys (move)}
   window.WCPvp in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCPvp = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GAP = 120000;           // a lull this long ends a fight
  var BIN = 5000;             // timeline bin
  var MARK_GAP = 30000;       // tackle or a jam that lapses this long starts a new mark
  var SLACK = 60000;          // fleet: fights this close in time can be the same fight
  var MOVE_NEAR = 600000;     // a jump or undock this close before or after a fight is how the listener came in or left
  var MISS = 6;
  var OUT_DMG = '0xff00ffff', IN_DMG = '0xffcc0000', CAP_IN = '0xffe57f7f';
  var NUM = '[+-]?\\s*(\\d[\\d.,\\s\']*)';

  // client templates per language: [regex, groups, ...]; #N is an amount
  var LANG = {
    en: {
      head: ["Listener", "Session Started"],
      q: ["Wrecks", "Smashes", "Penetrates", "Hits", "Glances Off", "Grazes"],
      rc: [
        ["^#N\\s+GJ\\s+remote\\s+energy\\s+transferred\\s+from\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#N\\s+GJ\\s+remote\\s+energy\\s+transferred\\s+to\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","out"],
        ["^#N\\s+GJ\\s+from\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Energy\\s+neutralized$","n,who,mod","neut","",""],
        ["^#N\\s+remote\\s+shield\\s+boosted\\s+from\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+remote\\s+armor\\s+repaired\\s+from\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+remote\\s+armor\\s+repaired\\s+to\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+remote\\s+armor\\s+repaired\\s+by\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+remote\\s+shield\\s+boosted\\s+to\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+remote\\s+shield\\s+boosted\\s+by\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+remote\\s+hull\\s+repaired\\s+to\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","out"],
        ["^#N\\s+remote\\s+hull\\s+repaired\\s+by\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","in"],
        ["^#N\\s+GJ\\s+energy\\s+drained\\s+from\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+GJ\\s+energy\\s+drained\\s+to\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+GJ\\s+energy\\s+neutralized\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""]],
      miss: [
        ["^(.+?)\\s+belonging\\s+to\\s+(.+)\\s+misses\\s+you\\s+completely[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^Your\\s+group\\s+of\\s+(.+?)\\s+misses\\s+(.+)\\s+completely[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^Your\\s+(.+?)\\s+misses\\s+(.+)\\s+completely[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)\\s+misses\\s+you\\s+completely[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^Warp\\s+scramble\\s+attempt\\s+from\\s+(.+?)\\s+to\\s+you!$","from","scram","in"],
        ["^Warp\\s+disruption\\s+attempt\\s+from\\s+(.+?)\\s+to\\s+you!$","from","point","in"],
        ["^Warp\\s+scramble\\s+attempt\\s+from\\s+you\\s+to\\s+(.+?)$","to","scram","out"],
        ["^Warp\\s+disruption\\s+attempt\\s+from\\s+you\\s+to\\s+(.+?)$","to","point","out"],
        ["^Warp\\s+scramble\\s+attempt\\s+from\\s+(.+?)\\s+to\\s+(.+?)$","from,to","scram","x"],
        ["^Warp\\s+disruption\\s+attempt\\s+from\\s+(.+?)\\s+to\\s+(.+?)$","from,to","point","x"]],
      jam: [["^You're\\s+jammed\\s+by\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^(.+)\\s+jammed\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^Jumping\\s+from\\s+(.+?)\\s+to\\s+(.+?)$","gate,sys","jump"], ["^Undocking\\s+from\\s+(.+?)\\s+to\\s+(.+?)\\s+solar\\s+system\\.$","station,sys","undock"]]
    },
    ko: {
      head: ["청취자", "세션 시작됨"],
      q: ["치명타", "강타", "관통", "명중", "도탄", "스침"],
      rc: [
        ["^#N\\s+GJ:\\s+에너지\\s+뉴트럴라이즈\\s+당함\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N\\s+GJ:\\s+원격\\s+에너지\\s+전송받음\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#N\\s+GJ:\\s+에너지\\s+흡수\\s+당함\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+GJ:\\s+원격\\s+에너지\\s+전송\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","out"],
        ["^#N\\s+GJ:\\s+에너지\\s+뉴트럴라이즈\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N:\\s+원격\\s+장갑\\s+수리받음\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N:\\s+원격\\s+실드\\s+충전받음\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N:\\s+원격\\s+선체\\s+수리받음\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","in"],
        ["^#N\\s+GJ:\\s+에너지\\s+흡수\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N:\\s+원격\\s+장갑\\s+수리\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N:\\s+원격\\s+실드\\s+충전\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N:\\s+원격\\s+선체\\s+수리\\s+-\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","out"]],
      miss: [
        ["^당신의\\s+(.+?)이\\(가\\)\\s+(.+)을\\(를\\)\\s+완전히\\s+빗나갔습니다[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)의\\s+(.+?)\\s+공격이\\s+당신을\\s+완전히\\s+빗나갔습니다[.。]?(?:\\s*-\\s*.*)?$","who,weapon","in"],
        ["^(.+?)\\s+그룹이\\s+(.+)을\\(를\\)\\s+완전히\\s+빗나갔습니다[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+?)\\s+그룹이\\s+(.+)을\\(를\\)\\s+완전히\\s+빗나감[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+?)이\\(가\\)\\s+(.+)을\\(를\\)\\s+완전히\\s+빗나감[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)이\\(가\\)\\s+당신을\\s+완전히\\s+빗나감[.。]?(?:\\s*-\\s*.*)?$","who","in"],
        ["^(.+)의\\s+(.+?)이\\(가\\)\\s+완전히\\s+빗나감[.。]?(?:\\s*-\\s*.*)?$","who,weapon","in"],
        ["^(.+)의\\s+공격이\\s+완전히\\s+빗나감[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^워프\\s+스크램블\\s+시도:?\\s+시전자\\s+-\\s+(.+?)\\s*,?\\s+대상\\s+-\\s+당신$","from","scram","in"],
        ["^워프\\s+디스럽트\\s+시도:?\\s+시전자\\s+-\\s+(.+?)\\s*,?\\s+대상\\s+-\\s+당신$","from","point","in"],
        ["^워프\\s+스크램블\\s+시도:?\\s+시전자\\s+-\\s+당신\\s*,?\\s+대상\\s+-\\s+(.+?)$","to","scram","out"],
        ["^워프\\s+디스럽트\\s+시도:?\\s+시전자\\s+-\\s+당신\\s*,?\\s+대상\\s+-\\s+(.+?)$","to","point","out"],
        ["^워프\\s+스크램블\\s+시도:?\\s+시전자\\s+-\\s+(.+?)\\s*,?\\s+대상\\s+-\\s+(.+?)$","from,to","scram","x"],
        ["^워프\\s+디스럽트\\s+시도:?\\s+시전자\\s+-\\s+(.+?)\\s*,?\\s+대상\\s+-\\s+(.+?)$","from,to","point","x"]],
      jam: [["^재밍당함\\s+-\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^(.+)을\\(를\\)\\s+재밍함\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^점프\\s+중\\s+-\\s+(.+?)\\s+출발,\\s+(.+?)\\s+도착$","gate,sys","jump"], ["^(.+?)에서\\s+도킹\\s+해제하여\\s+(.+?)\\s+항성계로\\s+이동합니다\\.$","station,sys","undock"]]
    },
    ru: {
      head: ["Слушатель", "Сеанс начат"],
      q: ["Сокрушил", "Раздробил", "Пробил", "Попал", "Скользнул", "Царапнул"],
      rc: [
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+корпуса\\s+получено\\s+дистанционным\\s+ремонтом\\s+от\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","in"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+брони\\s+получено\\s+дистанционным\\s+ремонтом\\s+от\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+щитов\\s+получено\\s+накачкой\\s+от\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+брони\\s+отремонтировано\\s+от\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+корпуса\\s+отремонтировано\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","out"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+брони\\s+отремонтировано\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+щитов\\s+накачано\\s+от\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+единиц\\s+запаса\\s+прочности\\s+щитов\\s+накачано\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+ГДж\\s+энергии\\s+извлечено\\s+и\\s+передано\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+ГДж\\s+из\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Нейтрализация\\s+энергии$","n,who,mod","neut","",""],
        ["^#N\\s+ГДж\\s+энергии\\s+нейтрализовано\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N\\s+ГДж\\s+энергии\\s+извлечено\\s+из\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+ГДж\\s+энергии\\s+передано\\s+от\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#N\\s+ГДж\\s+энергии\\s+передано\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","out"]],
      miss: [
        ["^Вы\\s+ведете\\s+огонь\\s+по\\s+(.+)\\s+\\((.+?),\\s+стрельба\\s+залпами\\):\\s+далекий\\s+промах[.。]?(?:\\s*-\\s*.*)?$","who,weapon","out"],
        ["^(.+)\\s+ведет\\s+огонь\\s+по\\s+вашему\\s+кораблю\\s+\\((.+?)\\):\\s+далекий\\s+промах[.。]?(?:\\s*-\\s*.*)?$","who,weapon","in"],
        ["^Орудие\\s+(.+?)\\s+пилота\\s+(.+)\\s+промахнулось\\s+мимо\\s+вашего\\s+корабля[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^(.+)\\s+ведет\\s+огонь\\s+по\\s+вашему\\s+кораблю:\\s+далекий\\s+промах[.。]?(?:\\s*-\\s*.*)?$","who","in"],
        ["^Вы\\s+ведете\\s+огонь\\s+по\\s+(.+)\\s+\\((.+?)\\):\\s+далекий\\s+промах[.。]?(?:\\s*-\\s*.*)?$","who,weapon","out"],
        ["^Ваша\\s+группа\\s+(.+?)\\s+промахнулась\\s+мимо\\s+(.+?)[.。]?(?:\\s+-\\s+.*)?$","weapon,who","out"],
        ["^Ваше\\s+орудие\\s+(.+?)\\s+промахнулось\\s+мимо\\s+(.+?)[.。]?(?:\\s+-\\s+.*)?$","weapon,who","out"],
        ["^(.+):\\s+промах\\s+мимо\\s+вашего\\s+корабля[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^Попытка\\s+варп-глушения:\\s+источник\\s+(.+?),\\s+цель\\s+вы!$","from","scram","in"],
        ["^Попытка\\s+варп-подавления:\\s+источник\\s+(.+?),\\s+цель\\s+вы!$","from","point","in"],
        ["^Попытка\\s+варп-глушения:\\s+источник\\s+вы,\\s+цель\\s+(.+?)$","to","scram","out"],
        ["^Попытка\\s+варп-подавления:\\s+источник\\s+вы,\\s+цель\\s+(.+?)$","to","point","out"],
        ["^Попытка\\s+варп-глушения:\\s+источник\\s+(.+?),\\s+цель\\s+(.+?)$","from,to","scram","x"],
        ["^Попытка\\s+варп-подавления:\\s+источник\\s+(.+?),\\s+цель\\s+(.+?)$","from,to","point","x"]],
      jam: [["^Вы\\s+под\\s+действием\\s+помех\\s+сопровождению\\s+целей\\s+от\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^Сопровождение\\s+целей\\s+(.+)\\s+приостановлено\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^Осуществляется\\s+прыжок\\s+из\\s+(.+?)\\s+в\\s+(.+?)$","gate,sys","jump"], ["^Выход\\s+из\\s+дока\\s+(.+?)\\s+в\\s+звездную\\s+систему\\s+(.+?)\\.$","station,sys","undock"]]
    },
    ja: {
      head: ["傍聴者", "セッション開始"],
      q: ["大破", "中破", "小破", "直撃", "軽微", "擦過"],
      rc: [
        ["^#NGJ\\s+攻撃者:\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+エネルギーニュートラライズ$","n,who,mod","neut","",""],
        ["^#NGJ\\s+リモートエネルギートランスファー\\s+発信源:(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#NGJ\\s+リモートエネルギートランスファー\\s+対象:(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","out"],
        ["^#NGJ\\s+エネルギーニュートラライズ\\s+対象:(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N\\s+リモートシールドブースト\\s+発信源:(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#NGJ\\s+エネルギードレイン\\s+攻撃者:(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+リモートシールドブースト\\s+対象:(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+リモートアーマーリペア\\s+発信源:(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#NGJ\\s+エネルギードレイン\\s+対象:(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+リモートアーマーリペア\\s+対象:(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#Nリモートアーマーリペアを(.+)\\s+-\\s+(.+?)から受けました$","n,who,mod","rep","armor","in"],
        ["^#Nリモートシールドブーストを(.+)\\s+-\\s+(.+?)に与えました$","n,who,mod","rep","shield","out"],
        ["^#Nリモートシールドブーストを(.+)\\s+-\\s+(.+?)で受けました$","n,who,mod","rep","shield","in"],
        ["^#Nリモートアーマーリペアを(.+)\\s+-\\s+(.+?)に与えました$","n,who,mod","rep","armor","out"],
        ["^#Nリモート船体リペアを(.+)\\s+-\\s+(.+?)に与えました$","n,who,mod","rep","hull","out"],
        ["^#Nリモート船体リペアを(.+)\\s+-\\s+(.+?)で受けました$","n,who,mod","rep","hull","in"],
        ["^#NGJのエネルギーが解放されました(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""]],
      miss: [
        ["^(.+?)\\s+グループの攻撃は\\s+(.+)\\s+を完全に外れました[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^あなたの\\s+(.+?)\\s+は\\s+(.+)\\s+を完璧に外した[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)\\s+の\\s+(.+?)\\s+はあなたを完璧に外した[.。]?(?:\\s*-\\s*.*)?$","who,weapon","in"],
        ["^あなたの(.+?)グループの攻撃は(.+)を完全に外した[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)\\s+の攻撃はあなたを完璧に外した[.。]?(?:\\s*-\\s*.*)?$","who","in"],
        ["^あなたの(.+?)の攻撃は(.+)を完全に外した[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)の(.+?)の攻撃はあなたを完全に外した[.。]?(?:\\s*-\\s*.*)?$","who,weapon","in"],
        ["^(.+)の攻撃はあなたを完全に外した[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^ワープスクランブル\\s+発信源:\\s+(.+?)\\s+対象:あなた！$","from","scram","in"],
        ["^ワープ妨害\\s+発信源:\\s+(.+?)\\s+対象:あなた！$","from","point","in"],
        ["^ワープスクランブル\\s+発信源:\\s+あなた\\s+対象:(.+?)$","to","scram","out"],
        ["^ワープ妨害\\s+発信源:\\{?\\s+あなた\\s+対象:(.+?)$","to","point","out"],
        ["^ワープスクランブル\\s+発信源:\\s+(.+?)\\s+対象:(.+?)$","from,to","scram","x"],
        ["^ワープ妨害\\s+発信源:\\s+(.+?)\\s+対象:(.+?)$","from,to","point","x"]],
      jam: [["^あなたは\\s+ジャミングされています\\s+発信源:\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^(.+)\\s+ジャミング\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^(.+?)から(.+?)へジャンプ中$","gate,sys","jump"], ["^(.+?)\\s+から\\s+(.+?)\\s+へ出港$","station,sys","undock"]]
    },
    de: {
      head: ["Empfänger", "Sitzung gestartet"],
      q: ["Vernichtender Treffer", "Schwerer Treffer", "Einschlag", "Treffer", "Streifschuss ohne Schäden", "Leichter Streifschuss"],
      rc: [
        ["^#N\\s+GJ\\s+from\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Energie\\s+neutralisiert$","n,who,mod","neut","",""],
        ["^#N\\s+GJ\\s+von\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Energie\\s+neutralisiert$","n,who,mod","neut","",""],
        ["^#N\\s+GJ\\s+Fernenergie\\s+transferiert\\s+von\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#N\\s+GJ\\s+Fernenergie\\s+transferiert\\s+zu\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","out"],
        ["^#N\\s+Schildfernbooster\\s+aktiviert\\s+von\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+Schildfernbooster\\s+aktiviert\\s+zu\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+GJ\\s+Energie\\s+transferiert\\s+von\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+GJ\\s+Energie\\s+transferiert\\s+zu\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+Panzerungs-Fernreparatur\\s+von\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+Panzerungs-Fernreparatur\\s+zu\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+GJ\\s+Energie\\s+neutralisiert\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N\\s+Rumpf-Fernreparatur\\s+von\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","in"],
        ["^#N\\s+Rumpf-Fernreparatur\\s+zu\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","out"]],
      miss: [
        ["^Ihre\\s+(.+?)-Gruppe\\s+hat\\s+(.+)\\s+völlig\\s+verfehlt[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+?)\\s+von\\s+(.+)\\s+hat\\s+Sie\\s+völlig\\s+verfehlt[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^(.+?)\\s+von\\s+(.+)\\s+verfehlt\\s+Sie\\s+völlig[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^Ihr\\s+(.+?)\\s+hat\\s+(.+)\\s+völlig\\s+verfehlt[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+?)\\s+hat\\s+(.+)\\s+völlig\\s+verfehlt[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+)\\s+verfehlt\\s+Sie\\s+völlig[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^Warp-Unterbrechungsversuch\\s+von\\s+(.+?)\\s+gegen\\s+Sie!$","from","scram","in"],
        ["^Warp-Störversuch\\s+von\\s+(.+?)\\s+gegen\\s+Sie!$","from","point","in"],
        ["^Warp-Unterbrechungsversuch\\s+von\\s+Ihnen\\s+gegen\\s+(.+?)$","to","scram","out"],
        ["^Warp-Störversuch\\s+von\\s+Ihnen\\s+gegen\\s+(.+?)$","to","point","out"],
        ["^Warp-Unterbrechungsversuch\\s+von\\s+(.+?)\\s+gegen\\s+(.+?)$","from,to","scram","x"],
        ["^Warp-Störversuch\\s+von\\s+(.+?)\\s+gegen(.+?)$","from,to","point","x"]],
      jam: [["^Sie\\s+wurden\\s+gestört\\s+von\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^(.+)\\s+gestört\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^Springe\\s+von\\s+(.+?)\\s+nach\\s+(.+?)$","gate,sys","jump"], ["^Abdocken\\s+von\\s+(.+?)\\s+zum\\s+Sonnensystem\\s+(.+?)\\.$","station,sys","undock"]]
    },
    es: {
      head: ["Oyente", "Sesión iniciada"],
      q: ["Destruye", "Destroza", "Perfora", "Impacta", "Alcanza", "Roza"],
      rc: [
        ["^#N\\s+GJ\\s+de\\s+energía\\s+remota\\s+transferida\\s+desde\\s+(.+)\\s+—\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#N\\s+GJ\\s+de\\s+energía\\s+remota\\s+transferida\\s+a\\s+(.+)\\s+—\\s+(.+?)\\.$","n,who,mod","rep","cap","out"],
        ["^#N\\s+de\\s+escudo\\s+remoto\\s+potenciado\\s+por\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+de\\s+escudo\\s+remoto\\s+potenciado\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+GJ\\s+de\\s+energía\\s+absorbida\\s+desde\\s+(.+)\\s+—\\s+(.+?)\\.$","n,who,mod","nos","",""],
        ["^#N\\s+GJ\\s+de\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Energía\\s+neutralizada$","n,who,mod","neut","",""],
        ["^#N\\s+GJ\\s+de\\s+energía\\s+absorbida\\s+para\\s+(.+)\\s+—\\s+(.+?)\\.$","n,who,mod","nos","",""],
        ["^#N\\s+escudo\\s+remoto\\s+potenciado\\s+desde\\s+(.+)\\s+—\\s+(.+?)\\.$","n,who,mod","rep","shield","in"],
        ["^#N\\s+del\\s+casco\\s+remoto\\s+reparado\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","out"],
        ["^#N\\s+blindaje\\s+remoto\\s+reparado\\s+para\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+blindaje\\s+remoto\\s+reparado\\s+desde\\s+(.+)\\s+—\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+blindaje\\s+remoto\\s+reparado\\s+por\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+casco\\s+remoto\\s+reparado\\s+por\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","in"],
        ["^#N\\s+escudo\\s+remoto\\s+potenciado\\s+a\\s+(.+)\\s+—\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+blindaje\\s+remoto\\s+reparado\\s+a\\s+(.+)\\s+—\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+GJ:\\s+energía\\s+neutralizada\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""]],
      miss: [
        ["^Tu\\s+grupo\\s+de\\s+(.+?)\\s+no\\s+acierta\\s+en\\s+(.+)\\s+por\\s+mucho[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^Tu\\s+(.+?)\\s+no\\s+acierta\\s+en\\s+(.+)\\s+por\\s+mucho[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^Tu\\s+(.+?)\\s+no\\s+impacta\\s+en\\s+(.+)\\s+por\\s+mucho[.。]?(?:\\s*-\\s*.*)?$","weapon,who","out"],
        ["^(.+?),\\s+de\\s+(.+),\\s+falla\\s+por\\s+mucho[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^(.+?)\\s+de\\s+(.+)\\s+falla\\s+por\\s+mucho[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^(.+)\\s+falla\\s+por\\s+mucho[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^Intento\\s+de\\s+distorsión\\s+de\\s+warp\\s+de\\s+(.+?)\\s+a\\s+ti\\.$","from","scram","in"],
        ["^Intento\\s+de\\s+disrupción\\s+de\\s+warp\\s+por\\s+parte\\s+de\\s+(.+?)\\s+hacia\\s+ti\\.$","from","point","in"],
        ["^Intento\\s+de\\s+distorsión\\s+de\\s+warp\\s+de\\s+tu\\s+parte\\s+a\\s+(.+?)\\.$","to","scram","out"],
        ["^Intento\\s+de\\s+disrupción\\s+de\\s+warp\\s+por\\s+tu\\s+parte\\s+hacia\\s+(.+?)\\.$","to","point","out"],
        ["^Intento\\s+de\\s+distorsión\\s+de\\s+warp\\s+de\\s+(.+?)\\s+a\\s+(.+?)\\.$","from,to","scram","x"],
        ["^Intento\\s+de\\s+disrupción\\s+de\\s+warp\\s+por\\s+parte\\s+de\\s+(.+?)\\s+hacia\\s+(.+?)\\.$","from,to","point","x"]],
      jam: [["^Te\\s+ha\\s+neutralizado\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^Neutralizado:\\s+(.+)\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^Saltando\\s+de\\s+(.+?)\\s+a\\s+(.+?)$","gate,sys","jump"], ["^Desacoplando\\s+nave\\s+de\\s+(.+?)\\s+en\\s+dirección\\s+al\\s+sistema\\s+solar\\s+(.+?)\\.$","station,sys","undock"]]
    },
    fr: {
      head: ["Auditeur", "Session commencée"],
      q: ["Détruit", "Frappe", "Pénètre", "Touche", "Effleure", "Égratigne"],
      rc: [
        ["^#N\\s+boosters\\s+de\\s+boucliers\\s+transférés\\s+à\\s+distance\\s+par\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+points\\s+de\\s+boucliers\\s+transférés\\s+à\\s+distance\\s+par\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","in"],
        ["^#N\\s+boosters\\s+de\\s+boucliers\\s+transférés\\s+à\\s+distance\\s+à\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+points\\s+de\\s+boucliers\\s+transférés\\s+à\\s+distance\\s+à\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","shield","out"],
        ["^#N\\s+points\\s+de\\s+structure\\s+transférés\\s+à\\s+distance\\s+à\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","out"],
        ["^#N\\s+points\\s+de\\s+blindage\\s+transférés\\s+à\\s+distance\\s+à\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+points\\s+de\\s+structure\\s+réparés\\s+à\\s+distance\\s+par\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","hull","in"],
        ["^#N\\s+points\\s+de\\s+blindage\\s+réparés\\s+à\\s+distance\\s+par\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+blindages\\s+réparés\\s+à\\s+distance\\s+en\\s+faveur\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","out"],
        ["^#N\\s+GJ\\s+d'énergie\\s+neutralisée\\s+aux\\s+dépens\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N\\s+GJ\\s+d'énergie\\s+transférée\\s+à\\s+distance\\s+par\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","in"],
        ["^#N\\s+GJ\\s+d'énergie\\s+neutralisée\\s+en\\s+faveur\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","neut","",""],
        ["^#N\\s+GJ\\s+d'énergie\\s+siphonnée\\s+aux\\s+dépens\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+GJ\\s+d'énergie\\s+transférée\\s+à\\s+distance\\s+à\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","cap","out"],
        ["^#N\\s+GJ\\s+d'énergie\\s+siphonnée\\s+en\\s+faveur\\s+de\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","nos","",""],
        ["^#N\\s+GJ\\s+depuis\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Energie\\s+neutralisée$","n,who,mod","neut","",""],
        ["^#N\\s+blindages\\s+réparés\\s+à\\s+distance\\s+par\\s+(.+)\\s+-\\s+(.+?)$","n,who,mod","rep","armor","in"],
        ["^#N\\s+GJ\\s+from\\s+(.+)\\s+-\\s+(.+?)\\s+-\\s+Energie\\s+neutralisée$","n,who,mod","neut","",""]],
      miss: [
        ["^L'arme\\s+(.+?)\\s+appartenant\\s+à\\s+(.+)\\s+vous\\s+a\\s+complètement\\s+(?:manqué|manquée)[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^L'arme\\s+(.+?)\\s+appartenant\\s+à\\s+(.+)\\s+vous\\s+a\\s+complètement\\s+manqué[.。]?(?:\\s*-\\s*.*)?$","weapon,who","in"],
        ["^Votre\\s+groupe\\s+de\\s+(.+?)\\s+a\\s+complètement\\s+manqué\\s+(.+?)[.。]?(?:\\s+-\\s+.*)?$","weapon,who","out"],
        ["^Votre\\s+groupe\\s+(.+?)\\s+a\\s+complètement\\s+manqué\\s+(.+?)[.。]?(?:\\s+-\\s+.*)?$","weapon,who","out"],
        ["^Votre\\s+(.+?)\\s+a\\s+complètement\\s+manqué\\s+(.+?)[.。]?(?:\\s+-\\s+.*)?$","weapon,who","out"],
        ["^(.+)\\s+vous\\s+a\\s+complètement\\s+manqué[.。]?(?:\\s*-\\s*.*)?$","who","in"]],
      ewar: [
        ["^Tentative\\s+d'inhibition\\s+de\\s+warp\\s+par\\s+(.+?)\\s+contre\\s+vous\\s+!$","from","scram","in"],
        ["^Tentative\\s+de\\s+perturbation\\s+de\\s+warp\\s+par\\s+(.+?)\\s+contre\\s+vous\\s+!$","from","point","in"],
        ["^Tentative\\s+d'inhibition\\s+de\\s+warp\\s+par\\s+vous\\s+contre\\s+(.+?)$","to","scram","out"],
        ["^Tentative\\s+de\\s+perturbation\\s+de\\s+warp\\s+par\\s+vous\\s+contre\\s+(.+?)$","to","point","out"],
        ["^Tentative\\s+d'inhibition\\s+de\\s+warp\\s+par\\s+(.+?)\\s+contre\\s+(.+?)$","from,to","scram","x"],
        ["^Tentative\\s+de\\s+perturbation\\s+de\\s+warp\\s+par\\s+(.+?)\\s+contre\\s+(.+?)$","from,to","point","x"]],
      jam: [["^Votre\\s+signal\\s+est\\s+brouillé\\s+par\\s+(.+)\\s+-\\s+(.+?)$","who,mod","in"], ["^(.+)\\s+brouillé\\(s\\)\\s+-\\s+(.+?)$","who,mod","out"]],
      move: [["^Saute\\s+de\\s+(.+?)\\s+à\\s+(.+?)$","gate,sys","jump"], ["^Part\\s+de\\s+(.+?)\\s+pour\\s+rejoindre\\s+le\\s+système\\s+solaire\\s+(.+?)\\.$","station,sys","undock"]]
    }
  };

  var ORDER = ['en', 'ko', 'ru', 'ja', 'de', 'es', 'fr'];
  // a list by a name out of a log: a pilot may be called "constructor"
  function dict() { return Object.create(null); }
  var QWORD = dict();
  ORDER.forEach(function (l) { LANG[l].q.forEach(function (w, i) { QWORD[w.toLowerCase()] = i; }); });

  var built = {};
  function rx(rows, extra) {
    return rows.map(function (r) {
      var o = { re: new RegExp(r[0].replace('#N', NUM)), g: r[1].split(',') };
      extra(o, r);
      return o;
    });
  }
  function table(l) {
    if (built[l]) return built[l];
    var L = LANG[l];
    return (built[l] = {
      rc: rx(L.rc, function (o, r) { o.kind = r[2]; o.layer = r[3]; o.dir = r[4]; }),
      miss: rx(L.miss, function (o, r) { o.dir = r[2]; }),
      ewar: rx(L.ewar, function (o, r) { o.fx = r[2] === 'scram' ? 'scram' : 'point'; o.dir = r[3]; }),
      jam: rx(L.jam, function (o, r) { o.dir = r[2]; }),
      move: rx(L.move, function (o, r) { o.how = r[2]; })
    });
  }
  function groups(o, m) {
    var g = {};
    for (var i = 0; i < o.g.length; i++) g[o.g[i]] = (m[i + 1] || '').trim();
    return g;
  }
  function first(list, text) {
    for (var i = 0; i < list.length; i++) { var m = list[i].re.exec(text); if (m) return { o: list[i], g: groups(list[i], m) }; }
    return null;
  }

  var ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
  /* markup -> the text the client shows; <localized hint="EN">SHOWN*</localized> keeps the shown name */
  function plain(s) {
    return String(s)
      .replace(/<localized\b[^>]*>([^<*]*)\*/gi, '$1')
      .replace(/<localized\b[^>]*>([^<]*?)<\/localized>/gi, '$1')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/&(amp|lt|gt|quot|apos|#39);/g, function (_, e) { return ENT[e]; })
      .replace(/\s+/g, ' ')
      .trim();
  }
  /* newer clients write a pilot as "(Ship)▶Name CORP[ALLIANCE]" in coloured pieces; make it "Name[CORP](Ship)" like damage lines */
  var STYLED = /<font size=\d+>\s*<color=0x[0-9a-f]{8}>\s*\(([\s\S]*?)\)\s*<\/color>\s*<\/font>\s*▶\s*<font size=\d+>\s*<color=0x[0-9a-f]{8}>\s*<b>([\s\S]*?)<\/b>\s*<\/color>\s*<\/font>(?:\s*<color=0x[0-9a-f]{8}>\s*([^<]*?)\s*<\/color>)?(?:\s*<color=0x[0-9a-f]{8}>\s*\[([^<\]]*)\]\s*<\/color>)?/gi;
  function styled(body) {
    return body.indexOf('▶') < 0 ? body : body.replace(STYLED, function (_, ship, name, corp) {
      return plain(name) + '[' + plain(corp || '') + '](' + plain(ship) + ')';
    });
  }
  function digits(s) { return Number(String(s).replace(/[^\d]/g, '') || 0); }

  var LINE = /^\[\s*(\d{4})\.(\d{2})\.(\d{2}) (\d{2}):(\d{2}):(\d{2})\s*\]\s*\(([^)]*)\)\s?(.*)$/;
  var LEAD = /^\s*<color=(0x[0-9a-f]{8})>\s*<b>([\s\S]*?)<\/b>/i;
  var NAME = /<b>\s*<color=0xffffffff>([\s\S]*?)<\/b>/i;
  var AMOUNT = /^[+-]?\s*\d[\d.,\s']*(?:GJ|ГДж)?\s*:?$/i;

  /* " - A - B" or "에게 입힘 - A - B" -> ["A", "B"] */
  function tail(s) {
    var p = (' ' + s).split(' - ');
    p.shift();
    return p.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function colored(t, body, tabs) {
    var lead = LEAD.exec(body);
    if (!lead) return null;
    var color = lead[1].toLowerCase(), amount = plain(lead[2]);
    if (!AMOUNT.test(amount)) return null;   // bold text that is not a number ("Warp scramble attempt")
    if (color === OUT_DMG || color === IN_DMG) {
      var rest = body.slice(lead[0].length), nm = NAME.exec(rest);
      if (!nm) return null;
      var parts = tail(plain(rest.slice(nm.index + nm[0].length))), qt = parts.length ? parts.pop() : '';
      var q = QWORD[qt.toLowerCase()];
      return { k: 'dmg', t: t, dir: color === OUT_DMG ? 'out' : 'in', n: digits(amount), who: plain(nm[1]),
        w: parts.length ? parts.join(' - ') : '', q: q == null ? -1 : q };
    }
    var text = plain(body);
    for (var i = 0; i < tabs.length; i++) {
      var hit = first(tabs[i].rc, text);
      if (!hit) continue;
      var o = hit.o, g = hit.g;
      if (o.kind === 'rep') return { k: 'rep', t: t, dir: o.dir, n: digits(g.n), who: g.who, w: g.mod, layer: o.layer };
      if (!digits(g.n)) return null;
      return { k: 'cap', t: t, dir: color === CAP_IN ? 'in' : 'out', n: digits(g.n), who: g.who, w: g.mod, fx: o.kind };
    }
    return null;
  }

  function combat(t, text, tabs) {
    for (var i = 0; i < tabs.length; i++) {
      var T = tabs[i], h;
      if ((h = first(T.miss, text))) return { k: 'dmg', t: t, dir: h.o.dir, n: 0, who: h.g.who, w: h.g.weapon || '', q: MISS };
      if ((h = first(T.ewar, text))) {
        if (h.o.dir === 'x') return { k: 'ewar', t: t, dir: 'x', from: h.g.from, to: h.g.to, fx: h.o.fx };   // between two others
        return { k: 'ewar', t: t, dir: h.o.dir, who: h.o.dir === 'in' ? h.g.from : h.g.to, fx: h.o.fx };
      }
      if ((h = first(T.jam, text))) return { k: 'ewar', t: t, dir: h.o.dir, who: h.g.who, fx: 'jam', w: h.g.mod };
    }
    return null;
  }

  /* one line -> event, or null; tabs: compiled language tables, the log's own language first */
  function parseLine(line, tabs) {
    var m = LINE.exec(String(line).replace(/\r$/, ''));
    if (!m) return null;
    tabs = tabs || ORDER.map(table);
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), ch = m[7].trim().toLowerCase(), body = m[8];
    body = styled(body);
    var ev = colored(t, body, tabs);
    if (ev) return ev;
    var text = plain(body);
    if (ch === 'combat') return combat(t, text, tabs);
    for (var i = 0; i < tabs.length; i++) {
      var h = first(tabs[i].move, text);
      if (h) return { k: 'move', t: t, sys: h.g.sys, how: h.o.how, from: h.g.gate || h.g.station || '' };
    }
    return null;
  }

  /* "20261205_120000_2112345678.txt" -> character id and when the file was opened (UTC) */
  function parseFileName(name) {
    var m = /(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(?:_(\d+))?\.txt$/i.exec(String(name || ''));
    return m ? { char: m[7] || '', opened: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) } : { char: '', opened: 0 };
  }

  /* bytes -> text; game logs are UTF-8, chat logs UTF-16 with a BOM */
  function decode(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var utf16 = b.length >= 2 && b[0] === 0xff && b[1] === 0xfe;
    return new TextDecoder(utf16 ? 'utf-16le' : 'utf-8').decode(b).replace(/^﻿/, '');
  }

  /* whole file -> {listener, started, lang, events}; header:
       Gamelog / Listener: NAME / Session Started: 2026.12.05 12:00:00 (words in the client's language) */
  function parse(text, name) {
    var lines = String(text).split('\n'), out = { listener: '', started: 0, lang: '', events: [], file: name || '' };
    for (var i = 0; i < Math.min(lines.length, 12); i++) {
      var kv = /^\s*([^:[\]]+?)\s*:\s*(.+?)\s*$/.exec(lines[i]);
      if (!kv) continue;
      var key = kv[1].trim();
      ORDER.forEach(function (l) {
        if (key === LANG[l].head[0]) { out.lang = out.lang || l; out.listener = out.listener || kv[2]; }
        if (key === LANG[l].head[1]) {
          var d = /^(\d{4})\.(\d{2})\.(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(kv[2]);
          if (d) { out.lang = out.lang || l; out.started = Date.UTC(+d[1], +d[2] - 1, +d[3], +d[4], +d[5], +d[6]); }
        }
      });
    }
    var tabs = (out.lang ? [out.lang] : ORDER).map(table);   // one session, one client language
    for (var j = 0; j < lines.length; j++) {
      if (lines[j].charAt(0) !== '[') continue;
      var ev = parseLine(lines[j], tabs);
      if (ev) out.events.push(ev);
    }
    var fn = parseFileName(name);
    if (!out.started) out.started = fn.opened || (out.events[0] ? out.events[0].t : 0);
    out.charId = +fn.char || 0;   // the file name ends with the listener's character ID
    return out;
  }

  /* "Pilot[TICK](Ship)" -> parts. NPCs usually have no brackets, but the newer "(Ship)▶Name" pieces give
     some NPCs brackets too, so a pilot also needs a corp ticker, a name that isn't the ship's (drones,
     rogue drones) and a name that isn't a known NPC kind. */
  var NPC_NAME = /^(?:rampant|infesting|dismantler|strain|elite strain|sentient|rogue drone|hive)\s|rogue drone|램펀트|인페스팅|디스맨틀러|로그 드론|로그드론/i;
  function bare(s) { return String(s || '').replace(/\*+\s*$/, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function isNpcName(name, ship) { return NPC_NAME.test(name) || (!!ship && bare(name) === bare(ship)); }
  function who(s) {
    var m = /^(.*)\[([^\[\]]*)\]\s*\(([^()]*)\)\s*$/.exec(s || '');
    if (!m) return { name: s || '?', tick: '', ship: '', player: false };
    var name = m[1].trim(), tick = m[2].trim(), ship = m[3].trim();
    return { name: name, tick: tick, ship: ship, player: !!tick && !isNpcName(name, ship) };
  }
  /* names ESI doesn't know as characters are NPCs: fights' and battles' foes become non-players.
     chars: {lowercased name: 1} from a lookup that worked; names: the names that were asked about. */
  function demote(fights, battles, chars, names) {
    var asked = dict();
    (names || []).forEach(function (n) { asked[String(n).toLowerCase()] = 1; });
    function fix(x) { var k = String(x.name).toLowerCase(); if (x.player && asked[k] && !chars[k]) x.player = false; }
    (fights || []).forEach(function (f) {
      f.foes.forEach(fix);
      f.players = f.foes.filter(function (x) { return x.player && (x.dealt || x.taken || Object.keys(x.did).length || Object.keys(x.got).length); }).length;
    });
    (battles || []).forEach(function (b) { b.targets.forEach(fix); b.sources.forEach(fix); });
  }
  function playerNames(fights, battles) {
    var seen = dict(), out = [];
    function add(x) { var k = String(x.name).toLowerCase(); if (x.player && !seen[k]) { seen[k] = 1; out.push(x.name); } }
    (fights || []).forEach(function (f) { f.foes.forEach(add); });
    (battles || []).forEach(function (b) { b.targets.forEach(add); b.sources.forEach(add); });
    return out;
  }

  function layers() { return { shield: 0, armor: 0, hull: 0, cap: 0 }; }

  function summarize(evs, sys, listener) {
    var start = evs[0].t, end = evs[evs.length - 1].t, nb = Math.floor((end - start) / BIN) + 1, bins = [];
    for (var i = 0; i < nb; i++) bins.push([0, 0, 0, 0]);   // dealt, taken, repaired on me, repaired by me
    var f = { listener: listener, start: start, end: end, secs: Math.max(1, (end - start) / 1000 + 1), sys: sys,
      out: { dmg: 0, hits: 0, miss: 0, top: 0, q: [0, 0, 0, 0, 0, 0] }, in: { dmg: 0, hits: 0, miss: 0, top: 0, q: [0, 0, 0, 0, 0, 0] },
      reps: { in: layers(), out: layers() }, cap: { neutIn: 0, neutOut: 0, nosIn: 0, nosOut: 0 }, bins: bins,
      marks: [], events: evs };
    var foes = dict(), weapons = dict(), hostile = dict(), healers = dict(), patients = dict(), mates = dict(), marked = dict();
    function foe(s) {
      var p = who(s), key = p.player ? p.name : s;
      var x = foes[key] || (foes[key] = { name: p.name, tick: p.tick, ships: [], player: p.player, dealt: 0, taken: 0,
        hitsOut: 0, missOut: 0, hitsIn: 0, missIn: 0, did: {}, got: {}, first: 0, last: 0 });
      if (p.ship && x.ships.indexOf(p.ship) < 0) x.ships.push(p.ship);
      return x;
    }
    function mark(dir, fx, name, t) {
      var mk = dir + fx + name, prev = marked[mk];
      if (!prev || t - prev.end > MARK_GAP) f.marks.push(marked[mk] = { t: t, end: t, dir: dir, fx: fx, who: name });
      else prev.end = t;
    }
    evs.forEach(function (e) {
      var b = bins[Math.floor((e.t - start) / BIN)], side = f[e.dir];
      if (e.k === 'dmg') {
        var x = foe(e.who), hit = e.q !== MISS;
        side.dmg += e.n; side.top = Math.max(side.top, e.n);
        if (hit) { side.hits++; if (e.q >= 0) side.q[e.q]++; } else side.miss++;
        if (!x.first) x.first = e.t;
        x.last = e.t;
        b[e.dir === 'out' ? 0 : 1] += e.n;
        if (e.dir === 'out') {
          x.dealt += e.n; if (hit) x.hitsOut++; else x.missOut++;
          var w = e.w || '?', wp = weapons[w] || (weapons[w] = { name: w, dmg: 0, hits: 0, miss: 0, top: 0, q: [0, 0, 0, 0, 0, 0] });
          wp.dmg += e.n; wp.top = Math.max(wp.top, e.n);
          if (hit) { wp.hits++; if (e.q >= 0) wp.q[e.q]++; } else wp.miss++;
        } else {
          x.taken += e.n; if (hit) x.hitsIn++; else x.missIn++;
          if (e.w) { var h = hostile[e.w] || (hostile[e.w] = { name: e.w, dmg: 0, hits: 0 }); h.dmg += e.n; if (hit) h.hits++; }
        }
      } else if (e.k === 'rep') {
        f.reps[e.dir][e.layer] += e.n;
        if (e.layer !== 'cap') b[e.dir === 'in' ? 2 : 3] += e.n;
        var p = who(e.who);
        mates[p.name] = 1;
        if (e.dir === 'in') (healers[p.name] = healers[p.name] || { name: p.name, tick: p.tick, n: 0 }).n += e.n;
        else (patients[p.name] = patients[p.name] || { name: p.name, tick: p.tick, n: 0 }).n += e.n;
      } else if (e.k === 'cap') {
        f.cap[e.fx + (e.dir === 'in' ? 'In' : 'Out')] += e.n;
        var c = foe(e.who); (e.dir === 'in' ? c.did : c.got)[e.fx] = ((e.dir === 'in' ? c.did : c.got)[e.fx] || 0) + e.n;
        mark(e.dir, e.fx, c.name, e.t);
      } else if (e.k === 'ewar') {
        var y = foe(e.who); (e.dir === 'in' ? y.did : y.got)[e.fx] = ((e.dir === 'in' ? y.did : y.got)[e.fx] || 0) + 1;
        // one mark per kind, side and pilot until it lapses for a while (tackle repeats every cycle)
        mark(e.dir, e.fx, y.name, e.t);
      }
    });
    function sorted(m, by) { return Object.keys(m).map(function (k) { return m[k]; }).sort(by); }
    f.foes = sorted(foes, function (a, b) { return (b.dealt + b.taken) - (a.dealt + a.taken) || a.name.localeCompare(b.name); });
    f.weapons = sorted(weapons, function (a, b) { return b.dmg - a.dmg; });
    f.hostile = sorted(hostile, function (a, b) { return b.dmg - a.dmg; });
    f.healers = sorted(healers, function (a, b) { return b.n - a.n; });
    f.patients = sorted(patients, function (a, b) { return b.n - a.n; });
    f.mates = Object.keys(mates);   // pilots repairing or repaired by the listener: same side
    f.players = f.foes.filter(function (x) { return x.player && (x.dealt || x.taken || Object.keys(x.did).length || Object.keys(x.got).length); }).length;
    f.out.dps = f.out.dmg / f.secs; f.in.dps = f.in.dmg / f.secs;
    f.out.peak = Math.max.apply(null, bins.map(function (x) { return x[0]; })) / (BIN / 1000);
    f.in.peak = Math.max.apply(null, bins.map(function (x) { return x[1]; })) / (BIN / 1000);
    return f;
  }

  /* parsed log -> fights, newest first; a fight is a run of combat events with no lull of GAP or more.
     A run of remote repairs alone counts once it has a few cycles (logistics). */
  function fights(log) {
    var out = [], run = [], sys = '', runSys = '', last = -Infinity;   // sys: where the listener is now
    var entries = [], exits = [], entry, exit;
    function close() {
      var real = run.some(function (e) { return e.k !== 'rep'; }) || run.length >= 5;
      if (run.length && real) {
        var f = summarize(run, runSys, log.listener);
        f.charId = log.charId || 0; out.push(f);
        entries.push(entry); exits.push(exit);
      }
      run = [];
    }
    var seen = [], moves = [];   // seen: tackle between two others, kept beside the fight it falls in, never starts one
    log.events.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (e) {
      if (e.k === 'move') {
        if (e.how === 'jump' && sys && e.sys && sys.toLowerCase() !== e.sys.toLowerCase()) close();
        sys = e.sys || sys; moves.push(e); return;
      }
      if (e.dir === 'x') { seen.push(e); return; }
      if (e.t - last >= GAP) close();
      // Line order distinguishes the two sides of a jump in the same logged second.
      if (!run.length) { runSys = sys; entry = moves.length - 1; }
      exit = moves.length;
      run.push(e); last = e.t;
    });
    close();
    out.forEach(function (f, i) {
      f.seen = seen.filter(function (e) { return e.t >= f.start - SLACK / 2 && e.t <= f.end + SLACK / 2; });
      // the listener's own gate jump or undock just before the fight (how they came in) and just after it (how they left)
      var before = moves[entries[i]], after = moves[exits[i]];
      if (before && f.start - before.t <= MOVE_NEAR) f.arrive = { t: before.t, how: before.how, from: before.from, sys: before.sys };
      if (after && after.t - f.end <= MOVE_NEAR) f.leave = { t: after.t, how: after.how, sys: after.sys };
    });
    return out.reverse();
  }

  /* a pilot's name as other logs see it: "Name[TICK](Ship)" -> "Name" */
  function pilot(s) { return who(s).name; }

  /* fights from several characters' logs -> fleet battles, newest first. Two fights belong together when
     they are from different characters, overlap in time (SLACK either side), are in the same system (or one
     system is unknown) and either shot at a common opponent or repaired one another. The game logs carry no
     position, so "same grid" is read from these. A battle needs two characters or more.
     Battle: {start, end, secs, sys, pilots: [{name, fight, dealt, taken, repOut, repIn, hits, miss}],
       out, in: {dmg, peak}, bins: [[t, [dealt per pilot], [taken per pilot]]], targets, sources} */
  function fleet(list) {
    var fs = (list || []).filter(function (f) { return f && f.listener; });
    var up = fs.map(function (_, i) { return i; });
    function root(i) { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }
    var names = fs.map(function (f) {
      var o = dict();
      f.foes.forEach(function (x) { if (x.dealt || x.taken || Object.keys(x.did).length || Object.keys(x.got).length) o[x.name] = 1; });
      return o;
    });
    // corp tickers as other logs see each pilot: two listeners in one corp are friends even when smartbombs hit both
    var tick = dict();
    function note(s) { var p = who(s); if (p.tick && p.name) tick[p.name] = tick[p.name] || p.tick; }
    fs.forEach(function (f) {
      f.foes.forEach(function (x) { if (x.tick) tick[x.name] = tick[x.name] || x.tick; });
      f.healers.concat(f.patients).forEach(function (x) { if (x.tick) tick[x.name] = tick[x.name] || x.tick; });
      (f.seen || []).forEach(function (e) { note(e.from); note(e.to); });
    });
    function linked(a, b) {
      var A = fs[a], B = fs[b];
      if (A.listener === B.listener) return false;
      if (A.start - SLACK > B.end || B.start - SLACK > A.end) return false;
      if (A.sys && B.sys && A.sys.toLowerCase() !== B.sys.toLowerCase()) return false;
      if (A.mates.indexOf(B.listener) >= 0 || B.mates.indexOf(A.listener) >= 0) return true;
      var shared = 0, small = Math.max(1, Math.min(Object.keys(names[a]).length, Object.keys(names[b]).length));
      for (var k in names[a]) if (names[b][k] && k !== A.listener && k !== B.listener) shared++;
      if (!shared) return false;
      var same = tick[A.listener] && tick[A.listener] === tick[B.listener];
      if (same) return true;
      // they shot each other: still one fleet when they fought most of the same pilots (friendly fire, smartbombs)
      if (names[a][B.listener] || names[b][A.listener]) return shared >= 3 && shared >= small * 0.3;
      return true;
    }
    for (var a = 0; a < fs.length; a++) for (var b = a + 1; b < fs.length; b++) if (linked(a, b)) up[root(a)] = root(b);
    var groups = {};
    fs.forEach(function (f, i) { (groups[root(i)] = groups[root(i)] || []).push(f); });
    return Object.keys(groups).map(function (k) { return groups[k]; }).filter(function (g) {
      return g.map(function (f) { return f.listener; }).filter(function (x, i, arr) { return arr.indexOf(x) === i; }).length > 1;
    }).map(battle).sort(function (x, y) { return y.start - x.start; });
  }

  function battle(g) {
    var start = Infinity, end = -Infinity, sys = '';
    g.forEach(function (f) { start = Math.min(start, f.start); end = Math.max(end, f.end); sys = sys || f.sys; });
    var by = dict(), pilots = [], mates = dict();
    g.forEach(function (f) { mates[f.listener] = 1; });
    g.forEach(function (f) {   // one character may have two fights in the battle (a lull in between)
      var p = by[f.listener];
      if (!p) pilots.push(p = by[f.listener] = { name: f.listener, fights: [], dealt: 0, taken: 0, repOut: 0, repIn: 0, hits: 0, miss: 0 });
      p.fights.push(f);
      // Use the chart's opponents before sorting pilots into chart columns.
      f.events.forEach(function (e) {
        if (e.k !== 'dmg' || mates[pilot(e.who)]) return;
        if (e.dir === 'in') p.taken += e.n;
        else { p.dealt += e.n; if (e.q === MISS) p.miss++; else p.hits++; }
      });
      ['shield', 'armor', 'hull'].forEach(function (l) { p.repOut += f.reps.out[l]; p.repIn += f.reps.in[l]; });
    });
    pilots.sort(function (a, b) { return b.dealt - a.dealt || b.taken - a.taken || a.name.localeCompare(b.name); });
    var idx = dict();
    pilots.forEach(function (p, i) { idx[p.name] = i; });
    var nb = Math.floor((end - start) / BIN) + 1, bins = [], targets = dict(), sources = dict();
    for (var i = 0; i < nb; i++) bins.push([start + i * BIN, pilots.map(function () { return 0; }), pilots.map(function () { return 0; })]);
    function row(m, s) {
      var p = who(s), key = p.player ? p.name : s;
      var x = m[key] || (m[key] = { name: p.name, tick: p.tick, ships: [], player: p.player, n: 0, by: pilots.map(function () { return 0; }), first: 0, last: 0 });
      if (p.ship && x.ships.indexOf(p.ship) < 0) x.ships.push(p.ship);
      return x;
    }
    g.forEach(function (f) {
      var me = idx[f.listener];
      f.events.forEach(function (e) {
        if (e.k !== 'dmg') return;
        if (mates[pilot(e.who)]) return;   // a fleet mate in another's log (a stray shot or a duel inside the fleet)
        var b = bins[Math.floor((e.t - start) / BIN)], x = row(e.dir === 'out' ? targets : sources, e.who);
        b[e.dir === 'out' ? 1 : 2][me] += e.n;
        if (!e.n) return;
        x.n += e.n; x.by[me] += e.n;
        if (!x.first) x.first = e.t;
        x.last = e.t;
      });
    });
    function list(m) {
      return Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x.n > 0; })
        .map(function (x) { x.count = x.by.filter(Boolean).length; return x; })
        .sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name); });
    }
    var sum = function (a) { return a.reduce(function (s, v) { return s + v; }, 0); };
    var peak = function (k) { return Math.max.apply(null, bins.map(function (b) { return sum(b[k]); })) / (BIN / 1000); };
    var secs = Math.max(1, (end - start) / 1000 + 1);
    var dealt = sum(pilots.map(function (p) { return p.dealt; })), taken = sum(pilots.map(function (p) { return p.taken; }));
    var T = list(targets), S = list(sources), tk = tackle(g, pilots, T.concat(S));
    var charIds = g.map(function (f) { return f.charId; }).filter(function (x, k, a) { return x && a.indexOf(x) === k; });
    return { start: start, end: end, secs: secs, sys: sys, pilots: pilots, fights: g, bins: bins, targets: T, sources: S, charIds: charIds,
      tackle: tk.rows, held: tk.held,
      out: { dmg: dealt, dps: dealt / secs, peak: peak(1) }, in: { dmg: taken, dps: taken / secs, peak: peak(2) } };
  }

  /* who held whom: scrams and points from every log (each log also shows tackle between others), one row per
     tackler. Side: our pilots and the pilots they repaired; theirs are the pilots we traded damage with; anyone
     else by corporation ticker when only one side has it. held: {our pilot: first time tackled}. Rows: {name, tick, ships, side 'us'|'them', fx: {scram, point},
       on: [names], first, last} */
  function tackle(g, pilots, opp) {
    var ours = dict(), theirs = dict(), oursT = dict(), theirsT = dict();
    pilots.forEach(function (p) { ours[p.name] = 1; });
    g.forEach(function (f) { f.mates.forEach(function (n) { ours[n] = 1; }); });
    opp.forEach(function (x) { if (!ours[x.name]) theirs[x.name] = 1; if (x.tick) theirsT[x.tick] = 1; });
    var seen = dict(), rows = dict(), evs = [], held = dict();
    g.forEach(function (f) {
      f.events.concat(f.seen || []).forEach(function (e) {
        if (e.k !== 'ewar' || e.fx === 'jam') return;
        var from = e.dir === 'x' ? e.from : e.dir === 'in' ? e.who : f.listener, to = e.dir === 'x' ? e.to : e.dir === 'in' ? f.listener : e.who;
        var key = e.fx + '|' + pilot(from) + '|' + pilot(to) + '|' + e.t;
        if (seen[key]) return;
        seen[key] = 1;
        evs.push({ t: e.t, fx: e.fx, from: who(from), to: who(to) });
      });
    });
    evs.forEach(function (e) { if (ours[e.from.name] && e.from.tick) oursT[e.from.tick] = 1; if (ours[e.to.name] && e.to.tick) oursT[e.to.tick] = 1; });
    function side(p) {
      if (ours[p.name]) return 'us';
      if (theirs[p.name]) return 'them';
      if (p.tick && oursT[p.tick] && !theirsT[p.tick]) return 'us';
      if (p.tick && theirsT[p.tick] && !oursT[p.tick]) return 'them';
      return '';
    }
    evs.sort(function (a, b) { return a.t - b.t; }).forEach(function (e) {
      var a = side(e.from), b = side(e.to);
      if (!a || !b || a === b) return;
      if (b === 'us' && !held[e.to.name]) held[e.to.name] = e.t;
      var r = rows[e.from.name] || (rows[e.from.name] = { name: e.from.name, tick: e.from.tick, ships: [], side: a, fx: {}, on: [], first: e.t, last: e.t, n: 0 });
      if (e.from.ship && r.ships.indexOf(e.from.ship) < 0) r.ships.push(e.from.ship);
      r.fx[e.fx] = (r.fx[e.fx] || 0) + 1;
      if (r.on.indexOf(e.to.name) < 0) r.on.push(e.to.name);
      r.last = e.t; r.n++;
    });
    return { held: held, rows: Object.keys(rows).map(function (k) { return rows[k]; })
      .sort(function (a, b) { return b.on.length - a.on.length || b.n - a.n || a.first - b.first; }) };
  }

  /* What the logs say about a fight seen from one or more characters, for the fight report:
     ewar: neuts, nos, scrams, points and jams, one row per kind, source and target (dedupe across logs):
       {fx, from, to, n (cycles), gj (neut/nos), first, last}
     guns: per pilot the weapons the logs name: our characters' own modules from their outgoing hits, anyone else's
       from the incoming lines (a turret's module, or the missile's ammo): {name, tick, ship, side 'us'|'them'|'',
       w: [{name, dmg, hits, miss}], dmg}
     times: per pilot the first and last line that names them, and for a logged character how they came in or left
       (gate jump or undock, exact): {name, tick, ship, side, first, last, arrive, leave, logged}
     Webs, damps, disruptors, target painters and drone names on others are not written to the game log. */
  function detail(list) {
    var fs = (list || []).filter(function (f) { return f && f.events; });
    var ours = dict(), theirs = dict();
    fs.forEach(function (f) {
      ours[f.listener] = 1;
      (f.mates || []).forEach(function (n) { ours[n] = 1; });
    });
    fs.forEach(function (f) { (f.foes || []).forEach(function (x) { if (x.player && (x.dealt || x.taken) && !ours[x.name]) theirs[x.name] = 1; }); });
    function side(n) { return ours[n] ? 'us' : theirs[n] ? 'them' : ''; }
    var people = dict(), guns = dict(), ew = dict(), once = dict();
    function person(p, t) {
      if (!p || !p.player || !p.name) return null;
      var x = people[p.name] || (people[p.name] = { name: p.name, tick: p.tick, ship: '', first: t, last: t, logged: false });
      if (p.tick && !x.tick) x.tick = p.tick;
      if (p.ship && !x.ship) x.ship = p.ship;
      if (t < x.first) x.first = t;
      if (t > x.last) x.last = t;
      return x;
    }
    function self(f) { return { name: f.listener, player: true, tick: '', ship: '' }; }
    function gun(p, w, n, hit) {
      if (!p || !p.player || !w) return;
      var g = guns[p.name] || (guns[p.name] = { name: p.name, tick: p.tick, ship: p.ship, w: dict(), dmg: 0 });
      var x = g.w[w] || (g.w[w] = { name: w, dmg: 0, hits: 0, miss: 0 });
      x.dmg += n; g.dmg += n;
      if (hit) x.hits++; else x.miss++;
    }
    // counts: how often this log has the same line. Two neutralizers can take the same amount in one second
    function ewar(fx, from, to, t, n, counts) {
      if (!from.name || !to.name) return;
      var k = fx + '|' + from.name + '|' + to.name, r = ew[k] || (ew[k] = { fx: fx, from: from.name, to: to.name, fromTick: from.tick, toTick: to.tick, n: 0, gj: 0, first: t, last: t });
      var key = k + '|' + t + '|' + (n || 0);
      counts[key] = n ? (counts[key] || 0) + 1 : 1;
      if (counts[key] <= (once[key] || 0)) return;
      once[key] = counts[key];
      r.n++; r.gj += n || 0;
      if (t < r.first) r.first = t;
      if (t > r.last) r.last = t;
    }
    fs.forEach(function (f) {
      var me = person(self(f), f.start), counts = dict();
      me.logged = true;
      person(self(f), f.end);
      if (f.arrive && (!me.arrive || f.arrive.t < me.arrive.t)) me.arrive = f.arrive;
      if (f.leave && (!me.leave || f.leave.t > me.leave.t)) me.leave = f.leave;
      f.events.forEach(function (e) {
        if (!e.who) return;
        var p = who(e.who), o = p.player ? person(p, e.t) : null;
        if (e.k === 'dmg') {
          // Equal volleys can repeat in one second. Keep the largest count across overlapping copies.
          var key = JSON.stringify([f.listener, e.dir, e.t, e.who, e.w, e.n, e.q]);
          counts[key] = (counts[key] || 0) + 1;
          if (counts[key] <= (once[key] || 0)) return;
          once[key] = counts[key];
          if (e.dir === 'out') gun(self(f), e.w, e.n, e.q !== MISS);
          else if (o) gun(p, e.w, e.n, e.q !== MISS);
        } else if (e.k === 'cap' || e.k === 'ewar') {
          var me2 = { name: f.listener, tick: '' };
          if (e.dir === 'in') ewar(e.fx, p, me2, e.t, e.k === 'cap' ? e.n : 0, counts);
          else ewar(e.fx, me2, p, e.t, e.k === 'cap' ? e.n : 0, counts);
        }
      });
      (f.seen || []).forEach(function (e) {
        var a = who(e.from), b = who(e.to);
        person(a, e.t); person(b, e.t);
        ewar(e.fx, a, b, e.t, 0, counts);
      });
    });
    var vals = function (m) { return Object.keys(m).map(function (k) { return m[k]; }); };
    vals(ew).forEach(function (r) {   // whoever tackled or neuted one of ours, or was tackled by one of ours, is on the other side
      if (ours[r.to] && !ours[r.from]) theirs[r.from] = 1;
      if (ours[r.from] && !ours[r.to]) theirs[r.to] = 1;
    });
    var ewRows = vals(ew).map(function (r) { r.fromSide = side(r.from); r.toSide = side(r.to); return r; })
      .sort(function (a, b) { return a.first - b.first || a.from.localeCompare(b.from); });
    var gunRows = vals(guns).map(function (g) {
      g.side = side(g.name);
      if (people[g.name]) { g.tick = g.tick || people[g.name].tick; g.ship = g.ship || people[g.name].ship; }
      g.w = vals(g.w).sort(function (a, b) { return b.dmg - a.dmg || (b.hits + b.miss) - (a.hits + a.miss); });
      return g;
    }).sort(function (a, b) { return (a.side === 'us' ? 0 : 1) - (b.side === 'us' ? 0 : 1) || b.dmg - a.dmg || a.name.localeCompare(b.name); });
    var times = vals(people).map(function (x) { x.side = side(x.name); return x; })
      .sort(function (a, b) { return (a.arrive ? a.arrive.t : a.first) - (b.arrive ? b.arrive.t : b.first) || a.name.localeCompare(b.name); });
    var start = Infinity, end = -Infinity;
    fs.forEach(function (f) { start = Math.min(start, f.start); end = Math.max(end, f.end); });
    return { start: start, end: end, ewar: ewRows, guns: gunRows, times: times };
  }

  /* the ship each pilot flew, from every line that names them in these fights' logs: {name: ship} */
  function shipsOf(fights) {
    var out = dict();
    (fights || []).forEach(function (f) {
      (f.events || []).forEach(function (e) {
        if (!e.who) return;
        var p = who(e.who);
        if (p.player && p.ship && !out[p.name]) out[p.name] = p.ship;
      });
    });
    return out;
  }
  return { shipsOf: shipsOf, detail: detail, fleet: fleet, parse: parse, parseLine: parseLine, plain: plain, fights: fights, who: who, demote: demote, playerNames: playerNames, isNpcName: isNpcName, parseFileName: parseFileName,
    decode: decode, quality: function (l) { return (LANG[l] || LANG.en).q.slice(); }, LANGS: ORDER, GAP: GAP, BIN: BIN, MISS: MISS, SLACK: SLACK };
});
