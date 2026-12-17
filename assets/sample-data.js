/* =========================================================================
   에어픽(AirPick) — 화면 미리보기용 샘플 시간표
   -------------------------------------------------------------------------
   ※ 실제 항공편이 아닙니다. PROXY_URL 이 비어 있을 때만 사용하며,
      모든 행에 demo:true 를 붙여 화면에서 "샘플" 표시와 안내 배너를 함께 노출합니다.
   행 형식
     al  항공사 코드      no  편명 숫자        city 도시(한글)   code IATA
     term 터미널(ICN)     off 현재로부터 분    st  상태
     gate 탑승구          counter 체크인 카운터(출발)   car 수하물 수취대(도착)
     delay 지연 분        intl 국제선 여부
   ========================================================================= */
(function (global) {
  'use strict';

  var SAMPLE_ROWS = {
    ICN: {
      dep: [
        { al: 'KE', no: '081', city: '뉴욕', code: 'JFK', term: 'T2', off: -95, st: 'departed', gate: '251', counter: 'A,B' },
        { al: 'OZ', no: '102', city: '도쿄/나리타', code: 'NRT', term: 'T1', off: -60, st: 'boarding', gate: '28', counter: 'F,G' },
        { al: '7C', no: '1104', city: '오사카/간사이', code: 'KIX', term: 'T1', off: -35, st: 'delayed', delay: 25, gate: '118', counter: 'H' },
        { al: 'LJ', no: '501', city: '방콕', code: 'BKK', term: 'T2', off: -10, st: 'closing', gate: '232', counter: 'I,J' },
        { al: 'TW', no: '301', city: '후쿠오카', code: 'FUK', term: 'T1', off: 20, st: 'scheduled', gate: '105', counter: 'K' },
        { al: 'KE', no: '651', city: '방콕', code: 'BKK', term: 'T2', off: 45, st: 'ontime', gate: '257', counter: 'L' },
        { al: 'OZ', no: '361', city: '상하이/푸둥', code: 'PVG', term: 'T1', off: 70, st: 'scheduled', gate: '42', counter: 'M' },
        { al: 'BX', no: '747', city: '다낭', code: 'DAD', term: 'T1', off: 95, st: 'scheduled', gate: '131', counter: 'N' },
        { al: 'SQ', no: '607', city: '싱가포르', code: 'SIN', term: 'T1', off: 120, st: 'canceled', gate: '15', counter: 'O' },
        { al: 'DL', no: '026', city: '애틀랜타', code: 'ATL', term: 'T2', off: 145, st: 'scheduled', gate: '245', counter: 'A,B' },
        { al: 'RS', no: '511', city: '코타키나발루', code: 'BKI', term: 'T1', off: 170, st: 'scheduled', gate: '122', counter: 'C' },
        { al: 'NH', no: '864', city: '도쿄/하네다', code: 'HND', term: 'T1', off: 195, st: 'delayed', delay: 55, gate: '36', counter: 'D,E' },
        { al: 'KE', no: '017', city: '로스앤젤레스', code: 'LAX', term: 'T2', off: 225, st: 'scheduled', gate: '262', counter: 'F' },
        { al: 'MU', no: '5106', city: '상하이/푸둥', code: 'PVG', term: 'T2', off: 250, st: 'scheduled', gate: '230', counter: 'G' }
      ],
      arr: [
        { al: 'KE', no: '082', city: '뉴욕', code: 'JFK', term: 'T2', off: -85, st: 'arrived', gate: '251', car: '19' },
        { al: 'OZ', no: '101', city: '도쿄/나리타', code: 'NRT', term: 'T1', off: -55, st: 'arrived', gate: '28', car: '12' },
        { al: '7C', no: '1103', city: '오사카/간사이', code: 'KIX', term: 'T1', off: -30, st: 'delayed', delay: 30, gate: '118', car: '7' },
        { al: 'LJ', no: '502', city: '방콕', code: 'BKK', term: 'T2', off: -5, st: 'arrived', gate: '232', car: '24' },
        { al: 'TW', no: '302', city: '후쿠오카', code: 'FUK', term: 'T1', off: 25, st: 'ontime', gate: '105', car: '3' },
        { al: 'KE', no: '652', city: '방콕', code: 'BKK', term: 'T2', off: 50, st: 'scheduled', gate: '257', car: '15' },
        { al: 'OZ', no: '362', city: '상하이/푸둥', code: 'PVG', term: 'T1', off: 75, st: 'scheduled', gate: '42', car: '8' },
        { al: 'BX', no: '748', city: '다낭', code: 'DAD', term: 'T1', off: 100, st: 'scheduled', gate: '131', car: '5' },
        { al: 'SQ', no: '608', city: '싱가포르', code: 'SIN', term: 'T1', off: 125, st: 'canceled', gate: '15', car: '' },
        { al: 'NH', no: '863', city: '도쿄/하네다', code: 'HND', term: 'T1', off: 150, st: 'scheduled', gate: '36', car: '11' },
        { al: 'KE', no: '018', city: '로스앤젤레스', code: 'LAX', term: 'T2', off: 180, st: 'delayed', delay: 40, gate: '262', car: '21' },
        { al: 'DL', no: '027', city: '애틀랜타', code: 'ATL', term: 'T2', off: 210, st: 'scheduled', gate: '245', car: '17' },
        { al: 'CZ', no: '317', city: '광저우', code: 'CAN', term: 'T2', off: 240, st: 'scheduled', gate: '230', car: '9' },
        { al: 'RS', no: '512', city: '코타키나발루', code: 'BKI', term: 'T1', off: 265, st: 'scheduled', gate: '122', car: '6' }
      ]
    },
    GMP: {
      dep: [
        { al: 'KE', no: '1201', city: '제주', code: 'CJU', off: -70, st: 'departed', gate: '5' },
        { al: 'OZ', no: '8911', city: '제주', code: 'CJU', off: -35, st: 'boarding', gate: '3' },
        { al: '7C', no: '121', city: '제주', code: 'CJU', off: -5, st: 'delayed', delay: 20, gate: '7' },
        { al: 'TW', no: '701', city: '제주', code: 'CJU', off: 30, st: 'scheduled', gate: '9' },
        { al: 'BX', no: '8101', city: '부산/김해', code: 'PUS', off: 55, st: 'ontime', gate: '11' },
        { al: 'LJ', no: '301', city: '제주', code: 'CJU', off: 80, st: 'scheduled', gate: '13' },
        { al: 'KE', no: '2701', city: '도쿄/하네다', code: 'HND', off: 110, st: 'scheduled', intl: true, gate: '22' },
        { al: 'OZ', no: '1085', city: '오사카/간사이', code: 'KIX', off: 140, st: 'scheduled', intl: true, gate: '25' },
        { al: 'KE', no: '1305', city: '부산/김해', code: 'PUS', off: 165, st: 'canceled', gate: '15' },
        { al: 'TW', no: '715', city: '제주', code: 'CJU', off: 190, st: 'scheduled', gate: '17' },
        { al: '7C', no: '131', city: '부산/김해', code: 'PUS', off: 215, st: 'scheduled', gate: '19' },
        { al: 'CA', no: '124', city: '베이징', code: 'PEK', off: 245, st: 'scheduled', intl: true, gate: '28' }
      ],
      arr: [
        { al: 'KE', no: '1202', city: '제주', code: 'CJU', off: -65, st: 'arrived', gate: '5', car: '3' },
        { al: 'OZ', no: '8912', city: '제주', code: 'CJU', off: -30, st: 'arrived', gate: '3', car: '1' },
        { al: '7C', no: '122', city: '제주', code: 'CJU', off: 0, st: 'delayed', delay: 25, gate: '7', car: '4' },
        { al: 'TW', no: '702', city: '제주', code: 'CJU', off: 35, st: 'scheduled', gate: '9', car: '2' },
        { al: 'BX', no: '8102', city: '부산/김해', code: 'PUS', off: 60, st: 'ontime', gate: '11', car: '5' },
        { al: 'LJ', no: '302', city: '제주', code: 'CJU', off: 85, st: 'scheduled', gate: '13', car: '6' },
        { al: 'KE', no: '2702', city: '도쿄/하네다', code: 'HND', off: 115, st: 'scheduled', intl: true, gate: '22', car: '8' },
        { al: 'OZ', no: '1086', city: '오사카/간사이', code: 'KIX', off: 145, st: 'scheduled', intl: true, gate: '25', car: '7' },
        { al: 'KE', no: '1306', city: '부산/김해', code: 'PUS', off: 170, st: 'canceled', gate: '15', car: '' },
        { al: 'TW', no: '716', city: '제주', code: 'CJU', off: 195, st: 'scheduled', gate: '17', car: '9' },
        { al: '7C', no: '132', city: '부산/김해', code: 'PUS', off: 220, st: 'scheduled', gate: '19', car: '10' },
        { al: 'CA', no: '123', city: '베이징', code: 'PEK', off: 245, st: 'scheduled', intl: true, gate: '28', car: '12' }
      ]
    },
    PUS: {
      dep: [
        { al: 'KE', no: '2001', city: '제주', code: 'CJU', off: -65, st: 'departed', gate: '6' },
        { al: 'OZ', no: '8801', city: '제주', code: 'CJU', off: -30, st: 'boarding', gate: '4' },
        { al: '7C', no: '501', city: '제주', code: 'CJU', off: 0, st: 'delayed', delay: 35, gate: '8' },
        { al: 'BX', no: '801', city: '제주', code: 'CJU', off: 35, st: 'scheduled', gate: '10' },
        { al: 'LJ', no: '561', city: '제주', code: 'CJU', off: 65, st: 'scheduled', gate: '12' },
        { al: 'TW', no: '801', city: '제주', code: 'CJU', off: 95, st: 'ontime', gate: '14' },
        { al: 'KE', no: '2101', city: '도쿄/나리타', code: 'NRT', off: 125, st: 'scheduled', intl: true, gate: '21' },
        { al: 'OZ', no: '1121', city: '오사카/간사이', code: 'KIX', off: 155, st: 'scheduled', intl: true, gate: '24' },
        { al: 'BX', no: '142', city: '후쿠오카', code: 'FUK', off: 185, st: 'canceled', intl: true, gate: '18' },
        { al: '7C', no: '1301', city: '방콕', code: 'BKK', off: 215, st: 'scheduled', intl: true, gate: '26' }
      ],
      arr: [
        { al: 'KE', no: '2002', city: '제주', code: 'CJU', off: -60, st: 'arrived', gate: '6', car: '2' },
        { al: 'OZ', no: '8802', city: '제주', code: 'CJU', off: -25, st: 'arrived', gate: '4', car: '1' },
        { al: '7C', no: '502', city: '제주', code: 'CJU', off: 5, st: 'delayed', delay: 20, gate: '8', car: '3' },
        { al: 'BX', no: '802', city: '제주', code: 'CJU', off: 40, st: 'scheduled', gate: '10', car: '4' },
        { al: 'LJ', no: '562', city: '제주', code: 'CJU', off: 70, st: 'scheduled', gate: '12', car: '5' },
        { al: 'TW', no: '802', city: '제주', code: 'CJU', off: 100, st: 'ontime', gate: '14', car: '6' },
        { al: 'KE', no: '2102', city: '도쿄/나리타', code: 'NRT', off: 130, st: 'scheduled', intl: true, gate: '21', car: '8' },
        { al: 'OZ', no: '1122', city: '오사카/간사이', code: 'KIX', off: 160, st: 'scheduled', intl: true, gate: '24', car: '7' },
        { al: 'BX', no: '141', city: '후쿠오카', code: 'FUK', off: 190, st: 'canceled', intl: true, gate: '18', car: '' },
        { al: '7C', no: '1302', city: '방콕', code: 'BKK', off: 220, st: 'scheduled', intl: true, gate: '26', car: '9' }
      ]
    },
    CJU: {
      dep: [
        { al: '7C', no: '101', city: '김포', code: 'GMP', off: -60, st: 'departed', gate: '5' },
        { al: 'KE', no: '1001', city: '김포', code: 'GMP', off: -25, st: 'boarding', gate: '3' },
        { al: 'OZ', no: '8901', city: '김포', code: 'GMP', off: 5, st: 'delayed', delay: 30, gate: '7' },
        { al: 'TW', no: '901', city: '김포', code: 'GMP', off: 40, st: 'scheduled', gate: '9' },
        { al: 'LJ', no: '301', city: '김포', code: 'GMP', off: 70, st: 'scheduled', gate: '11' },
        { al: '7C', no: '121', city: '부산/김해', code: 'PUS', off: 100, st: 'ontime', gate: '13' },
        { al: 'KE', no: '2105', city: '도쿄/나리타', code: 'NRT', off: 130, st: 'scheduled', intl: true, gate: '22' },
        { al: 'OZ', no: '1321', city: '오사카/간사이', code: 'KIX', off: 160, st: 'scheduled', intl: true, gate: '25' },
        { al: 'TW', no: '721', city: '후쿠오카', code: 'FUK', off: 190, st: 'scheduled', intl: true, gate: '27' },
        { al: '7C', no: '1305', city: '방콕', code: 'BKK', off: 220, st: 'canceled', intl: true, gate: '18' },
        { al: 'KE', no: '1011', city: '김포', code: 'GMP', off: 250, st: 'scheduled', gate: '15' },
        { al: 'OZ', no: '8911', city: '김포', code: 'GMP', off: 280, st: 'scheduled', gate: '17' }
      ],
      arr: [
        { al: '7C', no: '102', city: '김포', code: 'GMP', off: -55, st: 'arrived', gate: '5', car: '2' },
        { al: 'KE', no: '1002', city: '김포', code: 'GMP', off: -20, st: 'arrived', gate: '3', car: '1' },
        { al: 'OZ', no: '8902', city: '김포', code: 'GMP', off: 10, st: 'delayed', delay: 25, gate: '7', car: '3' },
        { al: 'TW', no: '902', city: '김포', code: 'GMP', off: 45, st: 'scheduled', gate: '9', car: '4' },
        { al: 'LJ', no: '302', city: '김포', code: 'GMP', off: 75, st: 'scheduled', gate: '11', car: '5' },
        { al: '7C', no: '122', city: '부산/김해', code: 'PUS', off: 105, st: 'ontime', gate: '13', car: '6' },
        { al: 'KE', no: '2106', city: '도쿄/나리타', code: 'NRT', off: 135, st: 'scheduled', intl: true, gate: '22', car: '8' },
        { al: 'OZ', no: '1322', city: '오사카/간사이', code: 'KIX', off: 165, st: 'scheduled', intl: true, gate: '25', car: '7' },
        { al: 'TW', no: '722', city: '후쿠오카', code: 'FUK', off: 195, st: 'scheduled', intl: true, gate: '27', car: '9' },
        { al: '7C', no: '1306', city: '방콕', code: 'BKK', off: 225, st: 'canceled', intl: true, gate: '18', car: '' },
        { al: 'KE', no: '1012', city: '김포', code: 'GMP', off: 255, st: 'scheduled', gate: '15', car: '10' },
        { al: 'OZ', no: '8912', city: '김포', code: 'GMP', off: 285, st: 'scheduled', gate: '17', car: '11' }
      ]
    },
    CJJ: {
      dep: [
        { al: '7C', no: '801', city: '제주', code: 'CJU', off: -55, st: 'departed', gate: '3' },
        { al: 'TW', no: '803', city: '제주', code: 'CJU', off: -20, st: 'boarding', gate: '5' },
        { al: '7C', no: '805', city: '제주', code: 'CJU', off: 10, st: 'delayed', delay: 20, gate: '4' },
        { al: 'LJ', no: '351', city: '제주', code: 'CJU', off: 45, st: 'scheduled', gate: '6' },
        { al: 'TW', no: '201', city: '도쿄/나리타', code: 'NRT', off: 80, st: 'scheduled', intl: true, gate: '11' },
        { al: '7C', no: '1201', city: '오사카/간사이', code: 'KIX', off: 115, st: 'scheduled', intl: true, gate: '12' },
        { al: 'TW', no: '211', city: '후쿠오카', code: 'FUK', off: 150, st: 'canceled', intl: true, gate: '13' },
        { al: 'LJ', no: '361', city: '제주', code: 'CJU', off: 185, st: 'ontime', gate: '7' }
      ],
      arr: [
        { al: '7C', no: '802', city: '제주', code: 'CJU', off: -50, st: 'arrived', gate: '3', car: '1' },
        { al: 'TW', no: '804', city: '제주', code: 'CJU', off: -15, st: 'arrived', gate: '5', car: '2' },
        { al: '7C', no: '806', city: '제주', code: 'CJU', off: 15, st: 'delayed', delay: 15, gate: '4', car: '3' },
        { al: 'LJ', no: '352', city: '제주', code: 'CJU', off: 50, st: 'scheduled', gate: '6', car: '4' },
        { al: 'TW', no: '202', city: '도쿄/나리타', code: 'NRT', off: 85, st: 'scheduled', intl: true, gate: '11', car: '6' },
        { al: '7C', no: '1202', city: '오사카/간사이', code: 'KIX', off: 120, st: 'scheduled', intl: true, gate: '12', car: '5' },
        { al: 'TW', no: '212', city: '후쿠오카', code: 'FUK', off: 155, st: 'canceled', intl: true, gate: '13', car: '' },
        { al: 'LJ', no: '362', city: '제주', code: 'CJU', off: 190, st: 'ontime', gate: '7', car: '7' }
      ]
    },
    TAE: {
      dep: [
        { al: '7C', no: '701', city: '제주', code: 'CJU', off: -50, st: 'departed', gate: '2' },
        { al: 'TW', no: '703', city: '제주', code: 'CJU', off: -15, st: 'boarding', gate: '4' },
        { al: 'LJ', no: '311', city: '제주', code: 'CJU', off: 15, st: 'delayed', delay: 30, gate: '3' },
        { al: '7C', no: '705', city: '제주', code: 'CJU', off: 50, st: 'scheduled', gate: '5' },
        { al: 'TW', no: '231', city: '도쿄/나리타', code: 'NRT', off: 85, st: 'scheduled', intl: true, gate: '9' },
        { al: 'LJ', no: '321', city: '오사카/간사이', code: 'KIX', off: 120, st: 'scheduled', intl: true, gate: '10' },
        { al: 'TW', no: '241', city: '타이베이', code: 'TPE', off: 155, st: 'canceled', intl: true, gate: '11' },
        { al: '7C', no: '711', city: '제주', code: 'CJU', off: 190, st: 'ontime', gate: '6' }
      ],
      arr: [
        { al: '7C', no: '702', city: '제주', code: 'CJU', off: -45, st: 'arrived', gate: '2', car: '1' },
        { al: 'TW', no: '704', city: '제주', code: 'CJU', off: -10, st: 'arrived', gate: '4', car: '2' },
        { al: 'LJ', no: '312', city: '제주', code: 'CJU', off: 20, st: 'delayed', delay: 20, gate: '3', car: '3' },
        { al: '7C', no: '706', city: '제주', code: 'CJU', off: 55, st: 'scheduled', gate: '5', car: '4' },
        { al: 'TW', no: '232', city: '도쿄/나리타', code: 'NRT', off: 90, st: 'scheduled', intl: true, gate: '9', car: '6' },
        { al: 'LJ', no: '322', city: '오사카/간사이', code: 'KIX', off: 125, st: 'scheduled', intl: true, gate: '10', car: '5' },
        { al: 'TW', no: '242', city: '타이베이', code: 'TPE', off: 160, st: 'canceled', intl: true, gate: '11', car: '' },
        { al: '7C', no: '712', city: '제주', code: 'CJU', off: 195, st: 'ontime', gate: '6', car: '7' }
      ]
    },
    KWJ: {
      dep: [
        { al: 'KE', no: '1601', city: '제주', code: 'CJU', off: -45, st: 'departed', gate: '1' },
        { al: 'OZ', no: '8701', city: '제주', code: 'CJU', off: -10, st: 'boarding', gate: '3' },
        { al: '7C', no: '401', city: '제주', code: 'CJU', off: 20, st: 'delayed', delay: 20, gate: '2' },
        { al: 'TW', no: '401', city: '제주', code: 'CJU', off: 55, st: 'scheduled', gate: '4' },
        { al: 'LJ', no: '401', city: '제주', code: 'CJU', off: 90, st: 'scheduled', gate: '5' },
        { al: 'KE', no: '1603', city: '김포', code: 'GMP', off: 125, st: 'ontime', gate: '1' },
        { al: 'OZ', no: '8703', city: '김포', code: 'GMP', off: 160, st: 'scheduled', gate: '3' },
        { al: '7C', no: '403', city: '제주', code: 'CJU', off: 195, st: 'canceled', gate: '2' }
      ],
      arr: [
        { al: 'KE', no: '1602', city: '제주', code: 'CJU', off: -40, st: 'arrived', gate: '1', car: '1' },
        { al: 'OZ', no: '8702', city: '제주', code: 'CJU', off: -5, st: 'arrived', gate: '3', car: '2' },
        { al: '7C', no: '402', city: '제주', code: 'CJU', off: 25, st: 'delayed', delay: 15, gate: '2', car: '3' },
        { al: 'TW', no: '402', city: '제주', code: 'CJU', off: 60, st: 'scheduled', gate: '4', car: '4' },
        { al: 'LJ', no: '402', city: '제주', code: 'CJU', off: 95, st: 'scheduled', gate: '5', car: '5' },
        { al: 'KE', no: '1604', city: '김포', code: 'GMP', off: 130, st: 'ontime', gate: '1', car: '1' },
        { al: 'OZ', no: '8704', city: '김포', code: 'GMP', off: 165, st: 'scheduled', gate: '3', car: '2' },
        { al: '7C', no: '404', city: '제주', code: 'CJU', off: 200, st: 'canceled', gate: '2', car: '' }
      ]
    },
    MWX: {
      dep: [
        { al: 'LJ', no: '451', city: '제주', code: 'CJU', off: -40, st: 'departed', gate: '1' },
        { al: '7C', no: '451', city: '제주', code: 'CJU', off: -5, st: 'boarding', gate: '2' },
        { al: 'TW', no: '451', city: '제주', code: 'CJU', off: 25, st: 'delayed', delay: 25, gate: '3' },
        { al: 'LJ', no: '461', city: '도쿄/나리타', code: 'NRT', off: 60, st: 'scheduled', intl: true, gate: '5' },
        { al: '7C', no: '461', city: '오사카/간사이', code: 'KIX', off: 95, st: 'scheduled', intl: true, gate: '6' },
        { al: 'TW', no: '461', city: '후쿠오카', code: 'FUK', off: 130, st: 'canceled', intl: true, gate: '7' },
        { al: 'LJ', no: '471', city: '제주', code: 'CJU', off: 165, st: 'scheduled', gate: '1' },
        { al: '7C', no: '471', city: '제주', code: 'CJU', off: 200, st: 'ontime', gate: '2' }
      ],
      arr: [
        { al: 'LJ', no: '452', city: '제주', code: 'CJU', off: -35, st: 'arrived', gate: '1', car: '1' },
        { al: '7C', no: '452', city: '제주', code: 'CJU', off: 0, st: 'arrived', gate: '2', car: '2' },
        { al: 'TW', no: '452', city: '제주', code: 'CJU', off: 30, st: 'delayed', delay: 20, gate: '3', car: '3' },
        { al: 'LJ', no: '462', city: '도쿄/나리타', code: 'NRT', off: 65, st: 'scheduled', intl: true, gate: '5', car: '5' },
        { al: '7C', no: '462', city: '오사카/간사이', code: 'KIX', off: 100, st: 'scheduled', intl: true, gate: '6', car: '4' },
        { al: 'TW', no: '462', city: '후쿠오카', code: 'FUK', off: 135, st: 'canceled', intl: true, gate: '7', car: '' },
        { al: 'LJ', no: '472', city: '제주', code: 'CJU', off: 170, st: 'scheduled', gate: '1', car: '1' },
        { al: '7C', no: '472', city: '제주', code: 'CJU', off: 205, st: 'ontime', gate: '2', car: '2' }
      ]
    }
  };

  var CITY_EN = {
    '뉴욕': 'New York',
    '도쿄/나리타': 'Tokyo Narita',
    '도쿄/하네다': 'Tokyo Haneda',
    '오사카/간사이': 'Osaka Kansai',
    '방콕': 'Bangkok',
    '후쿠오카': 'Fukuoka',
    '상하이/푸둥': 'Shanghai Pudong',
    '다낭': 'Da Nang',
    '싱가포르': 'Singapore',
    '애틀랜타': 'Atlanta',
    '코타키나발루': 'Kota Kinabalu',
    '로스앤젤레스': 'Los Angeles',
    '광저우': 'Guangzhou',
    '제주': 'Jeju',
    '부산/김해': 'Busan Gimhae',
    '김포': 'Gimpo',
    '베이징': 'Beijing',
    '타이베이': 'Taipei'
  };

  function clockOf(minutes) {
    var m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return (m < 600 ? '0' : '') + Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60);
  }

  function clockHHMM(minutes) {
    var m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    var hh = Math.floor(m / 60);
    var mm = m % 60;
    return (hh < 10 ? '0' : '') + hh + (mm < 10 ? '0' : '') + mm;
  }

  function kstMinutesOf(now) {
    var date = now instanceof Date ? now : new Date(now || Date.now());
    var kst = new Date(date.getTime() + 9 * 3600 * 1000);
    return kst.getUTCHours() * 60 + kst.getUTCMinutes();
  }

  function buildSampleFlights(airport, direction, now) {
    var table = SAMPLE_ROWS[String(airport || '').toUpperCase()];
    if (!table) return [];
    var rows = table[direction === 'arr' ? 'arr' : 'dep'] || [];
    var nowMinutes = kstMinutesOf(now);
    var flights = [];

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var scheduled = ((nowMinutes + row.off) % 1440 + 1440) % 1440;
      var delay = row.st === 'delayed' ? (row.delay || 20) : 0;
      var estimated = delay ? scheduled + delay : scheduled;
      var intl = !!row.intl;
      var terminalCode = '';
      var terminalShort = '';
      var terminalLabel = '';
      if (row.term) {
        terminalCode = row.term;
        terminalShort = row.term;
        terminalLabel = row.term === 'T1' ? '제1여객터미널' : '제2여객터미널';
      } else if (String(airport).toUpperCase() !== 'ICN') {
        terminalCode = intl ? 'INT' : 'DOM';
        terminalShort = intl ? '국제선' : '국내선';
        terminalLabel = intl ? '국제선 청사' : '국내선 청사';
      }

      flights.push({
        id: 'sample-' + airport + '-' + direction + '-' + i,
        airport: String(airport).toUpperCase(),
        direction: direction === 'arr' ? 'arr' : 'dep',
        flightNo: row.al + row.no,
        airlineCode: row.al,
        airlineName: (global.AIRLINES && global.AIRLINES[row.al]) || row.al,
        city: row.city,
        cityEn: CITY_EN[row.city] || '',
        cityCode: row.code,
        terminalCode: terminalCode,
        terminalShort: terminalShort,
        terminalLabel: terminalLabel,
        line: intl ? '국제' : '국내',
        scheduled: clockHHMM(scheduled),
        scheduledMinutes: scheduled,
        estimated: delay ? clockHHMM(estimated) : '',
        effectiveMinutes: estimated,
        delayMinutes: delay,
        earlyMinutes: 0,
        status: row.st,
        statusText: '',
        gate: row.gate || '',
        carousel: row.car || '',
        counter: row.counter || '',
        exit: '',
        codeshare: false,
        masterFlightNo: '',
        date: '',
        demo: true,
        source: 'sample',
        timeLabel: clockOf(scheduled)
      });
    }

    flights.sort(function (a, b) {
      if (a.scheduledMinutes !== b.scheduledMinutes) return a.scheduledMinutes - b.scheduledMinutes;
      return a.flightNo < b.flightNo ? -1 : 1;
    });
    return flights;
  }

  global.SampleData = {
    rows: SAMPLE_ROWS,
    build: buildSampleFlights,
    cityEn: CITY_EN
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
