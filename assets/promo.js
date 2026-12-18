/* =========================================================================
   에어픽(AirPick) — 쿠팡 파트너스 배너 반응형 스케일링
   680×140 다이나믹 배너 iframe 을 카드의 실제 폭에 맞춰 비율 그대로 줄입니다.
   (390px 화면에서도 가로 스크롤이 생기지 않도록 폭을 넘기지 않습니다.)
   ========================================================================= */
(function () {
  'use strict';

  var W = 680;
  var H = 140;

  function fit(box) {
    var frame = box.querySelector('.coupang-banner__frame');
    if (!frame) return;
    var avail = box.clientWidth;
    if (!avail) return;
    var scale = Math.min(1, avail / W);
    frame.style.transform = 'scale(' + scale + ')';
    box.style.height = Math.ceil(H * scale) + 'px';
  }

  function fitAll() {
    var boxes = document.querySelectorAll('.coupang-banner');
    for (var i = 0; i < boxes.length; i++) fit(boxes[i]);
  }

  fitAll();
  window.addEventListener('load', fitAll);
  window.addEventListener('resize', fitAll);
})();
