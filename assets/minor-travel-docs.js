/* =========================================================================
   에어픽(AirPick) · 미성년자 동반 해외출국 서류 체크기
   -------------------------------------------------------------------------
   · 순수 판정 로직(AirPickMinorTravelDocs)과 화면 연결(MinorTravelDocsUI)을 나눕니다.
     판정은 tests/minor-travel-docs.test.js 에서 검증합니다.
   · 기준(2026-12-24 확인) — 목적지별 공식 안내를 정리한 '참고' 판정입니다.
       - 대한민국 출국: 미성년자라는 이유만으로 출국심사에서 모든 아이에게
         부모동의서를 요구하지는 않습니다(목적지 국가·항공사 규정에 따라 다름).
       - 외교부 여권안내(여권법 제9조 제4항): 18세 미만 여권 신청은 법정대리인 동의 필요.
       - 캐나다 IRCC·Global Affairs Canada: 19세 미만이 부모 없이(한 명만·제3자·단독)
         여행하면 비동행 부모 서명 동의서(주소·전화 포함, 영·불어 권장), 비동행 부모
         여권/신분증 사본, 자녀 출생증명서 사본. 부모 1명 동반 시 IRCC 안내 기준.
       - 미국 CBP: 부모 모두 동반이 아니면 상대 부모(제3자·단독은 양쪽 부모)의
         서명 동의서를 강력 권고(공증 권고). 단독친권이면 법원 양육권 서류.
       - 남아프리카공화국(주남아공 대사관, DHA 2019-11-11 개정): 부모 1명·제3자 성인
         동반은 여권만으로 가능. 성인 없이 단독 출입국할 때만 출생증명서 상당 영문
         가족관계증명서(또는 영문 주민등록등본)와 6개월 이내 부모동의서(공증 불요).
       - 필리핀(BI·필리핀 관광부): 만 15세 미만이 부모(친권자)와 동반하지 않으면 WEG
         (Waiver of Exclusion Ground) 대상, 수수료 3,120페소. 부모 1명 동반 시 성이
         다르면 영문 가족관계증명서·영문 주민등록등본으로 친자관계 증명.
       - 영국(GOV.UK): 부모 책임자의 동의 서한(연락처·여행 정보 포함) 권장,
         단독 방문은 부모·보호자의 서면 동의 필요.
       - 대한항공: 국제선 만 5세 미만 단독 탑승 불가, 만 5~11세 UM 의무,
         만 12~16세 UM 선택(출발 24시간 전 신청).
       - 영문 가족관계증명서: 대법원 전자가족관계등록시스템에서 인터넷 무료,
         방문 1통 1,000원(자녀 이름으로 발급해야 부모 정보가 표시됨).
       - 아포스티유 협약: 캐나다(2024-01-11 시행)·미국·영국·남아공·필리핀 모두 협약국.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-24';

  var DESTINATIONS = [
    { id: 'canada', label: '캐나다', short: '캐나다', consentAge: 19,
      cert: '아포스티유 가능', certNote: '협약국(2024-01-11 시행) · 공증 권장',
      note: 'IRCC: 부모 1명 동반 시 비동행 부모 동의서(주소·전화 포함)·여권/신분증 사본·출생증명서 사본' },
    { id: 'usa', label: '미국 (괌·사이판 포함)', short: '미국', consentAge: 18,
      cert: '아포스티유 가능', certNote: '협약국 · CBP는 공증 강력 권고',
      note: 'CBP: 부모 모두 동반이 아니면 상대 부모(또는 양쪽 부모) 서명 동의서를 강력 권고 · 공증 권고' },
    { id: 'southafrica', label: '남아프리카공화국', short: '남아공', consentAge: 18,
      cert: '공증 불요', certNote: '협약국 · 단독 출입국만 부모동의서 6개월 이내',
      note: 'DHA 2019-11-11 개정: 부모 1명·제3자 성인 동반은 여권만 · 성인 없는 단독만 출생증명서+부모동의서' },
    { id: 'philippines', label: '필리핀', short: '필리핀', consentAge: 15,
      cert: '아포스티유 가능', certNote: '협약국(2019-05-14 시행) · 공증·아포스티유 요청 사례',
      note: 'BI: 만 15세 미만 부모 미동반 입국은 WEG 대상(3,120페소) · 부모 1명 동반 시 성이 다르면 영문 가족증명서' },
    { id: 'uk', label: '영국', short: '영국', consentAge: 18,
      cert: '아포스티유 가능', certNote: '협약국 · 공증 필수 아님',
      note: 'GOV.UK: 부모 책임자 동의 서한(연락처·여행 정보) 권장 · 단독 방문은 서면 동의 필요' },
    { id: 'other', label: '기타 국가', short: '기타', consentAge: 18,
      cert: '협약 여부 확인', certNote: '비협약국은 영사확인',
      note: '목적지 대사관·항공사에 확인. 영문 가족관계증명서와 부모 미동반 동의서를 준비하면 안전' }
  ];

  var WHO = [
    { id: 'both', label: '부모 모두 동반' },
    { id: 'one', label: '부모 중 한 명 동반' },
    { id: 'third', label: '조부모·친척·인솔자 등 제3자 동반' },
    { id: 'alone', label: '미성년자 단독 (UM)' }
  ];

  var CUSTODY = [
    { id: 'joint', label: '공동친권 (부모 모두 친권)' },
    { id: 'sole', label: '단독친권 (이혼·사별·친권자 1인)' }
  ];

  var DEFAULTS = { age: 10, who: 'one', destId: 'canada', custody: 'joint' };

  var PRESETS = [
    { id: 'mom-canada', label: '엄마와 캐나다 10세', age: 10, who: 'one', destId: 'canada', custody: 'joint' },
    { id: 'family-ph', label: '부모 모두 · 필리핀 8세', age: 8, who: 'both', destId: 'philippines', custody: 'joint' },
    { id: 'grand-us', label: '조부모와 괌 7세', age: 7, who: 'third', destId: 'usa', custody: 'joint' },
    { id: 'solo-ph', label: '혼자 필리핀 13세', age: 13, who: 'alone', destId: 'philippines', custody: 'joint' }
  ];

  function destById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    return null;
  }
  function whoById(id) {
    for (var i = 0; i < WHO.length; i++) if (WHO[i].id === id) return WHO[i];
    return null;
  }
  function custodyById(id) {
    for (var i = 0; i < CUSTODY.length; i++) if (CUSTODY[i].id === id) return CUSTODY[i];
    return null;
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function invalidResult() {
    return {
      valid: false, tone: 'need', badge: '나이를 확인하세요',
      headline: '자녀의 만 나이를 0~17세로 입력하세요',
      desc: '미성년자는 만 18세 미만입니다. 만 나이(0~17)를 정수로 넣어 주세요.',
      numbers: [], docs: [], steps: [], foot: ''
    };
  }

  /* ------------------------------------------------------------ 판정 로직 */
  function evaluate(input) {
    var raw = input || {};
    var age = Math.round(Number(raw.age));
    if (!isFinite(age) || age < 0 || age > 17) return invalidResult();
    var who = whoById(raw.who) || whoById('one');
    var dest = destById(raw.destId) || destById('other');
    var custody = custodyById(raw.custody) || custodyById('joint');
    var whoId = who.id, destId = dest.id, custodyId = custody.id;
    var needsConsent = whoId !== 'both';
    var phWeg = destId === 'philippines' && age < 15 && (whoId === 'third' || whoId === 'alone');
    var saAlone = destId === 'southafrica' && whoId === 'alone';
    var sole = custodyId === 'sole';
    var ageLabel = '만 ' + age + '세';

    /* --- 1) 동의서 필요 수준 */
    var consentLevel, consentNote;
    if (whoId === 'both') {
      consentLevel = '해당 없음';
      consentNote = '부모가 모두 동반하면 부모 미동반 동의서는 필요 없습니다.';
    } else if (destId === 'canada') {
      consentLevel = '필수';
      consentNote = '비동행 부모가 서명한 동의서(영어·프랑스어 권장, 주소·전화 포함). 부모 1명 동반은 IRCC 안내 기준, 제3자·단독은 양쪽 부모 서명을 권장합니다.';
    } else if (destId === 'usa') {
      consentLevel = '권장';
      consentNote = 'CBP는 상대 부모(제3자·단독은 양쪽 부모)가 서명한 동의서를 강력히 권고하며 공증을 권장합니다.';
    } else if (destId === 'southafrica') {
      if (saAlone) {
        consentLevel = '필수';
        consentNote = '성인 없이 단독 출입국할 때만 필요. 남아공 내무부 양식, 6개월 이내 발행, 공증 불요.';
      } else {
        consentLevel = '해당 없음';
        consentNote = '2019-11-11 개정으로 부모 1명·제3자 성인 동반은 유효한 여권만으로 출입국할 수 있습니다.';
      }
    } else if (destId === 'philippines') {
      if (phWeg) {
        consentLevel = '필수';
        consentNote = '부모동의서 및 재정보증서(Affidavit of Support and Consent). 영문 작성 후 공증 권장.';
      } else if (age < 15 && whoId === 'one') {
        consentLevel = '해당 없음';
        consentNote = '부모 1명 동반은 WEG 대상이 아니며, 다른 부모의 동의서도 공식 요구는 아닙니다. 다만 성이 다르면 영문 가족관계증명서로 친자관계를 증명하세요.';
      } else if (whoId === 'one' || whoId === 'third' || whoId === 'alone') {
        consentLevel = '권장';
        consentNote = '만 15세 이상은 부모 미동반 입국이 가능하지만, 항공사·입국심사에서 가족관계를 물을 수 있어 영문 동의서를 준비하면 안전합니다.';
      } else {
        consentLevel = '해당 없음';
        consentNote = '부모가 모두 동반하면 동의서는 필요 없습니다.';
      }
    } else if (destId === 'uk') {
      consentLevel = '권장';
      consentNote = '부모 책임이 있는 사람의 서한(연락처·여행 정보 포함)이 보통 충분합니다. 단독 방문은 서면 동의가 필요합니다.';
    } else {
      consentLevel = '권장';
      consentNote = '목적지 대사관·항공사에 확인하세요. 영문 동의서(공증 권장)를 준비하면 안전합니다.';
    }

    /* --- 2) 영문 가족관계증명서 수준 */
    var familyLevel, familyNote;
    familyNote = '자녀 이름으로 발급해야 본인·부모 정보가 표시됩니다. 대법원 전자가족관계등록시스템 인터넷 무료, 방문 1통 1,000원.';
    if (destId === 'canada' && needsConsent) {
      familyLevel = '필수';
      familyNote = '캐나다 IRCC는 자녀 출생증명서 사본을 요구합니다. 자녀 이름으로 발급한 영문 가족관계증명서로 출생·부모 관계를 제출하세요. ' + familyNote;
    } else if (destId === 'philippines' && whoId !== 'both') {
      familyLevel = '필수';
      familyNote = '필리핀은 부모 1명 동반 시 성이 다르면 영문 가족관계증명서(또는 영문 주민등록등본)로 친자관계를 증명합니다. ' + familyNote;
    } else if (destId === 'southafrica' && saAlone) {
      familyLevel = '필수';
      familyNote = '남아공은 출생증명서 상당 서류로 영문 가족관계증명서 또는 영문 주민등록등본을 인정합니다(공증 불요). ' + familyNote;
    } else if (destId === 'philippines' && whoId === 'both') {
      familyLevel = '권장';
      familyNote = '부모가 모두 동반해도 입국심사관이 가족관계증명서를 요구할 수 있습니다. ' + familyNote;
    } else {
      familyLevel = '권장';
    }

    /* --- 3) 비동행 부모 여권·신분증 사본 */
    var parentCopyLevel, parentCopyNote;
    if (!needsConsent) {
      parentCopyLevel = '해당 없음';
      parentCopyNote = '부모가 모두 동반하면 필요 없습니다.';
    } else if (destId === 'canada') {
      parentCopyLevel = '필수';
      parentCopyNote = '비동행 부모가 서명한 여권 또는 신분증 사본(IRCC 안내).';
    } else if (destId === 'usa') {
      parentCopyLevel = '권장';
      parentCopyNote = '동의서에 서명한 부모의 신분증·여권 사본을 함께 두면 확인이 빠릅니다.';
    } else if (phWeg) {
      parentCopyLevel = '필수';
      parentCopyNote = 'WEG 서류: 아이·동의서에 서명한 부모·동행 보호자(인솔자)의 여권 사본 3종.';
    } else {
      parentCopyLevel = '권장';
      parentCopyNote = '동의서에 서명한 부모의 여권 사본을 함께 챙기면 안전합니다.';
    }

    /* --- 4) 단독친권 서류 */
    var custodyLevel, custodyNote;
    if (sole) {
      custodyLevel = whoId === 'both' ? '권장' : '필수';
      custodyNote = '친권자 지정 심판문·양육권 합의서·사망증명서·기본증명서(상세) 등 단독친권자임을 보여 주는 서류.';
    } else {
      custodyLevel = '해당 없음';
      custodyNote = '공동친권이면 필요 없습니다. 이혼·별거 가정이면 양육권 합의서 사본을 챙기면 안전합니다.';
    }

    /* --- 5) WEG (필리핀) */
    var wegLevel, wegNote;
    if (phWeg) {
      wegLevel = '필수';
      wegNote = '필리핀 이민국(BI) WEG 신청서 + 수수료 3,120페소(1인). 도착 후 공항에서 신청·납부하거나 도착 72시간 전 온라인 통지. 영수증은 출국 시까지 보관.';
    } else {
      wegLevel = '해당 없음';
      wegNote = '만 15세 미만이 부모와 동반하지 않고 필리핀에 입국할 때만 대상입니다.';
    }

    /* --- 6) UM 서비스 */
    var umLevel, umNote;
    if (whoId !== 'alone') {
      umLevel = '해당 없음';
      umNote = '보호자와 함께 타면 UM(비동반 소아) 서비스는 필요 없습니다.';
    } else if (age < 5) {
      umLevel = '해당 없음';
      umNote = '만 5세 미만은 단독 탑승이 불가합니다. 만 18세 이상 보호자가 동반해야 합니다.';
    } else if (age <= 11) {
      umLevel = '필수';
      umNote = '대한항공 국제선 기준 만 5~11세 UM 의무. 출발 24시간 전까지 항공사 서비스센터에 신청하고 출·도착 보호자 인적사항·연락처를 제출합니다.';
    } else if (age <= 16) {
      umLevel = '권장';
      umNote = '대한항공 국제선 기준 만 12~16세는 UM 선택(아시아나 만 12~17세 미만 선택). 목적지 국가가 요구하면 의무가 될 수 있습니다.';
    } else {
      umLevel = '조건부';
      umNote = '만 17세는 항공사·노선별로 다릅니다. 실제 운항 항공사에 확인하세요.';
    }

    var docs = [
      { name: '자녀 본인 여권', level: '필수',
        note: '만 18세 미만도 개인 여권이 필요합니다. 부모 여권에 이름이 있어도 대신할 수 없고, 잔여 유효기간은 여행지 규정을 확인하세요.' },
      { name: '영문 가족관계증명서', level: familyLevel, note: familyNote },
      { name: '부모 미동반 여행동의서 (영문)', level: consentLevel, note: consentNote },
      { name: '비동행 부모 여권·신분증 사본', level: parentCopyLevel, note: parentCopyNote },
      { name: '친권·양육권 증빙 서류', level: custodyLevel, note: custodyNote },
      { name: '필리핀 WEG 신청서·수수료 3,120페소', level: wegLevel, note: wegNote },
      { name: '비동반 소아(UM) 서비스 신청', level: umLevel, note: umNote }
    ];
    if (phWeg) {
      docs.push({ name: '귀국 항공권 사본', level: '필수',
        note: '필리핀 WEG 신청 서류. 아이가 필리핀을 떠나는 항공권 사본을 준비합니다.' });
    }

    /* --- 배지·헤드라인 */
    var tone, badge, headline;
    if (whoId === 'alone' && age < 5) {
      tone = 'need'; badge = '만 5세 미만 단독 탑승 불가 — 성인 동반';
      headline = '만 5세 미만은 혼자 탈 수 없습니다. 만 18세 이상 보호자가 함께 타야 합니다.';
    } else if (phWeg) {
      tone = 'need'; badge = '필리핀 WEG 대상 — 부모동의서·3,120페소';
      headline = '만 15세 미만이 부모 없이 입국하면 WEG 대상입니다. 부모동의서·재정보증서, 영문 가족증명서, 여권 사본 3종, 귀국 항공권 사본과 WEG 수수료 3,120페소를 준비하세요.';
    } else if (whoId === 'both') {
      tone = 'ok'; badge = '부모 모두 동반 — 여권·영문 가족관계증명서 권장';
      headline = '부모가 모두 동반하면 여권과 영문 가족관계증명서를 준비하면 대부분 충분합니다.';
    } else if (destId === 'canada') {
      tone = 'need'; badge = '캐나다 — 비동행 부모 동의서·여권 사본 필수';
      headline = '비동행 부모가 서명한 동의서(주소·전화 포함)와 비동행 부모 여권·신분증 사본, 자녀 출생증명서(영문 가족관계증명서) 사본이 필요합니다.';
    } else if (destId === 'usa') {
      tone = 'warn'; badge = '미국 — 공증 동의서 강력 권고';
      headline = 'CBP는 부모 모두가 동반하지 않을 때 상대 부모(제3자·단독은 양쪽 부모)의 공증된 동의서를 강력히 권고합니다.';
    } else if (destId === 'southafrica') {
      if (saAlone) {
        tone = 'need'; badge = '남아공 — 출생증명서·부모동의서(6개월 이내)';
        headline = '성인 없이 단독 출입국할 때만 영문 출생증명서(가족관계증명서·주민등록등본)와 6개월 이내 부모동의서가 필요합니다(공증 불요).';
      } else {
        tone = 'ok'; badge = '남아공 — 여권만으로 입국 가능(2019 개정)';
        headline = '2019년 개정으로 부모 1명·제3자 성인 동반은 유효한 여권만으로 출입국할 수 있습니다.';
      }
    } else if (destId === 'philippines') {
      if (age < 15 && whoId === 'one') {
        tone = 'warn'; badge = '필리핀 — 성이 다르면 영문 가족관계증명서 필수';
        headline = '부모 한 명과 입국하면 WEG 대상은 아니지만, 성이 다르면 영문 가족관계증명서(또는 영문 주민등록등본)로 친자관계를 증명해야 합니다.';
      } else if (age < 15 && whoId === 'both') {
        tone = 'ok'; badge = '필리핀 — 부모 모두 동반, 영문 가족관계증명서 권장';
        headline = '부모가 모두 동반해도 입국심사관이 가족관계증명서를 요구할 수 있어 영문 가족관계증명서를 권장합니다.';
      } else {
        tone = 'warn'; badge = '필리핀 — 만 15세 이상, 일반 입국 서류';
        headline = '만 15세 이상은 부모 없이도 필리핀에 입국할 수 있습니다. 일반 입국 서류와 영문 가족관계증명서를 준비하면 안전합니다.';
      }
    } else if (destId === 'uk') {
      tone = 'warn'; badge = '영국 — 부모 동의 서한 권장';
      headline = '부모 책임이 있는 사람의 서한(연락처·여행 정보 포함)과 관계 증빙(출생증명서·가족관계증명서)을 준비하면 좋습니다.';
    } else {
      tone = 'warn'; badge = '부모 미동반 — 영문 동의서·가족관계증명서 권장';
      headline = '목적지 국가와 항공사에 확인하세요. 영문 가족관계증명서와 부모 미동반 동의서(공증 권장)를 준비하면 안전합니다.';
    }
    if (sole && whoId !== 'both') {
      headline += ' 단독친권 서류(친권자 지정 심판문·양육권 합의서·사망증명서 등)도 함께 준비하세요.';
    }

    /* --- 공증·인증 */
    var notaryText, notaryNote;
    if (!needsConsent) {
      notaryText = '해당 없음'; notaryNote = '동의서가 없으면 공증도 필요 없습니다.';
    } else if (destId === 'canada') {
      notaryText = '공증 권장'; notaryNote = 'IRCC는 공증을 의무로 하지 않지만, 공증 후 아포스티유를 받으면 확인이 빠릅니다.';
    } else if (destId === 'usa') {
      notaryText = '공증 강력 권고'; notaryNote = 'CBP는 공증을 강력히 권고합니다.';
    } else if (destId === 'southafrica' && saAlone) {
      notaryText = '공증 불요'; notaryNote = '남아공 내무부 양식 · 6개월 이내 발행 · 공증 불요.';
    } else if (destId === 'philippines' && phWeg) {
      notaryText = '공증 권장'; notaryNote = '공항에서 아포스티유를 요청한 사례가 있어 공증 후 아포스티유를 받아 두면 안전합니다.';
    } else if (destId === 'uk') {
      notaryText = '공증 불요'; notaryNote = '부모 책임자의 서면 동의서한이면 보통 충분합니다.';
    } else {
      notaryText = '공증 권장'; notaryNote = '목적지 공관·항공사가 요구할 수 있습니다.';
    }

    var numbers = [
      { label: '부모 미동반 동의서', strong: consentLevel, em: whoId === 'both' ? '부모 모두 동반' : who.label },
      { label: '공증', strong: notaryText, em: notaryNote },
      { label: '아포스티유·인증', strong: dest.cert, em: dest.certNote },
      { label: 'WEG / UM', strong: (phWeg ? 'WEG 대상' : 'WEG 해당 없음') + ' · ' + umLevel, em: whoId === 'alone' ? '단독 탑승(UM)' : '보호자 동반' }
    ];

    var steps = [
      '① 여권 확인 — 잔여 유효기간이 6개월 이상인지 확인하고, 첫 여권이라면 18세 미만 법정대리인 동의서·인감증명서가 필요합니다(여권법 제9조 제4항).',
      '② 영문 가족관계증명서 — 자녀 이름으로 대법원 전자가족관계등록시스템에서 인터넷 무료 발급(방문 1통 1,000원). 영문 이름은 여권 표기와 같아야 합니다.',
      '③ 동의서 작성 — 아이·부모·동반자 영문 이름과 여권번호, 여행 기간·목적지, 부모 연락처·서명. 목적지가 지정 양식을 요구하면 그 양식을 사용합니다.',
      '④ 공증·아포스티유 — 공증 후 목적지가 협약국이면 아포스티유(외교부), 비협약국이면 영사확인. 목적지·항공사에 먼저 물어 필요한 것만 받으세요.',
      '⑤ 항공사 확인 — UM(비동반 소아)은 출발 24시간 전까지 신청. 국제선 만 5세 미만은 단독 탑승이 불가합니다.'
    ];

    var foot = '기준일 ' + UPDATED + ' · 캐나다 IRCC·Global Affairs Canada, 미국 CBP·USAGov, 주남아공 대한민국 대사관(DHA 2019-11-11 개정), 필리핀 이민국(BI)·필리핀 관광부, 영국 GOV.UK, 대한민국 외교부 여권안내, 대법원 전자가족관계등록시스템, HCCH 아포스티유 협약을 정리한 참고 판정입니다. 입국 가능 여부는 각국 입국심사에서 결정되며, 출국 전 목적지 대사관과 이용 항공사의 최신 안내를 다시 확인하세요.';

    return {
      valid: true, age: age, ageLabel: ageLabel,
      whoId: whoId, whoLabel: who.label,
      destId: destId, destLabel: dest.label,
      custodyId: custodyId, custodyLabel: custody.label,
      tone: tone, badge: badge, headline: headline,
      consentLevel: consentLevel,
      docs: docs, numbers: numbers, steps: steps, foot: foot
    };
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 미성년자 동반 출국 서류 체크 — 나이를 입력하세요.\nairpick-kr.github.io/minor-travel-docs.html';
    var lines = [];
    lines.push('[에어픽 미성년자 동반 출국 서류 체크]');
    lines.push('- 자녀: ' + r.ageLabel + ' · ' + r.whoLabel + ' · ' + r.destLabel + ' · ' + r.custodyLabel);
    lines.push('- 판정: ' + r.badge);
    lines.push('- ' + r.headline);
    for (var i = 0; i < r.docs.length; i++) {
      var d = r.docs[i];
      if (d.level === '해당 없음') continue;
      lines.push('- [' + d.level + '] ' + d.name + ' — ' + d.note);
    }
    lines.push('- 공증: ' + r.numbers[1].strong + ' / 인증: ' + r.numbers[2].strong);
    lines.push('airpick-kr.github.io/minor-travel-docs.html');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="mtd__top mtd__top--' + r.tone + '">';
    html += '<span class="mtd__badge mtd__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="mtd__headline">' + esc(r.headline) + '</p>';
    html += '<p class="mtd__desc">' + esc(r.ageLabel + ' · ' + r.whoLabel + ' · ' + r.destLabel + ' · ' + r.custodyLabel) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="mtd__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' +
          (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.docs && r.docs.length) {
      html += '<ul class="mtd__rows">';
      for (var j = 0; j < r.docs.length; j++) {
        var d = r.docs[j];
        var cls = d.level === '필수' ? ' mtd__row--need' : (d.level === '해당 없음' ? ' mtd__row--none' : '');
        html += '<li class="' + cls.trim() + '"><span class="mtd__row-name">' + esc(d.name) + '</span>' +
          '<strong>' + esc(d.level) + '</strong><em>' + esc(d.note) + '</em></li>';
      }
      html += '</ul>';
    }
    if (r.steps && r.steps.length) {
      html += '<ul class="mtd__steps">';
      for (var k = 0; k < r.steps.length; k++) html += '<li>' + esc(r.steps[k]) + '</li>';
      html += '</ul>';
    }
    if (r.foot) html += '<p class="mtd__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = { age: DEFAULTS.age, who: DEFAULTS.who, destId: DEFAULTS.destId, custody: DEFAULTS.custody };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }

  function setStatus(msg) {
    var node = el('mtd-copy-status');
    if (node) node.textContent = msg || '';
  }

  function syncDom() {
    if (el('mtd-age')) el('mtd-age').value = uiState.age;
    if (el('mtd-who')) el('mtd-who').value = uiState.who;
    if (el('mtd-dest')) el('mtd-dest').value = uiState.destId;
    if (el('mtd-custody')) el('mtd-custody').value = uiState.custody;
  }

  function readForm() {
    return {
      age: el('mtd-age') ? el('mtd-age').value : uiState.age,
      who: el('mtd-who') ? el('mtd-who').value : uiState.who,
      destId: el('mtd-dest') ? el('mtd-dest').value : uiState.destId,
      custody: el('mtd-custody') ? el('mtd-custody').value : uiState.custody
    };
  }

  function update() {
    var raw = readForm();
    uiState.age = raw.age;
    uiState.who = raw.who || 'one';
    uiState.destId = raw.destId || 'other';
    uiState.custody = raw.custody || 'joint';
    var result = evaluate({
      age: uiState.age, who: uiState.who, destId: uiState.destId, custody: uiState.custody
    });
    lastResult = result;
    var box = el('mtd-result');
    if (box) box.innerHTML = resultHTML(result);
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.age = p.age;
    uiState.who = p.who;
    uiState.destId = p.destId;
    uiState.custody = p.custody;
    presetApplied = true;
    syncDom();
    setStatus('');
    update();
  }

  function resetAll() {
    uiState.age = DEFAULTS.age;
    uiState.who = DEFAULTS.who;
    uiState.destId = DEFAULTS.destId;
    uiState.custody = DEFAULTS.custody;
    presetApplied = false;
    syncDom();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '미성년자 동반 출국 서류 체크 결과를 복사했습니다. 메모·단톡방에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 미성년자 동반 출국 서류 체크', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('mtd-form')) return;

    syncDom();
    ['mtd-age', 'mtd-who', 'mtd-dest', 'mtd-custody'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });

    var presets = el('mtd-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-mtd-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-mtd-preset');
        applyPreset(presetById(id));
      });
    }

    var form = el('mtd-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('mtd-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('mtd-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('mtd-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    if (!presetApplied) update();
  }

  var api = {
    UPDATED: UPDATED,
    DESTINATIONS: DESTINATIONS,
    WHO: WHO,
    CUSTODY: CUSTODY,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    destById: destById,
    whoById: whoById,
    custodyById: custodyById,
    presetById: presetById,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirPickMinorTravelDocs = api;
  g.MinorTravelDocsUI = {
    init: init,
    render: update,
    state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset,
    resetAll: resetAll,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
