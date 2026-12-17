/* =========================================================================
   에어픽(AirPick) — 공공데이터 운항정보 어댑터
   -------------------------------------------------------------------------
   지원 API
     1) 인천국제공항공사 여객편 운항현황 (StatusOfPassengerFlightsOdp)
        · getPassengerDeparturesOdp / getPassengerArrivalsOdp
     2) 한국공항공사 항공기 운항정보 (FlightStatusList · getFlightStatusList, 레거시)
     3) 한국공항공사 실시간 항공기 운항정보 GW
        · https://apis.data.go.kr/B551178/flight-status/depart | /arrival

   이 파일은 화면(app.js)과 테스트(tests/)가 함께 쓰는 순수 로직만 담습니다.
   DOM을 건드리지 않으므로 Node·quickjs 같은 실행기에서도 그대로 검증할 수 있습니다.
   ========================================================================= */
(function (global) {
  'use strict';

  var IIAC_BASE = 'https://apis.data.go.kr/B551177/StatusOfPassengerFlightsOdp';
  var KAC_GW_BASE = 'https://apis.data.go.kr/B551178/flight-status';
  var KAC_LEGACY_BASE = 'https://openapi.airport.co.kr/service/rest/FlightStatusList';

  /* 운항 상태 기준정보 -------------------------------------------------- */
  var STATUS_META = {
    scheduled: { label: '예정', cls: 'is-scheduled', group: 'normal' },
    ontime: { label: '정시', cls: 'is-ontime', group: 'normal' },
    ready: { label: '탑승준비', cls: 'is-ready', group: 'active' },
    boarding: { label: '탑승중', cls: 'is-active', group: 'active' },
    checkin: { label: '체크인', cls: 'is-checkin', group: 'active' },
    closing: { label: '탑승마감', cls: 'is-active', group: 'active' },
    departed: { label: '출발', cls: 'is-active', group: 'active' },
    arrived: { label: '도착', cls: 'is-active', group: 'active' },
    delayed: { label: '지연', cls: 'is-delayed', group: 'delayed' },
    diverted: { label: '회항', cls: 'is-delayed', group: 'delayed' },
    canceled: { label: '결항', cls: 'is-canceled', group: 'canceled' }
  };

  var STATUS_FILTERS = [
    { id: 'all', label: '전체', desc: '모든 항공편' },
    { id: 'normal', label: '운항중/정시', desc: '예정·정시 운항' },
    { id: 'delayed', label: '지연', desc: '지연·회항' },
    { id: 'canceled', label: '결항', desc: '결항' },
    { id: 'active', label: '탑승/출발/도착', desc: '탑승·출발·도착 진행' }
  ];

  /* 문자열/시간 도우미 -------------------------------------------------- */
  function str(value) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/\u00a0/g, ' ').trim();
  }

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function clockFromMinutes(minutes) {
    var m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + pad2(m % 60);
  }

  /* HHMM, HMM, YYYYMMDDHHMM, 'YYYY-MM-DD HH:MM' 등을 모두 받아들입니다. */
  function clockInfo(value) {
    var digits = str(value).replace(/[^0-9]/g, '');
    var date = '';
    if (digits.length >= 12) {
      date = digits.slice(0, 8);
      digits = digits.slice(8);
    } else if (digits.length === 8) {
      /* 날짜만 있는 값(YYYYMMDD)은 시각으로 보지 않습니다. */
      date = digits;
      digits = '';
    }
    if (digits.length === 3) digits = '0' + digits;
    if (digits.length !== 4) return null;
    var hh = parseInt(digits.slice(0, 2), 10);
    var mm = parseInt(digits.slice(2), 10);
    if (isNaN(hh) || isNaN(mm) || hh > 23 || mm > 59) return null;
    return { hhmm: pad2(hh) + pad2(mm), minutes: hh * 60 + mm, date: date };
  }

  /* 표시용 시각 (HHMM → HH:MM) */
  function clockText(value) {
    var info = clockInfo(value);
    return info ? info.hhmm.slice(0, 2) + ':' + info.hhmm.slice(2) : '';
  }

  /* 체크인 카운터 표기 정리 ------------------------------------------------
     실제 응답은 'A B C D F H J'(구역 나열), 'H01-H18'·'L13-L36'(범위),
     'J01-J09' 처럼 내려옵니다. 화면·공유 문구에서 읽기 좋게 다듬습니다. */
  function counterText(raw) {
    var text = str(raw).replace(/\s+/g, ' ').trim().toUpperCase();
    if (!text) return '';
    if (/^[A-Z]( [A-Z])+$/.test(text)) return text.split(' ').join('·');
    return text.replace(/([A-Z]?\d{1,3})\s*[-~]\s*([A-Z]?\d{1,3})/g, '$1~$2');
  }

  /* 입국장(출구) 표기: 'B' · '국내선' 그대로, 한 글자 소문자는 대문자로 */
  function exitText(raw) {
    var text = str(raw);
    if (!text) return '';
    return /^[a-z]$/.test(text) ? text.toUpperCase() : text;
  }

  /* 경유지(IIAC 응답의 firstopover ~ tenstopover) -------------------------- */
  var STOP_KEYS = ['firstopover', 'secstopover', 'thistopover', 'foustopover', 'fifstopover',
    'sixstopover', 'sevstopover', 'eigstopover', 'ninstopover', 'tenstopover'];

  function stopsOf(raw) {
    var list = [];
    for (var i = 0; i < STOP_KEYS.length; i++) {
      var code = str(raw[STOP_KEYS[i]]).toUpperCase();
      if (!code) continue;
      list.push({ code: code, name: str(raw[STOP_KEYS[i].replace('over', 'overname')]) });
    }
    return list;
  }

  function kstDate(now) {
    var d = now instanceof Date ? now : new Date(now || Date.now());
    var kst = new Date(d.getTime() + 9 * 3600 * 1000);
    return String(kst.getUTCFullYear()) + pad2(kst.getUTCMonth() + 1) + pad2(kst.getUTCDate());
  }

  function kstMinutes(now) {
    var d = now instanceof Date ? now : new Date(now || Date.now());
    var kst = new Date(d.getTime() + 9 * 3600 * 1000);
    return kst.getUTCHours() * 60 + kst.getUTCMinutes();
  }

  function isoToYmd(value) {
    /* '2022/06/29' · '2026-12-17' · '20261217' 모두 YYYYMMDD 로 */
    var digits = str(value).replace(/[^0-9]/g, '');
    return digits.length >= 8 ? digits.slice(0, 8) : '';
  }

  /* 예정/변경 시각 차이 계산 (자정을 넘기는 야간편 보정) ---------------- */
  function estimateInfo(schedMinutes, estMinutes) {
    if (typeof schedMinutes !== 'number') return { effective: null, delay: 0, early: 0 };
    if (typeof estMinutes !== 'number' || estMinutes === schedMinutes) {
      return { effective: schedMinutes, delay: 0, early: 0 };
    }
    var diff = estMinutes - schedMinutes;
    if (diff < -720) diff += 1440; /* 23:50 예정 → 00:35 도착 */
    if (diff > 720) diff -= 1440;
    return {
      effective: schedMinutes + diff,
      delay: diff > 0 ? diff : 0,
      early: diff < 0 ? -diff : 0
    };
  }

  /* XML → 객체 (외부 라이브러리 없이 동작) --------------------------------- */
  function decodeEntities(text) {
    return String(text).replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, function (m, ent) {
      if (ent === 'amp') return '&';
      if (ent === 'lt') return '<';
      if (ent === 'gt') return '>';
      if (ent === 'quot') return '"';
      if (ent === 'apos') return "'";
      if (ent.charAt(0) === '#') {
        var code = ent.charAt(1).toLowerCase() === 'x'
          ? parseInt(ent.slice(2), 16)
          : parseInt(ent.slice(1), 10);
        if (!isNaN(code)) {
          try {
            return String.fromCodePoint(code);
          } catch (e) {
            return m;
          }
        }
      }
      return m;
    });
  }

  function addChild(parent, name, child) {
    if (!Object.prototype.hasOwnProperty.call(parent, name)) {
      parent[name] = child;
    } else if (Array.isArray(parent[name])) {
      parent[name].push(child);
    } else {
      parent[name] = [parent[name], child];
    }
  }

  function addText(node, chunk) {
    if (!chunk) return;
    var text = decodeEntities(chunk.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
    if (!text.trim()) return;
    node._text = node._text ? node._text + text : text;
  }

  function collapse(node) {
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) node[i] = collapse(node[i]);
      return node;
    }
    if (!node || typeof node !== 'object') return node;
    var keys = Object.keys(node);
    if (keys.length === 1 && keys[0] === '_text') return node._text.trim();
    for (var k = 0; k < keys.length; k++) {
      if (keys[k] === '_text') {
        node._text = String(node._text).trim();
      } else {
        node[keys[k]] = collapse(node[keys[k]]);
      }
    }
    return node;
  }

  function parseXml(text) {
    var source = String(text || '')
      .replace(/<\?xml[\s\S]*?\?>/g, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<!DOCTYPE[^>]*>/gi, '');
    var wrapper = {};
    var stack = [wrapper];
    var re = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
    var lastIndex = 0;
    var match;
    while ((match = re.exec(source)) !== null) {
      addText(stack[stack.length - 1], source.slice(lastIndex, match.index));
      lastIndex = re.lastIndex;
      if (match[1] === '/') {
        if (stack.length > 1) stack.pop();
        continue;
      }
      var node = {};
      addChild(stack[stack.length - 1], match[2], node);
      if (!match[4]) stack.push(node);
    }
    addText(stack[stack.length - 1], source.slice(lastIndex));
    var collapsed = collapse(wrapper);
    var keys = Object.keys(collapsed);
    if (keys.length === 1) return collapsed[keys[0]];
    return collapsed;
  }

  /* 응답 봉투 해석 -------------------------------------------------------- */
  function unwrapBody(input) {
    var value = input;
    for (var depth = 0; depth < 4; depth++) {
      if (typeof value === 'string') {
        var text = value.trim();
        if (!text) throw new Error('응답이 비어 있습니다.');
        if (text.charAt(0) === '{' || text.charAt(0) === '[') {
          value = JSON.parse(text);
        } else if (text.charAt(0) === '<') {
          value = parseXml(text);
        } else {
          throw new Error('해석할 수 없는 응답 형식입니다.');
        }
        continue;
      }
      /* Worker 봉투 { ok, source, body } */
      if (value && typeof value === 'object' &&
          Object.prototype.hasOwnProperty.call(value, 'body') &&
          Object.prototype.hasOwnProperty.call(value, 'ok')) {
        value = value.body;
        continue;
      }
      break;
    }
    return value;
  }

  function itemsOf(body) {
    if (!body || typeof body !== 'object') return [];
    var holder = body.items;
    if (Array.isArray(holder)) return holder;
    if (holder && typeof holder === 'object') {
      if (Array.isArray(holder.item)) return holder.item;
      if (holder.item !== undefined && holder.item !== null && holder.item !== '') return [holder.item];
      return [];
    }
    if (Array.isArray(body.item)) return body.item;
    if (body.item !== undefined && body.item !== null && body.item !== '') return [body.item];
    return [];
  }

  /* 운항 상태 문자열 → 표준 코드 ----------------------------------------- */
  var STATUS_PATTERNS = [
    [/결항|운항\s*취소|cancel/i, 'canceled'],
    [/회항|divert/i, 'diverted'],
    [/지연|delay/i, 'delayed'],
    [/탑승\s*마감|게이트\s*마감|마감\s*예정|final\s*call|gate\s*clos/i, 'closing'],
    [/탑승\s*중|탑승중|boarding/i, 'boarding'],
    [/탑승\s*준비|탑승준비|boarding\s*(soon|prep)/i, 'ready'],
    [/체크인\s*오픈|수속\s*중|check-?in\s*(open|progress)/i, 'checkin'],
    [/출발\s*준비|준비|scheduled|예정|on\s*schedule/i, 'scheduled'],
    [/출발|depart|take\s*off/i, 'departed'],
    [/도착|착륙|arriv|landed/i, 'arrived'],
    [/정시|on\s*time/i, 'ontime']
  ];

  function statusFromText(text, direction) {
    var value = str(text);
    if (!value) return 'scheduled';
    for (var i = 0; i < STATUS_PATTERNS.length; i++) {
      if (STATUS_PATTERNS[i][0].test(value)) return STATUS_PATTERNS[i][1];
    }
    return direction === 'arr' ? 'scheduled' : 'scheduled';
  }

  function badgeFor(status, delayMinutes) {
    var meta = STATUS_META[status] || STATUS_META.scheduled;
    var label = meta.label;
    if (status === 'delayed' && delayMinutes > 0) label = '지연 ' + delayMinutes + '분';
    return { status: status, label: label, cls: meta.cls, group: meta.group };
  }

  /* 터미널 표기 정리 ------------------------------------------------------ */
  function terminalInfo(raw, line, airport) {
    var value = str(raw).toUpperCase();
    var flightLine = str(line);
    if (value === 'P01' || value === 'T1' || value === '1' || value === 'P1') {
      return { code: 'T1', short: 'T1', label: '제1여객터미널' };
    }
    if (value === 'P03' || value === 'T2' || value === '2' || value === 'P3') {
      return { code: 'T2', short: 'T2', label: '제2여객터미널' };
    }
    if (value === 'P02') {
      return { code: 'T1', short: 'T1', label: '제1여객터미널 탑승동' };
    }
    if (value.indexOf('제1') === 0) return { code: 'T1', short: 'T1', label: '제1여객터미널' };
    if (value.indexOf('제2') === 0) return { code: 'T2', short: 'T2', label: '제2여객터미널' };
    if (flightLine === '국내') return { code: 'DOM', short: '국내선', label: '국내선 청사' };
    if (flightLine === '국제') return { code: 'INT', short: '국제선', label: '국제선 청사' };
    if (str(airport).toUpperCase() !== 'ICN' && !value) {
      return { code: '', short: '', label: '' };
    }
    return { code: '', short: value ? value.slice(0, 4) : '', label: value };
  }

  /* 예정 시각과 변경(예상) 시각의 차이 ------------------------------------
     실제 응답은 거의 모든 편의 예상 시각이 몇 분씩 다르게 내려오므로,
     공항 현장 안내처럼 10분 이상 차이 나거나 운항 상태가 '지연'인 경우만
     '시간 변경'으로 강조합니다. 그보다 작은 차이는 상세(핀) 카드에서
     '예상' 시각으로만 보여 줍니다. */
  var CHANGE_MINUTES = 10;

  function changeInfo(flight, minMinutes) {
    var threshold = typeof minMinutes === 'number' ? minMinutes : CHANGE_MINUTES;
    var base = {
      changed: false, late: false, early: false, minutes: 0, delta: 0,
      text: '', estimated: '', threshold: threshold
    };
    if (!flight) return base;
    var sched = clockInfo(flight.scheduled);
    var est = clockInfo(flight.estimated);
    if (!sched || !est) return base;
    var diff = est.minutes - sched.minutes;
    if (diff < -720) diff += 1440;
    if (diff > 720) diff -= 1440;
    if (!diff) return base;
    var late = diff > 0;
    return {
      changed: Math.abs(diff) >= threshold || (late && flight.status === 'delayed'),
      late: late,
      early: !late,
      minutes: Math.abs(diff),
      delta: diff,
      text: late ? diff + '분 지연' : (-diff) + '분 빠름',
      estimated: est.hhmm,
      threshold: threshold
    };
  }

  /* 카톡·메신저 공유용 한 줄 요약 -----------------------------------------
     예) [KE011] 인천 T2 · 19:40 출발 (예상 20:05) · 체크인 H01~H18 · 게이트 232 */
  function summaryLine(flight, opts) {
    opts = opts || {};
    if (!flight) return '';
    var time = clockText(flight.scheduled);
    if (!time) return '';
    var name = str(opts.airportName || opts.airport || flight.airport);
    var head = '[' + str(flight.flightNo) + ']';
    if (name) head += ' ' + name;
    if (flight.terminalShort) head += ' ' + flight.terminalShort;

    var line = time + (flight.direction === 'arr' ? ' 도착' : ' 출발');
    var change = changeInfo(flight);
    if (flight.status === 'canceled') line += ' (결항)';
    else if (flight.status === 'diverted') line += ' (회항)';
    else if (change.estimated) line += ' (예상 ' + clockText(change.estimated) + ')';

    var details = [];
    if (flight.direction === 'arr') {
      if (flight.gate) details.push('게이트 ' + flight.gate);
      if (flight.carousel) details.push('수하물 ' + flight.carousel + '번');
      if (flight.exit) details.push('입국장 ' + flight.exit);
    } else {
      if (flight.counter) details.push('체크인 ' + flight.counter);
      if (flight.gate) details.push('게이트 ' + flight.gate);
    }
    return [head, line].concat(details).join(' · ');
  }

  /* 단일 항목 정규화 ------------------------------------------------------ */
  function normalizeOne(raw, ctx) {
    if (!raw || typeof raw !== 'object') return null;
    ctx = ctx || {};

    var flightNo = str(raw.flightId || raw.flightid || raw.airFln || raw.flightNo || raw.fnm || raw.flight);
    if (!flightNo) return null;

    /* 레거시(openapi.airport.co.kr) XML 응답은 airFln/arrivedKor 같은 이름을 씁니다.
       GW 응답도 io/rmkKor 를 갖고 있으므로 그것으로 레거시를 판별하지 않습니다. */
    var legacyKac = raw.airFln !== undefined || raw.arrivedKor !== undefined || raw.boardingKor !== undefined;
    var io = str(raw.io).toUpperCase();
    var direction = io === 'O' ? 'dep' : (io === 'I' ? 'arr' : (ctx.direction === 'arr' ? 'arr' : 'dep'));

    var schedRaw = raw.scheduleDateTime !== undefined ? raw.scheduleDateTime
      : (raw.scheduledatetime !== undefined ? raw.scheduledatetime
        : (raw.std !== undefined ? raw.std : (raw.scheduledTime !== undefined ? raw.scheduledTime : raw.st)));
    var estRaw = raw.estimatedDateTime !== undefined ? raw.estimatedDateTime
      : (raw.estimateddatetime !== undefined ? raw.estimateddatetime
        : (raw.etd !== undefined ? raw.etd : (raw.estimatedTime !== undefined ? raw.estimatedTime : raw.et)));

    var schedInfo = clockInfo(schedRaw);
    var estInfo = clockInfo(estRaw);
    if (!schedInfo) return null;
    /* 결항 편은 변경시간이 '0000'으로 오는 경우가 많습니다. 이는 시각이 아니라 값 없음입니다. */
    var estMinutes = estInfo && !(estInfo.minutes === 0 && schedInfo.minutes > 60) ? estInfo.minutes : null;
    var timing = estimateInfo(schedInfo.minutes, estMinutes);

    var lineRaw = str(raw.line);
    var line = lineRaw === '국내' || str(raw.typeOfFlight).toUpperCase() === 'D' ? '국내' : (lineRaw || '');
    var terminal = terminalInfo(raw.terminalId || raw.terminalid || raw.terminal, line, ctx.airport);

    var counterpart = '';
    var counterpartEn = '';
    var counterpartCode = '';
    var facility = '';
    if (legacyKac) {
      counterpart = direction === 'dep' ? str(raw.arrivedKor) : str(raw.boardingKor);
      counterpartEn = direction === 'dep' ? str(raw.arrivedEng) : str(raw.boardingEng);
      counterpartCode = str(raw.city).toUpperCase();
      facility = str(raw.airport).toUpperCase();
    } else {
      counterpart = str(raw.airport || raw.airportName || raw.cityName ||
        (direction === 'dep' ? raw.arrAirport : raw.depAirport));
      counterpartEn = str(raw.airportEn || raw.cityNameEn ||
        (direction === 'dep' ? raw.arrAirportEng : raw.depAirportEng));
      counterpartCode = str(raw.airportCode || raw.cityCode || raw.city ||
        (direction === 'dep' ? raw.arrvAirportCode : raw.depAirportCode)).toUpperCase();
      facility = str(ctx.airport).toUpperCase();
    }

    var statusText = str(raw.remark || raw.rmkKor || raw.rmk || raw.status || '');
    var status = statusFromText(statusText, direction);

    var codeshareRaw = str(raw.codeshare).toLowerCase();
    var codeshare = codeshareRaw === 'slave' || codeshareRaw === 'y' || codeshareRaw === 's';

    return {
      id: [ctx.airport || facility, direction, flightNo, schedInfo.hhmm, counterpartCode].join('-'),
      airport: ctx.airport || facility,
      facility: facility,
      direction: direction,
      flightNo: flightNo,
      airlineCode: str(raw.airlineCode || raw.fnAirline || flightNo.slice(0, 2)).toUpperCase(),
      airlineName: str(raw.airline || raw.airlineKorean || raw.airlineName),
      city: counterpart,
      cityEn: counterpartEn,
      cityCode: counterpartCode,
      terminalCode: terminal.code,
      terminalShort: terminal.short,
      terminalLabel: terminal.label,
      line: line,
      scheduled: schedInfo.hhmm,
      scheduledMinutes: schedInfo.minutes,
      estimated: estMinutes !== null ? estInfo.hhmm : '',
      effectiveMinutes: timing.effective,
      delayMinutes: timing.delay,
      earlyMinutes: timing.early,
      status: status,
      statusText: statusText,
      gate: str(raw.gatenumber || raw.gate || raw.boardGate),
      carousel: str(raw.carousel || raw.baggage || raw.carouselNo),
      counter: counterText(raw.chkinrange || raw.checkInRange || raw.counter || raw.checkinCounter),
      exit: exitText(raw.exitnumber || raw.exit || ''),
      stops: stopsOf(raw),
      codeshare: codeshare,
      masterFlightNo: str(raw.masterflightid || raw.masterFlightId),
      date: schedInfo.date || isoToYmd(raw.flightDate),
      note: str(raw.remark || raw.rmkKor || ''),
      source: ctx.source || ''
    };
  }

  /* 응답 전체 정규화 ------------------------------------------------------ */
  function normalizeResponse(payload, ctx) {
    ctx = ctx || {};
    var envelope = payload && typeof payload === 'object' ? payload : null;
    var source = (envelope && envelope.source) || ctx.source || '';

    if (envelope && envelope.ok === false) {
      return {
        ok: false,
        source: source,
        resultCode: str(envelope.error || 'UPSTREAM_ERROR'),
        resultMsg: str(envelope.message || '운항정보를 불러오지 못했습니다.'),
        flights: [],
        totalCount: 0
      };
    }

    var bodyInput = envelope && Object.prototype.hasOwnProperty.call(envelope, 'body')
      ? envelope.body
      : payload;
    var root;
    try {
      root = unwrapBody(bodyInput);
    } catch (err) {
      return {
        ok: false, source: source, resultCode: 'PARSE_ERROR',
        resultMsg: err && err.message ? err.message : '응답을 해석하지 못했습니다.',
        flights: [], totalCount: 0
      };
    }

    if (root && root.OpenAPI_ServiceResponse) {
      var cmm = root.OpenAPI_ServiceResponse.cmmMsgHeader || {};
      return {
        ok: false,
        source: source,
        resultCode: str(cmm.returnReasonCode),
        resultMsg: str(cmm.returnAuthMsg || cmm.errMsg || 'API 오류'),
        flights: [],
        totalCount: 0
      };
    }

    var response = root && root.response ? root.response : root;
    var header = (response && response.header) || {};
    var resultCode = str(header.resultCode || '00');
    var resultMsg = str(header.resultMsg || '');
    var body = (response && response.body) || {};
    var rows = itemsOf(body);
    var flights = [];

    for (var i = 0; i < rows.length; i++) {
      var rowCtx = {
        airport: ctx.airport,
        direction: ctx.direction,
        source: source || ctx.source
      };
      var flight = normalizeOne(rows[i], rowCtx);
      if (!flight) continue;
      if (ctx.direction && flight.direction !== ctx.direction) continue;
      if (ctx.date && flight.date && flight.date !== ctx.date) continue;
      if (ctx.airport && flight.facility && flight.facility.length === 3 &&
          flight.facility !== String(ctx.airport).toUpperCase()) continue;
      flights.push(flight);
    }

    flights.sort(function (a, b) {
      if (a.scheduledMinutes !== b.scheduledMinutes) return a.scheduledMinutes - b.scheduledMinutes;
      return a.flightNo < b.flightNo ? -1 : (a.flightNo > b.flightNo ? 1 : 0);
    });

    var ok = resultCode === '00' || resultCode === '' || flights.length > 0;
    return {
      ok: ok,
      source: source,
      airport: ctx.airport || '',
      direction: ctx.direction || '',
      resultCode: resultCode,
      resultMsg: resultMsg,
      totalCount: toInt(body.totalCount, flights.length),
      flights: flights
    };
  }

  /* 업스트림 요청 계획 (Worker와 동일한 규칙 — 테스트로 일치 여부를 검사) --- */
  function buildUpstreamRequest(opts) {
    opts = opts || {};
    var cfg = opts.cfg || (global && global.CONFIG) || {};
    var airport = str(opts.airport || 'ICN').toUpperCase();
    var direction = opts.direction === 'arr' ? 'arr' : 'dep';
    var now = opts.now ? new Date(opts.now) : new Date();
    var before = toInt(cfg.WINDOW_BEFORE_MIN, 60);
    var after = toInt(cfg.WINDOW_AFTER_MIN, 360);
    var nowMinutes = kstMinutes(now);
    var fromMinutes = nowMinutes - before;
    var toMinutes = nowMinutes + after;
    var from = clockFromMinutes(fromMinutes);
    var to = clockFromMinutes(toMinutes);
    var crossed = toMinutes <= fromMinutes || toMinutes >= 1440 || fromMinutes < 0;
    if (crossed) {
      from = '0000';
      to = '2400';
    }
    var date = kstDate(now);
    var source = opts.source || (airport === 'ICN' ? 'iiac' : 'kac');
    var kacMode = opts.kacMode || cfg.KAC_MODE || 'gw';

    if (source === 'iiac') {
      return {
        source: 'iiac',
        method: 'GET',
        base: IIAC_BASE,
        op: direction === 'dep' ? 'getPassengerDeparturesOdp' : 'getPassengerArrivalsOdp',
        params: { type: 'json', lang: 'K', from_time: from, to_time: to },
        url: IIAC_BASE + '/' + (direction === 'dep' ? 'getPassengerDeparturesOdp' : 'getPassengerArrivalsOdp')
      };
    }

    if (kacMode === 'legacy') {
      return {
        source: 'kac',
        mode: 'legacy',
        method: 'GET',
        base: KAC_LEGACY_BASE,
        op: 'getFlightStatusList',
        params: {
          ServiceKey: '{SERVICE_KEY}',
          numOfRows: 400,
          pageNo: 1,
          schAirCode: airport,
          schDate: date
        },
        url: KAC_LEGACY_BASE + '/getFlightStatusList'
      };
    }

    return {
      source: 'kac',
      mode: 'gw',
      method: 'GET',
      base: KAC_GW_BASE,
      op: direction === 'dep' ? 'depart' : 'arrival',
      params: {
        serviceKey: '{SERVICE_KEY}',
        type: 'json',
        numOfRows: 100,
        pageNo: 1,
        searchday: date,
        airport_code: airport,
        from_time: from,
        to_time: to
      },
      url: KAC_GW_BASE + '/' + (direction === 'dep' ? 'depart' : 'arrival')
    };
  }

  function buildProxyQuery(params) {
    var order = ['airport', 'dir', 'from', 'to', 'date'];
    var parts = [];
    for (var i = 0; i < order.length; i++) {
      var key = order[i];
      var value = params && params[key];
      if (value === undefined || value === null || value === '') continue;
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
    }
    return parts.join('&');
  }

  var FlightAPI = {
    STATUS_META: STATUS_META,
    STATUS_FILTERS: STATUS_FILTERS,
    parseXml: parseXml,
    unwrapBody: unwrapBody,
    itemsOf: itemsOf,
    clockInfo: clockInfo,
    estimateInfo: estimateInfo,
    statusFromText: statusFromText,
    badgeFor: badgeFor,
    terminalInfo: terminalInfo,
    normalizeOne: normalizeOne,
    normalizeResponse: normalizeResponse,
    buildUpstreamRequest: buildUpstreamRequest,
    buildProxyQuery: buildProxyQuery,
    clockFromMinutes: clockFromMinutes,
    clockText: clockText,
    counterText: counterText,
    exitText: exitText,
    stopsOf: stopsOf,
    changeInfo: changeInfo,
    summaryLine: summaryLine,
    CHANGE_MINUTES: CHANGE_MINUTES,
    kstDate: kstDate,
    kstMinutes: kstMinutes,
    isoToYmd: isoToYmd
  };

  global.FlightAPI = FlightAPI;
  if (typeof module !== 'undefined' && module.exports) module.exports = FlightAPI;
})(typeof globalThis !== 'undefined' ? globalThis : this);
