// Size and hour of the garden picture. Runs in the head, so the page is laid out at its final size
// from the first paint; the game uses the same numbers. The picture is 320x180, scaled so that
// each of its pixels covers a whole number of screen pixels.
(function () {
  var W = 320, H = 180;
  var CHROME = 140; // the header and the greeting above the picture; the line under it may sit just past the fold
  var PHONE = 600; // narrower than this, show a taller picture that pans with the traveller
  var root = document.documentElement;
  window.fitStage = function () {
    var dpr = window.devicePixelRatio || 1;
    var wide = root.clientWidth - 40;
    var room = wide < PHONE ? 1.75 : Math.min(wide / W, Math.max((innerHeight - CHROME) / H, 2));
    var scale = Math.max(1, Math.floor(room * dpr) / dpr);
    var width = Math.min(wide, W * scale);
    root.style.setProperty('--px', scale + 'px');
    root.style.setProperty('--stage-w', width + 'px');
    return { scale: scale, width: width };
  };
  window.fitStage();
  // Coming straight to a room: the still picture is of the garden, so do not show it on the way.
  if (/^#\/[a-z]/.test(location.hash)) root.classList.add('to-room');
  // Day, or evening from 18:00 to 6:00 on the visitor's clock. ?time=day or ?time=evening picks one.
  var hour = new Date().getHours();
  var asked = /[?&]time=(day|evening)\b/.exec(location.search);
  window.gardenTime = asked ? asked[1] : hour >= 18 || hour < 6 ? 'evening' : 'day';
})();
