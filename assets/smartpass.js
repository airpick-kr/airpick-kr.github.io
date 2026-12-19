/* =========================================================================
   에어픽(AirPick) · 스마트패스 · 자동출입국심사(SES) · 출국 우대(패스트트랙) 가이드
   -------------------------------------------------------------------------
   · 순수 로직(SmartPass)과 화면 연결(SmartPassUI)을 나눠 둡니다.
     계산 로직은 tests/smartpass.test.js 에서 검증합니다.
   · 기준(2026-12-19 확인)
       - 인천국제공항공사 「스마트패스」 (airport.kr/ap_ko/888, 889)
           만 7세 이상(만 14세 미만은 법정대리인 동의), 무료
           안면정보(ID) 1회 등록 5년, 여권 재발급 시 재등록
           탑승권은 출국 때마다 등록(참여 8개 항공사 자동 등록)
           2026-05-28부터 전용 출국장 5곳: T1 2번 서편(2B)·5번 동편(5A), T2 1D·2C·2D
           법무부 자동출입국심사(SES)와 별개 — 출국심사는 따로 거침
       - 인천국제공항공사 「자동출입국심사」 (airport.kr/ap_ko/910),
         법무부 출입국·외국인정책본부 (immigration.go.kr)
           국민: 주민등록증 소지자는 사전등록 없이 이용(발급 30년 경과 시 등록 권장)
                 주민등록증 미소지: 만 14세 이상 사전등록, 만 7~14세 미만 법정대리인 동반 등록
           외국인: 단기체류(만 17세 이상)는 출국심사장만 등록 없이 이용
                   등록외국인(등록증/거소신고증): 만 17세 이상 바로 이용,
                   만 14세 이상 사전등록, 만 7~14세 미만 법정대리인 동반 등록
       - 인천국제공항공사 「교통약자/다자녀 가구 출국 우대서비스」 (airport.kr/ap_ko/908)
           만 70세 이상, 만 7세 미만, 보행상 장애인, 임산부, 항공사 병약승객,
           법무부 출입국 우대카드 소지자, 만 19세 미만 3자녀 이상 다자녀 가구(부모 1인+자녀 1인 동반)
           동반 3명까지 · T1 2~5번 출국장 측문, T2 1번(1D)·2번(2A)
       - 인천국제공항공사 자주하는 질문: 탑승수속은 출발 3시간~2시간 30분 전부터,
         대체로 출발 3시간 전 도착 권장. 예상 혼잡도는 매일 17시에 D+2일 공개.
   ========================================================================= */
(function (g) {
  'use strict';

  var RULES = {
    intlCheckedMin: 180,
    intlCarryMin: 150,
    domesticCheckedMin: 60,
    domesticCarryMin: 45,
    peakExtraMin: 30,
    domesticPeakExtraMin: 15,
    morningPeak: [6, 7, 8],
    eveningPeak: [17, 18],
    checkinDeadlineMin: 60,
    gateArriveMin: 30,
    gateDeadlineMin: 10
  };

  /* 출발 시간대별 혼잡 참고 — 인천공항 예상 혼잡도(시간대별 출국 승객 예고)에서
     출국 승객이 몰리는 구간. 정확한 그날 혼잡은 공항공사 조회로 확인합니다. */
  var PEAK_BANDS = [
    { id: 'morning', label: '아침 피크 06~09시', from: 6, to: 9 },
    { id: 'evening', label: '저녁 피크 17~19시', from: 17, to: 19 }
  ];

  var AGE_GROUPS = [
    { id: 'under7', label: '만 7세 미만', age: 5 },
    { id: '7to13', label: '만 7~13세', age: 10 },
    { id: '14to16', label: '만 14~16세', age: 15 },
    { id: '17to69', label: '만 17~69세', age: 30 },
    { id: '70plus', label: '만 70세 이상', age: 75 }
  ];

  var WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }

  function parseTime(text) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(text || '').trim());
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var mi = parseInt(m[2], 10);
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return h * 60 + mi;
  }

  function formatTime(totalMinutes) {
    var m = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60);
    var mi = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
  }

  function formatDuration(minutes) {
    var m = Math.max(0, Math.round(minutes));
    var h = Math.floor(m / 60);
    var mi = m % 60;
    if (h && mi) return h + '시간 ' + mi + '분';
    if (h) return h + '시간';
    return mi + '분';
  }

  function isPeakHour(hour) {
    return RULES.morningPeak.indexOf(hour) >= 0 || RULES.eveningPeak.indexOf(hour) >= 0;
  }

  /**
   * 출발 시각과 조건으로 공항 도착 권장 시각을 계산합니다.
   * @param {Object} input
   *   departTime {string} 'HH:MM'
   *   line       {'intl'|'dom'} 국제선/국내선
   *   season     {'normal'|'peak'} 평시/성수기·연휴
   *   bags       {'checked'|'carry'} 위탁 수하물 유무(기내 수하물만이면 온라인 체크인 전제)
   */
  function recommendArrival(input) {
    input = input || {};
    var departMin = parseTime(input.departTime);
    var line = input.line === 'dom' ? 'dom' : 'intl';
    var season = input.season === 'peak' ? 'peak' : 'normal';
    var bags = input.bags === 'carry' ? 'carry' : 'checked';

    if (departMin === null) {
      return {
        ok: false,
        minutesBefore: 0,
        arriveBy: '',
        departTime: '',
        previousDay: false,
        reasons: ['출발 시각을 24시간 형식(예: 09:30)으로 넣으면 권장 도착 시각을 계산합니다.']
      };
    }

    var hour = Math.floor(departMin / 60);
    var base = line === 'dom'
      ? (bags === 'carry' ? RULES.domesticCarryMin : RULES.domesticCheckedMin)
      : (bags === 'carry' ? RULES.intlCarryMin : RULES.intlCheckedMin);

    var reasons = [];
    if (line === 'dom') {
      reasons.push(bags === 'carry'
        ? '국내선 · 기내 수하물만: 출발 45분 전'
        : '국내선 · 위탁 수하물 있음: 출발 1시간 전');
    } else {
      reasons.push(bags === 'carry'
        ? '국제선 · 기내 수하물만(온라인 체크인 완료): 출발 2시간 30분 전'
        : '국제선 · 위탁 수하물 있음: 출발 3시간 전(공항공사 권장)');
    }

    var peakHour = isPeakHour(hour);
    var extra = 0;
    if (peakHour) {
      extra += line === 'dom' ? RULES.domesticPeakExtraMin : RULES.peakExtraMin;
      reasons.push('출국 혼잡 시간대(06~09시·17~19시): +' +
        formatDuration(line === 'dom' ? RULES.domesticPeakExtraMin : RULES.peakExtraMin));
    }
    if (season === 'peak') {
      extra += line === 'dom' ? RULES.domesticPeakExtraMin : RULES.peakExtraMin;
      reasons.push('성수기·연휴·명절 여유: +' +
        formatDuration(line === 'dom' ? RULES.domesticPeakExtraMin : RULES.peakExtraMin));
    }
    var minutesBefore = base + extra;
    var arriveAbs = departMin - minutesBefore;
    var previousDay = arriveAbs < 0;
    var arriveBy = formatTime(arriveAbs);
    if (previousDay) {
      reasons.push('도착 시각이 전날 밤이므로 첫차·막차와 심야 교통편을 확인하세요.');
    }

    return {
      ok: true,
      line: line,
      season: season,
      bags: bags,
      departTime: formatTime(departMin),
      departMinutes: departMin,
      peakHour: peakHour,
      minutesBefore: minutesBefore,
      arriveBy: arriveBy,
      previousDay: previousDay,
      checkinDeadline: formatTime(departMin - RULES.checkinDeadlineMin),
      gateArrive: formatTime(departMin - RULES.gateArriveMin),
      gateDeadline: formatTime(departMin - RULES.gateDeadlineMin),
      reasons: reasons
    };
  }

  /**
   * 나이·국적·증빙 유무로 스마트패스·자동출입국심사(SES)·출국 우대출구 이용 가능 여부를 판정합니다.
   * @param {Object} input
   *   age          {number} 만 나이
   *   nationality  {'kr'|'foreign'}
   *   residentCard {boolean} 국민은 주민등록증, 외국인은 외국인등록증·국내거소신고증 소지
   *   priority     {boolean} 임산부·보행상 장애인·3자녀 이상 다자녀 가구·출입국 우대카드 등
   */
  function checkEligibility(input) {
    input = input || {};
    var age = Math.max(0, toInt(input.age, 30));
    var nationality = input.nationality === 'foreign' ? 'foreign' : 'kr';
    var residentCard = !!input.residentCard;
    var priority = !!input.priority;

    var smartpass = {
      available: age >= 7,
      guardianConsent: age >= 7 && age < 14,
      label: age >= 7 ? (age < 14 ? '가능 · 법정대리인 동의 필요' : '가능') : '만 7세 이상만 등록 가능',
      note: '여권·안면정보·탑승권을 등록하면 전용 출국장에서 여권·탑승권 없이 얼굴 인증으로 통과합니다. ' +
        '안면정보는 1회 등록 5년, 여권 재발급 시 재등록, 탑승권은 출국마다 등록합니다. 무료.'
    };

    var ses = { level: 'none', label: '이용할 수 없음', note: '' };
    if (nationality === 'kr') {
      if (residentCard) {
        ses = {
          level: 'now',
          label: '사전등록 없이 이용 가능',
          note: '주민등록증 소지자는 바로 SES 심사대를 쓸 수 있습니다. 주민등록증 발급 후 30년이 지났다면 사전등록을 권장합니다.'
        };
      } else if (age >= 14) {
        ses = {
          level: 'register',
          label: '사전등록 후 이용',
          note: '여권을 가지고 인천공항 T1(3층 H 카운터 맞은편, 07:00~18:00) 또는 T2(2층 정부종합행정센터, 07:00~18:00) 등록센터에서 지문·얼굴을 등록합니다.'
        };
      } else if (age >= 7) {
        ses = {
          level: 'register_guardian',
          label: '법정대리인 동반 사전등록 후 이용',
          note: '부모 신분증, 신청인의 상세 기본증명서·가족관계증명서를 준비해 법정대리인과 함께 등록해야 합니다.'
        };
      } else {
        ses = { level: 'none', label: '만 7세 이상부터 이용 가능', note: '유아는 일반 입국·출국 심사대를 이용합니다.' };
      }
    } else if (residentCard) {
      if (age >= 17) {
        ses = {
          level: 'now',
          label: '사전등록 없이 이용 가능',
          note: '외국인등록증 또는 국내거소신고증을 소지한 만 17세 이상은 바로 SES 심사대를 쓸 수 있습니다.'
        };
      } else if (age >= 14) {
        ses = {
          level: 'register',
          label: '사전등록 후 이용',
          note: '여권과 외국인등록증(또는 국내거소신고증)을 가지고 등록센터에서 사전등록합니다.'
        };
      } else if (age >= 7) {
        ses = {
          level: 'register_guardian',
          label: '법정대리인 동반 사전등록 후 이용',
          note: '법정대리인의 신분증과 관계를 입증하는 서류(출생증명서 등)를 준비해 함께 등록해야 합니다.'
        };
      } else {
        ses = { level: 'none', label: '만 7세 이상부터 이용 가능', note: '유아는 일반 입국·출국 심사대를 이용합니다.' };
      }
    } else if (age >= 17) {
      ses = {
        level: 'departure_only',
        label: '출국심사장만 사전등록 없이 이용',
        note: '단기체류 외국인은 출국할 때 출국심사장에서 등록 없이 이용할 수 있습니다. 입국은 일반 심사대를 이용합니다.'
      };
    } else {
      ses = {
        level: 'none',
        label: '사전등록 필요',
        note: '단기체류 외국인은 만 17세 이상부터 출국심사장에서 이용할 수 있습니다.'
      };
    }

    var priorityReasons = [];
    if (age >= 70) priorityReasons.push('만 70세 이상');
    if (age < 7) priorityReasons.push('만 7세 미만');
    if (priority) priorityReasons.push('임산부·보행상 장애인·3자녀 이상 다자녀·출입국 우대카드');
    var priorityExit = {
      available: priorityReasons.length > 0,
      label: priorityReasons.length ? '출국 우대출구 이용 가능' : '해당 없음',
      note: priorityReasons.length
        ? '동반 3명까지 함께 이용할 수 있습니다. T1은 2~5번 출국장 측문, T2는 1번(1D)·2번(2A) 출국장에 있습니다.'
        : '우대출구는 고령자(만 70세 이상), 유소아(만 7세 미만), 보행상 장애인, 임산부, 법무부 출입국 우대카드 소지자, 3자녀 이상 다자녀 가구가 이용합니다.',
      reasons: priorityReasons
    };

    return {
      age: age,
      nationality: nationality,
      smartpass: smartpass,
      ses: ses,
      priorityExit: priorityExit
    };
  }

  function ageFromGroup(id) {
    for (var i = 0; i < AGE_GROUPS.length; i++) {
      if (AGE_GROUPS[i].id === id) return AGE_GROUPS[i].age;
    }
    return 30;
  }

  var api = {
    RULES: RULES,
    PEAK_BANDS: PEAK_BANDS,
    AGE_GROUPS: AGE_GROUPS,
    parseTime: parseTime,
    formatTime: formatTime,
    formatDuration: formatDuration,
    isPeakHour: isPeakHour,
    recommendArrival: recommendArrival,
    checkEligibility: checkEligibility,
    ageFromGroup: ageFromGroup
  };
  g.SmartPass = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { line: 'intl', season: 'normal', bags: 'checked', nationality: 'kr' };

  function el(id) { return document.getElementById(id); }

  function renderChips(wrapId, attr, items, active) {
    var wrap = el(wrapId);
    if (!wrap) return;
    wrap.innerHTML = items.map(function (item) {
      var on = item.id === active;
      return '<button type="button" class="chip chip--filter' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + on + '" data-' + attr + '="' + item.id + '">' + item.label + '</button>';
    }).join('');
  }

  function renderArrival() {
    var box = el('sp-result');
    if (!box) return;
    var input = {
      departTime: el('sp-time') ? el('sp-time').value : '',
      line: state.line,
      season: state.season,
      bags: state.bags
    };
    var r = recommendArrival(input);
    if (!r.ok) {
      box.innerHTML = '<p class="result__empty">' + r.reasons[0] + '</p>';
      return;
    }
    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">권장 공항 도착 시각 · ' + (r.line === 'dom' ? '국내선' : '국제선') + '</p>';
    html += '<p class="result__big">' + r.arriveBy + '</p>';
    html += '<p class="result__sub">' + (r.previousDay ? '출발 전날 ' : '출발 ' + r.departTime + ' 기준 · ') +
      '최소 ' + formatDuration(r.minutesBefore) + ' 전 도착</p>';
    html += '<p class="result__pill result__pill--ok">' + r.departTime + ' 출발 → ' + r.arriveBy + '까지 도착</p>';
    html += '</div>';
    html += '<ul class="result__lines">';
    html += '<li><span>출발 시각</span><strong>' + r.departTime + '</strong></li>';
    html += '<li><span>공항 도착 권장</span><strong>' + r.arriveBy + '</strong></li>';
    html += '<li><span>체크인·수하물 마감(보수적)</span><strong>' + r.checkinDeadline + '</strong></li>';
    html += '<li><span>탑승구 도착 권장</span><strong>' + r.gateArrive + '</strong></li>';
    html += '<li><span>탑승구 마감</span><strong>' + r.gateDeadline + '</strong></li>';
    html += '</ul>';
    html += '<h3 class="result__title">적용 기준</h3><ul class="result__flags">';
    for (var i = 0; i < r.reasons.length; i++) {
      html += '<li class="flag ' + (i === 0 ? 'flag--ok' : 'flag--warn') + '">' + r.reasons[i] + '</li>';
    }
    html += '<li class="flag flag--info">스마트패스는 출국장 신분 확인만 줄여 주며 출국심사(SES)는 따로 거칩니다. 등록했더라도 도착 시각은 그대로 잡으세요.</li>';
    html += '<li class="flag flag--info">항공사 체크인 마감은 출발 50~60분 전, 탑승구 마감은 10~15분 전으로 항공사마다 다릅니다. 실제 편명·항공사 안내를 우선하세요.</li>';
    html += '</ul>';
    box.innerHTML = html;
  }

  function renderCheck() {
    var box = el('sp-check-result');
    if (!box) return;
    var ageId = el('sp-age') ? el('sp-age').value : '17to69';
    var result = checkEligibility({
      age: ageFromGroup(ageId),
      nationality: state.nationality,
      residentCard: el('sp-resident') ? el('sp-resident').checked : false,
      priority: el('sp-priority') ? el('sp-priority').checked : false
    });

    function row(title, badge, cls, note) {
      return '<div class="result__item sp-check__item">' +
        '<div class="result__item-head"><strong>' + title + '</strong>' +
        '<span class="result__badge ' + cls + '">' + badge + '</span></div>' +
        '<p class="result__item-meta">' + note + '</p></div>';
    }

    var html = '<div class="result__head">';
    html += '<p class="result__label">내 출국 절차 빠른 경로</p>';
    html += '<p class="result__sub">' + (result.nationality === 'kr' ? '대한민국 국민' : '외국인') +
      ' · 만 ' + result.age + '세 기준</p>';
    html += '</div>';

    html += '<h3 class="result__title">스마트패스 (얼굴 인증 출국장)</h3>';
    html += '<div class="result__items">' + row('인천공항 스마트패스',
      result.smartpass.label,
      result.smartpass.available ? 'result__badge--ok' : 'result__badge--warn',
      result.smartpass.note) + '</div>';

    html += '<h3 class="result__title">자동출입국심사 (SES · 출국심사)</h3>';
    html += '<div class="result__items">' + row('법무부 자동출입국심사',
      result.ses.label,
      result.ses.level === 'now' ? 'result__badge--ok' : (result.ses.level === 'none' ? 'result__badge--warn' : ''),
      result.ses.note) + '</div>';

    html += '<h3 class="result__title">출국 우대출구 (패스트트랙)</h3>';
    html += '<div class="result__items">' + row('교통약자·다자녀 출국 우대',
      result.priorityExit.label,
      result.priorityExit.available ? 'result__badge--ok' : '',
      result.priorityExit.note) + '</div>';

    html += '<ul class="result__flags">';
    html += '<li class="flag flag--info">스마트패스는 출국장·탑승구의 여권·탑승권 확인을 얼굴로 대신하는 서비스이고, SES는 법무부 출국심사대입니다. 서로 별개이므로 둘 다 등록하면 각각 따로 빨라집니다.</li>';
    html += '</ul>';
    box.innerHTML = html;
  }

  function init() {
    var form = el('sp-form');
    if (form) {
      renderChips('sp-line', 'sp-line', [{ id: 'intl', label: '국제선' }, { id: 'dom', label: '국내선' }], state.line);
      renderChips('sp-season', 'sp-season', [{ id: 'normal', label: '평시' }, { id: 'peak', label: '성수기·연휴' }], state.season);
      renderChips('sp-bags', 'sp-bags', [{ id: 'checked', label: '위탁 수하물 있음' }, { id: 'carry', label: '기내 수하물만' }], state.bags);

      form.addEventListener('input', renderArrival);
      form.addEventListener('change', renderArrival);
      form.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== form) {
          if (target.getAttribute) {
            if (target.getAttribute('data-sp-line')) state.line = target.getAttribute('data-sp-line');
            if (target.getAttribute('data-sp-season')) state.season = target.getAttribute('data-sp-season');
            if (target.getAttribute('data-sp-bags')) state.bags = target.getAttribute('data-sp-bags');
          }
          target = target.parentNode;
        }
        renderChips('sp-line', 'sp-line', [{ id: 'intl', label: '국제선' }, { id: 'dom', label: '국내선' }], state.line);
        renderChips('sp-season', 'sp-season', [{ id: 'normal', label: '평시' }, { id: 'peak', label: '성수기·연휴' }], state.season);
        renderChips('sp-bags', 'sp-bags', [{ id: 'checked', label: '위탁 수하물 있음' }, { id: 'carry', label: '기내 수하물만' }], state.bags);
        renderArrival();
      });
      renderArrival();
    }

    var checkForm = el('sp-check-form');
    if (checkForm) {
      renderChips('sp-nationality', 'sp-nationality',
        [{ id: 'kr', label: '대한민국 국민' }, { id: 'foreign', label: '외국인' }], state.nationality);
      checkForm.addEventListener('input', renderCheck);
      checkForm.addEventListener('change', renderCheck);
      checkForm.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== checkForm) {
          if (target.getAttribute && target.getAttribute('data-sp-nationality')) {
            state.nationality = target.getAttribute('data-sp-nationality');
            break;
          }
          target = target.parentNode;
        }
        renderChips('sp-nationality', 'sp-nationality',
          [{ id: 'kr', label: '대한민국 국민' }, { id: 'foreign', label: '외국인' }], state.nationality);
        renderCheck();
      });
      renderCheck();
    }
  }

  g.SmartPassUI = { init: init, renderArrival: renderArrival, renderCheck: renderCheck };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
