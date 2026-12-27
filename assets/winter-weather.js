/* =========================================================================
   에어픽(AirPick) · 2027 신정·설 연휴 해외여행지 날씨·옷차림 체크
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickWinterWeather)과 화면 연결(WinterWeatherUI)을 나눕니다.
     계산은 tests/winter-weather.test.js 에서 검증합니다.
   · 기준(2026-12-27 정리): 각국 기상기관이 공표한 1991~2020년 기후평년값
     (30년 평균)을 도시별 1월·2월 값으로 정리한 참고값입니다. 실시간 예보·특보가
     아니라 평년 통계이므로 실제 여행 날짜의 날씨와 다를 수 있습니다.
       - 일본(도쿄·오사카·후쿠오카·삿포로·나하): 일본기상청(JMA) 1991~2020 평년값
       - 타이베이: 대만 중앙기상서(CWA) · 홍콩: 홍콩천문대(HKO)
       - 방콕: 태국 기상청 · 다낭·하노이: 베트남 기상수문총국 · 세부: 필리핀
         대기지구물리천문국(PAGASA) · 덴파사르(발리): 인도네시아 기상기후지구물리청(BMKG)
       - 싱가포르: 싱가포르 기상청(MSS) · 괌·호놀룰루: 미국 해양대기청(NOAA/NWS)
       - 시드니: 호주 기상청(BoM) · 파리: 프랑스 기상청(Météo-France) ·
         뉴욕: 미국 해양대기청(NOAA), 센트럴파크 관측소
       - 서울 비교값: 기상청 1991~2020 평년값
   · 값: high(평년 평균 최고기온 ℃) · low(평년 평균 최저기온 ℃) ·
     mm(월 평년 강수량 mm) · days(월 평년 강수일수 ≥1mm).
     괌·호놀룰루는 화씨·인치 원값을 섭씨·밀리미터로 환산(소수 첫째 자리 반올림)했습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-27';
  var SEOUL = { jan: { high: 2.1, low: -5.5, mm: 16.8, days: 3.3 }, feb: { high: 5.1, low: -3.2, mm: 28.2, days: 3.4 } };

  var MONTHS = [
    { id: 'jan', label: '1월 (신정 연휴 · 겨울 성수기)', short: '1월', other: 'feb', otherShort: '2월' },
    { id: 'feb', label: '2월 (설 연휴 2/6~9)', short: '2월', other: 'jan', otherShort: '1월' }
  ];

  /* region: japan | china | sea | resort | oceania | europe | america */
  var DESTINATIONS = [
    { id: 'tokyo', name: '도쿄', country: '일본', region: 'japan', regionLabel: '일본', aliases: '나리타 하네다 NRT HND',
      jan: { high: 9.8, low: 1.2, mm: 59.7, days: 5.3 }, feb: { high: 10.9, low: 2.1, mm: 56.5, days: 6.1 },
      note: '겨울 평년 강수일수가 5~6일로 적고 건조합니다. 낮 10℃ 안팎이지만 밤 1~2℃까지 내려가 얇은 패딩·목도리가 유용합니다.' },
    { id: 'osaka', name: '오사카', country: '일본', region: 'japan', regionLabel: '일본', aliases: '간사이 KIX 교토',
      jan: { high: 9.7, low: 3.0, mm: 47.0, days: 6.4 }, feb: { high: 10.5, low: 3.2, mm: 60.5, days: 7.3 },
      note: '도쿄보다 아침저녁 최저기온이 2℃가량 높습니다. 2월은 1월보다 비가 조금 늘어(60.5mm) 작은 우산을 챙기세요.' },
    { id: 'fukuoka', name: '후쿠오카', country: '일본', region: 'japan', regionLabel: '일본', aliases: '규슈 FUK',
      jan: { high: 10.2, low: 3.9, mm: 74.4, days: 11.0 }, feb: { high: 11.6, low: 4.4, mm: 69.8, days: 10.7 },
      note: '일본 4개 도시 중 비 오는 날이 가장 많습니다(월 11일 안팎). 접이식 우산과 미끄럽지 않은 신발을 챙기세요.' },
    { id: 'sapporo', name: '삿포로', country: '일본', region: 'japan', regionLabel: '일본', aliases: '홋카이도 CTS 눈축제',
      jan: { high: -0.4, low: -6.4, mm: 108.4, days: 22.1 }, feb: { high: 0.4, low: -6.2, mm: 91.9, days: 19.2 },
      note: '낮 0℃ 안팎·밤 -6℃의 한파와 폭설(1월 강수일수 22일). 방수 부츠·핫팩·목도리·장갑이 필수이고, 눈길 미끄럼에 대비하세요.' },
    { id: 'naha', name: '오키나와(나하)', country: '일본', region: 'japan', regionLabel: '일본', aliases: '나하 OKA 아열대',
      jan: { high: 19.8, low: 14.9, mm: 101.6, days: 12.2 }, feb: { high: 20.2, low: 15.1, mm: 114.5, days: 11.3 },
      note: '일본에서 가장 따뜻한 1~2월(낮 20℃·밤 15℃). 바다 바람이 불어 가벼운 겉옷이 필요하고 비도 자주 옵니다(월 100~115mm).' },
    { id: 'taipei', name: '타이베이', country: '대만', region: 'china', regionLabel: '중화권', aliases: '대만 TPE 지우펀',
      jan: { high: 19.4, low: 14.2, mm: 90.5, days: 13.5 }, feb: { high: 20.3, low: 14.4, mm: 143.2, days: 12.9 },
      note: '겨울 평균은 온화하지만 습기가 많고 2월 강수량이 143mm로 늘어납니다. 방수 겉옷·우산이 특히 유용합니다.' },
    { id: 'hongkong', name: '홍콩', country: '홍콩', region: 'china', regionLabel: '중화권', aliases: 'HKG 마카오',
      jan: { high: 18.7, low: 14.6, mm: 33.2, days: 5.7 }, feb: { high: 19.4, low: 15.3, mm: 38.9, days: 8.0 },
      note: '건조한 겨울로 비가 적지만(33~39mm) 2월은 흐린 날이 늘고 아침저녁 15℃ 안팎이라 얇은 겉옷이 필요합니다.' },
    { id: 'bangkok', name: '방콕', country: '태국', region: 'sea', regionLabel: '동남아', aliases: 'BKK 푸껫 치앙마이',
      jan: { high: 32.7, low: 23.4, mm: 23.6, days: 1.9 }, feb: { high: 33.7, low: 24.8, mm: 21.4, days: 1.9 },
      note: '11~2월이 건기 — 강수일수가 월 2일 정도로 적고 덥습니다. 자외선 차단·모자, 실내 냉방용 얇은 겉옷을 챙기세요.' },
    { id: 'danang', name: '다낭', country: '베트남', region: 'sea', regionLabel: '동남아', aliases: 'DAD 호이안 후에',
      jan: { high: 25.0, low: 19.3, mm: 81.9, days: 12.0 }, feb: { high: 26.2, low: 20.2, mm: 23.6, days: 5.6 },
      note: '1월은 우기 끝자락(81.9mm·12일)이라 비가 잦지만 2월엔 23.6mm·5.6일로 급감합니다. 설 연휴(2월)가 더 나은 시기입니다.' },
    { id: 'hanoi', name: '하노이', country: '베트남', region: 'sea', regionLabel: '동남아', aliases: 'HAN 하롱베이',
      jan: { high: 19.7, low: 14.1, mm: 19.8, days: 10.3 }, feb: { high: 20.1, low: 15.3, mm: 20.2, days: 12.4 },
      note: '1~2월 낮 20℃ 안팎이지만 아침저녁 14~15℃로 쌀쌀하고 비가 잦습니다(월 10~12일). 긴팔·가벼운 패딩·우산을 챙기세요.' },
    { id: 'cebu', name: '세부', country: '필리핀', region: 'sea', regionLabel: '동남아', aliases: 'CEB 막탄 보홀',
      jan: { high: 29.7, low: 24.0, mm: 135.1, days: 12.0 }, feb: { high: 30.0, low: 24.0, mm: 88.9, days: 9.0 },
      note: '1~2월 건기로 2월이 더 맑습니다(강수 88.9mm·9일). 낮 30℃·밤 24℃의 열대 날씨 — 자외선 차단과 방수 파우치를 챙기세요.' },
    { id: 'denpasar', name: '발리(덴파사르)', country: '인도네시아', region: 'sea', regionLabel: '동남아', aliases: 'DPS 발리 우붓',
      jan: { high: 30.9, low: 25.1, mm: 388.4, days: 18.8 }, feb: { high: 30.9, low: 25.0, mm: 298.7, days: 16.5 },
      note: '1~2월은 우기 한복판 — 월 강수량 300~390mm, 비 오는 날 17~19일. 우비·방수 신발·여분 양말과 일정 여유가 필요합니다.' },
    { id: 'singapore', name: '싱가포르', country: '싱가포르', region: 'sea', regionLabel: '동남아', aliases: 'SIN 창이',
      jan: { high: 30.6, low: 24.3, mm: 221.6, days: 13.0 }, feb: { high: 31.5, low: 24.6, mm: 105.1, days: 9.0 },
      note: '연중 여름(낮 31℃·밤 24℃). 1월은 221.6mm로 비가 많고 2월은 105.1mm로 줄어드니 2월 설 연휴가 상대적으로 편합니다.' },
    { id: 'guam', name: '괌', country: '미국(괌)', region: 'resort', regionLabel: '리조트', aliases: 'GUM 투몬 사이판 아가냐',
      jan: { high: 29.8, low: 23.9, mm: 135.6, days: 20.1 }, feb: { high: 29.8, low: 23.7, mm: 105.4, days: 18.0 },
      note: '1~5월이 건기지만 평년 강수일수가 18~20일로 짧은 소나기가 잦습니다. 우산·방수 가방과 자외선 차단을 챙기세요.' },
    { id: 'honolulu', name: '호놀룰루(하와이)', country: '미국(하와이)', region: 'resort', regionLabel: '리조트', aliases: 'HNL 오아후',
      jan: { high: 26.9, low: 19.3, mm: 46.7, days: 7.7 }, feb: { high: 26.9, low: 19.5, mm: 49.3, days: 7.6 },
      note: '건기로 비가 적습니다(47~49mm·월 8일). 낮 27℃·밤 19℃라 일몰 후 얇은 겉옷이 필요하고 자외선이 강합니다.' },
    { id: 'sydney', name: '시드니', country: '호주', region: 'oceania', regionLabel: '대양주', aliases: 'SYD 남반구 여름',
      jan: { high: 27.7, low: 20.0, mm: 80.7, days: 7.8 }, feb: { high: 27.1, low: 20.0, mm: 117.2, days: 8.6 },
      note: '남반구라 1~2월이 한여름입니다. 낮 27~28℃·밤 20℃, 자외선이 강하고 2월 비가 117mm로 늘어납니다.' },
    { id: 'paris', name: '파리', country: '프랑스', region: 'europe', regionLabel: '유럽', aliases: 'CDG 오를리 ORY',
      jan: { high: 8.2, low: 3.4, mm: 51.0, days: 10.9 }, feb: { high: 9.7, low: 3.5, mm: 45.0, days: 9.6 },
      note: '겨울 낮 8~10℃·밤 3℃로 해가 짧고 비가 잦습니다(월 10일 안팎). 방수 코트·따뜻한 니트·목도리를 챙기세요.' },
    { id: 'nyc', name: '뉴욕', country: '미국', region: 'america', regionLabel: '미주', aliases: 'JFK EWR NYC 맨해튼',
      jan: { high: 4.2, low: -2.3, mm: 92.5, days: 10.8 }, feb: { high: 5.7, low: -1.4, mm: 81.0, days: 10.0 },
      note: '한파와 눈·강풍이 있는 겨울 — 낮 4~6℃·밤 영하권. 방수 방한 부츠·패딩·장갑·모자를 갖추고 결항·지연에도 대비하세요.' }
  ];

  var DEFAULTS = { dest: 'tokyo', month: 'feb', days: 4 };

  var PRESETS = [
    { id: 'tokyo-seollal', label: '도쿄 · 설 연휴 2월 · 4일', dest: 'tokyo', month: 'feb', days: 4 },
    { id: 'sapporo-jan', label: '삿포로 · 1월 눈 여행 · 4일', dest: 'sapporo', month: 'jan', days: 4 },
    { id: 'danang-feb', label: '다낭 · 설 연휴 2월 · 5일', dest: 'danang', month: 'feb', days: 5 },
    { id: 'bali-jan', label: '발리 · 1월 우기 · 5일', dest: 'denpasar', month: 'jan', days: 5 },
    { id: 'guam-jan', label: '괌 · 신정 1월 · 4일', dest: 'guam', month: 'jan', days: 4 },
    { id: 'sydney-jan', label: '시드니 · 1월 한여름 · 6일', dest: 'sydney', month: 'jan', days: 6 }
  ];

  function destById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    return DESTINATIONS[0];
  }
  function monthById(id) {
    for (var i = 0; i < MONTHS.length; i++) if (MONTHS[i].id === id) return MONTHS[i];
    return MONTHS[1];
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function round1(n) { return Math.round(Number(n) * 10) / 10; }
  function meanOf(m) { return round1((m.high + m.low) / 2); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function tempText(n) { return (n > 0 ? '' : '') + round1(n) + '℃'; }
  function signedTemp(n) { var v = round1(n); return (v > 0 ? '+' : '') + v + '℃'; }
  function fmtMm(n) { return round1(n) + 'mm'; }

  /* 기온대별 옷차림 (평년 평균 최고기온 기준) */
  function outfitFor(high, low) {
    var diurnal = round1(high - low);
    var base;
    if (high < 3) base = '한파 대비 — 롱패딩·기모 내복·목도리·장갑·핫팩';
    else if (high < 10) base = '두꺼운 겨울 외투 — 패딩·코트·니트·목도리';
    else if (high < 15) base = '겨울 외투 — 패딩 조끼·재킷·긴팔·긴바지';
    else if (high < 20) base = '가벼운 겉옷 — 재킷·가디건·긴팔·긴바지';
    else if (high < 25) base = '얇은 겉옷 — 긴팔·셔츠·면바지';
    else if (high < 29) base = '반팔 위주 — 반팔·반바지·얇은 겉옷';
    else base = '여름옷 — 반팔·반바지·모자';
    if (diurnal >= 10) base += ' · 일교차 큼(겹쳐 입기)';
    return base;
  }

  /* 강수량·강수일수 기준 우산·방수 조언 */
  function rainFor(mm, days) {
    if (days >= 15 || mm >= 250) return '우비·방수 신발·여분 양말 — 비 오는 날이 많습니다';
    if (days >= 10 || mm >= 100) return '접이식 우산 필수 — 비 오는 날이 잦습니다';
    if (days >= 6 || mm >= 50) return '작은 우산 하나 — 소나기·눈 대비';
    return '우산은 가벼운 것으로 충분 — 비 적은 편';
  }

  function itemsFor(d, m) {
    var items = [];
    var mean = meanOf(m);
    if (m.high < 3) items.push('롱패딩', '핫팩', '방수 부츠', '보습제');
    else if (m.high < 10) items.push('패딩·코트', '목도리', '핫팩', '보습제');
    else if (m.high < 15) items.push('재킷', '긴팔', '긴바지');
    else if (m.high < 20) items.push('가디건', '긴팔', '얇은 겉옷');
    else if (m.high < 29) items.push('반팔', '얇은 겉옷', '선크림');
    else items.push('반팔', '선크림', '모자', '방수 파우치');
    if (m.days >= 10 || m.mm >= 100) items.push('우산·우비');
    if (m.high - m.low >= 10) items.push('겹쳐 입을 겉옷');
    if (mean >= 24) items.push('모기·벌레 기피제');
    return items;
  }

  function invalidResult(msg) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '여행지·월·일수를 확인하세요',
      desc: '여행지와 1월·2월 중 하나, 여행 일수(1~30일)를 골라 주세요.',
      numbers: [], rows: [], foot: ''
    };
  }

  function evaluate(input) {
    var raw = input || {};
    var dest = destById(raw.dest);
    var month = monthById(raw.month);
    var days = Math.round(Number(raw.days));
    if (!isFinite(days) || days < 1 || days > 30) return invalidResult('여행 일수는 1~30일 사이로 입력하세요');
    var m = dest[month.id];
    var o = dest[month.other];
    var s = SEOUL[month.id];
    var mean = meanOf(m);
    var seoulMean = meanOf(s);
    var diff = round1(mean - seoulMean);
    var diurnal = round1(m.high - m.low);
    var rainPerDay = m.days / 30;
    var rainTrip = round1(rainPerDay * days);
    var outfit = outfitFor(m.high, m.low);
    var rain = rainFor(m.mm, m.days);
    var items = itemsFor(dest, m);
    var otherMean = meanOf(o);
    var otherDiff = round1(otherMean - mean);
    var otherRainDiff = round1(o.mm - m.mm);

    var tone = 'info', status = 'ok';
    if (m.high < 3) { tone = 'warn'; status = 'cold'; }
    else if (m.days >= 15 || m.mm >= 250) { tone = 'warn'; status = 'rain'; }
    else if (m.high >= 25 && m.days <= 6) { tone = 'ok'; status = 'sun'; }
    else if (m.high >= 15 && m.days <= 8) { tone = 'ok'; status = 'mild'; }
    else if (m.days >= 10 || m.mm >= 100) { tone = 'warn'; status = 'wet'; }

    var badge = dest.name + ' · ' + month.short + ' — 낮 ' + tempText(m.high) + ' · 밤 ' + tempText(m.low);
    var headline = '평년 낮 ' + tempText(m.high) + ' / 밤 ' + tempText(m.low) + ' · 서울(' + month.short + ' ' + tempText(seoulMean) + ')보다 ' + signedTemp(diff);
    var desc = '평년 ' + month.short + ' 강수량 ' + fmtMm(m.mm) + '·강수일수 ' + m.days + '일. ' + dest.note;

    var numbers = [], rows = [];
    function pushNum(label, strong, em) { numbers.push({ label: label, strong: strong, em: em || '' }); }
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    pushNum('평년 평균 최고', tempText(m.high), month.short + ' 1991~2020 평년값');
    pushNum('평년 평균 최저', tempText(m.low), '일교차 ' + diurnal + '℃');
    pushNum('월 강수량', fmtMm(m.mm), '강수일수 ' + m.days + '일(≥1mm)');
    pushNum('서울 대비', signedTemp(diff), '서울 ' + month.short + ' 평균 ' + tempText(seoulMean));

    pushRow('평년 평균기온', tempText(mean), '낮·밤 평균 · 서울 ' + month.short + ' ' + tempText(seoulMean) + ' 대비 ' + signedTemp(diff));
    pushRow('옷차림', outfit, '평년 최고기온 ' + tempText(m.high) + ' 기준 · 일교차 ' + diurnal + '℃');
    pushRow('우산·방수', rain, '월 강수량 ' + fmtMm(m.mm) + ' · 강수일수 ' + m.days + '일');
    pushRow('챙길 것', items.join(' · '), '평년 기온·강수 기준 기본 준비물');
    pushRow('여행 ' + days + '일 기준', '비 오는 날 약 ' + rainTrip + '일', '평년 강수일수(' + m.days + '일/월)를 일수로 단순 비례한 참고값');
    pushRow(month.otherShort + '(다른 달) 비교', '낮 ' + tempText(o.high) + ' · 밤 ' + tempText(o.low) + ' · ' + fmtMm(o.mm), month.otherShort + ' 평균 ' + signedTemp(otherDiff) + (otherDiff > 0 ? ' 따뜻' : (otherDiff < 0 ? ' 선선' : ' 같음')) + ' · 강수량 ' + (otherRainDiff > 0 ? '+' : '') + round1(otherRainDiff) + 'mm');
    pushRow('지역·도시', dest.country + ' · ' + dest.regionLabel, dest.name + ' ' + month.short + ' 평년값');

    var foot = '기준일 ' + UPDATED + ' · 각국 기상기관이 공표한 1991~2020년 기후평년값(30년 평균)을 정리한 참고값입니다. 실시간 예보·특보가 아니므로 실제 여행 날짜의 날씨와 다를 수 있습니다. 출발 2~3일 전 기상청 날씨누리·항공사·공항 안내로 최신 예보와 결항·지연 여부를 확인하세요.';

    return {
      valid: true, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      destId: dest.id, destName: dest.name, monthId: month.id, days: days,
      high: m.high, low: m.low, mean: mean, mm: m.mm, rainDays: m.days, diurnal: diurnal,
      seoulMean: seoulMean, diff: diff, rainTrip: rainTrip, outfit: outfit, rain: rain, items: items,
      numbers: numbers, rows: rows, foot: foot
    };
  }

  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 겨울 해외여행 날씨·옷차림 체크 — 여행지와 달을 골라 주세요.\nairpick-kr.github.io/winter-weather.html';
    var lines = [];
    lines.push('[에어픽 겨울 해외여행 날씨·옷차림 체크]');
    lines.push('- 조건: ' + r.destName + ' · ' + monthById(r.monthId).short + ' · ' + r.days + '일');
    lines.push('- 판정: ' + r.badge);
    lines.push('- ' + r.headline);
    lines.push('- 옷차림: ' + r.outfit);
    lines.push('- 우산·방수: ' + r.rain);
    lines.push('- 챙길 것: ' + r.items.join(' · '));
    lines.push('airpick-kr.github.io/winter-weather.html');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="wdw__top wdw__top--' + r.tone + '">';
    html += '<span class="wdw__badge wdw__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="wdw__headline">' + esc(r.headline) + '</p>';
    html += '<p class="wdw__desc">' + esc(r.desc) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="wdw__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.rows && r.rows.length) {
      html += '<ul class="wdw__rows">';
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        html += '<li><span class="wdw__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.foot) html += '<p class="wdw__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = { dest: DEFAULTS.dest, month: DEFAULTS.month, days: DEFAULTS.days };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }
  function setStatus(msg) { var node = el('wdw-copy-status'); if (node) node.textContent = msg || ''; }

  function syncDom() {
    if (el('wdw-dest')) el('wdw-dest').value = uiState.dest;
    if (el('wdw-month')) el('wdw-month').value = uiState.month;
    if (el('wdw-days')) el('wdw-days').value = uiState.days;
  }
  function readForm() {
    return {
      dest: el('wdw-dest') ? el('wdw-dest').value : uiState.dest,
      month: el('wdw-month') ? el('wdw-month').value : uiState.month,
      days: el('wdw-days') ? el('wdw-days').value : uiState.days
    };
  }
  function update() {
    var raw = readForm();
    for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) uiState[k] = raw[k];
    var result = evaluate({ dest: uiState.dest, month: uiState.month, days: uiState.days });
    lastResult = result;
    var box = el('wdw-result');
    if (box) box.innerHTML = resultHTML(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.dest = p.dest; uiState.month = p.month; uiState.days = p.days;
    presetApplied = true;
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) uiState[k] = DEFAULTS[k];
    presetApplied = false;
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '날씨·옷차림 체크 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 겨울 해외여행 날씨·옷차림 체크', text: text }, done);
    else copySummary();
  }
  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('wdw-form')) return;
    syncDom();
    ['wdw-dest', 'wdw-month', 'wdw-days'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });
    var presets = el('wdw-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-wdw-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-wdw-preset')));
      });
    }
    var form = el('wdw-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('wdw-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('wdw-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('wdw-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    if (!presetApplied) update();
  }

  g.AirPickWinterWeather = {
    UPDATED: UPDATED,
    SEOUL: SEOUL,
    MONTHS: MONTHS,
    DESTINATIONS: DESTINATIONS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    destById: destById,
    monthById: monthById,
    presetById: presetById,
    meanOf: meanOf,
    outfitFor: outfitFor,
    rainFor: rainFor,
    itemsFor: itemsFor,
    round1: round1,
    esc: esc,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.WinterWeatherUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
