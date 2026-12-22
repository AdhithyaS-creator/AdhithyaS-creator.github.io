// The career circuit as a floating 3D track, drawn on a plain 2D canvas (no library).
// Takes the flat SVG outline, extrudes it into a slab and projects it with a small camera.
// The page keeps its SVG markers and text; if this file doesn't load, the flat map still works.
(function () {
  "use strict";
  var VW = 600, VH = 410, N = 260;           // drawing space, points around the lap
  var HALF = 10.5, DEPTH = 15, PIN = 30;     // track half-width, slab thickness, marker height
  var PITCH = 0.86, FOCAL = 1150;            // resting tilt (radians from straight down), lens

  window.Track3D = function (svg, path, still) {
    var canvas = document.createElement("canvas"), ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return null;
    canvas.className = "cc-canvas"; canvas.setAttribute("aria-hidden", "true");
    svg.parentNode.insertBefore(canvas, svg);
    svg.parentNode.classList.add("is3d");
    svg.setAttribute("viewBox", "0 0 " + VW + " " + VH);

    /* centre line, left and right edges, in world units around (0,0) */
    var L = path.getTotalLength(), box = path.getBBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    function flat(f) { var p = path.getPointAtLength((((f % 1) + 1) % 1) * L); return [p.x - cx, p.y - cy]; }
    var mid = [], left = [], right = [], i;
    for (i = 0; i < N; i++) {
      var p = flat(i / N), a = flat((i - .8) / N), b = flat((i + .8) / N);
      var dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, nx = -dy / m * HALF, ny = dx / m * HALF;
      mid.push(p); left.push([p[0] + nx, p[1] + ny]); right.push([p[0] - nx, p[1] - ny]);
    }

    var reach = Math.max.apply(null, mid.map(function (q) { return Math.hypot(q[0], q[1]); })), free = 0, engaged = false;
    var yaw = 0, pitch = still ? PITCH : 0, aimX = 0, aimY = 0, held = false, born = 0, swayT = 0, last = 0;
    var cosY = 1, sinY = 0, cosP = 1, sinP = 0, zoom = 1, offX = 0, offY = 0;
    /* point the camera, then zoom and centre so the whole lap always fits */
    function camera() {
      cosY = Math.cos(yaw); sinY = Math.sin(yaw); cosP = Math.cos(pitch); sinP = Math.sin(pitch);
      zoom = 1; offX = offY = 0;
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      mid.forEach(function (q) {
        var s = proj(q[0], q[1], 0);
        x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]);
      });
      zoom = Math.min((VW - 60) / (x1 - x0), (VH - 84) / (y1 - y0));
      /* in someone's hands: turn about a fixed centre at a size that doesn't change with the spin */
      var z = Math.min((VW - 60) / (2 * reach), (VH - 70) / (2.16 * reach * cosP + 40));
      zoom += (z - zoom) * free;
      offX = VW / 2 - (x0 + x1) / 2 * zoom * (1 - free); offY = VH / 2 + 6 - (y0 + y1) / 2 * zoom * (1 - free);
    }
    /* world (x, y on the ground, z up) to [screen x, screen y, scale] */
    function proj(x, y, z) {
      var rx = x * cosY - y * sinY, ry = x * sinY + y * cosY;
      var sy = ry * cosP - z * sinP, depth = ry * sinP + z * cosP;
      var s = FOCAL / (FOCAL - depth);
      return [rx * s * zoom + offX, sy * s * zoom + offY, s];
    }

    var k = 1;
    function resize() {
      var w = svg.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1); if (!w) return;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * VH / VW * dpr); k = canvas.width / VW;
    }
    function line(pts, close) {
      ctx.beginPath();
      for (var j = 0; j < pts.length; j++) ctx[j ? "lineTo" : "moveTo"](pts[j][0], pts[j][1]);
      if (close) ctx.closePath();
    }
    function ring(src, z) { return src.map(function (q) { return proj(q[0], q[1], z); }); }

    function draw(f) {
      ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, VW, VH);
      ctx.lineJoin = ctx.lineCap = "round";
      var j, n, g;

      /* floor grid, fading out from the middle */
      ctx.lineWidth = 1; ctx.strokeStyle = "#8d8db5"; ctx.globalAlpha = .1 * sinP;
      for (g = -300; g <= 300; g += 60) {
        line([proj(g, -240, -60), proj(g, 240, -60)]); ctx.stroke();
        if (Math.abs(g) <= 240) { line([proj(-300, g, -60), proj(300, g, -60)]); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;

      /* soft shadow on the floor */
      var sh = ring(mid, -60);
      ctx.strokeStyle = "rgba(0,0,0,.2)";
      [38, 28, 18].forEach(function (w) { ctx.lineWidth = w; line(sh, true); ctx.stroke(); });

      /* slab sides, then the road on top */
      var lt = ring(left, 0), rt = ring(right, 0), lb = ring(left, -DEPTH), rb = ring(right, -DEPTH);
      [[lt, lb], [rt, rb]].forEach(function (e) {
        for (j = 0; j < N; j++) {
          n = (j + 1) % N;
          var ex = e[0][n][0] - e[0][j][0], ey = e[0][n][1] - e[0][j][1], lit = Math.abs(ex) / (Math.hypot(ex, ey) || 1);
          ctx.fillStyle = ctx.strokeStyle = "rgb(" + Math.round(20 + 20 * lit) + "," + Math.round(20 + 18 * lit) + "," + Math.round(32 + 34 * lit) + ")";
          ctx.lineWidth = .7; line([e[0][j], e[0][n], e[1][n], e[1][j]], true); ctx.fill(); ctx.stroke();
        }
      });
      ctx.fillStyle = ctx.strokeStyle = "#34344c"; ctx.lineWidth = .8;
      for (j = 0; j < N; j++) { n = (j + 1) % N; line([lt[j], lt[n], rt[n], rt[j]], true); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = "rgba(255,255,255,.34)"; ctx.lineWidth = 1.1;
      line(lt, true); ctx.stroke(); line(rt, true); ctx.stroke();

      /* chequered start line */
      for (var r = 0; r < 2; r++) for (var c = 0; c < 6; c++) {
        var q = [[r, c], [r + 1, c], [r + 1, c + 1], [r, c + 1]].map(function (o) {
          var u = o[1] / 6, t = o[0] * .55, A = left[0], B = right[0], C = left[1], D = right[1];
          return proj((A[0] + (C[0] - A[0]) * t) * (1 - u) + (B[0] + (D[0] - B[0]) * t) * u, (A[1] + (C[1] - A[1]) * t) * (1 - u) + (B[1] + (D[1] - B[1]) * t) * u, 0);
        });
        ctx.fillStyle = (r + c) % 2 ? "#15151e" : "#fff"; line(q, true); ctx.fill();
      }

      /* the lap so far */
      f = Math.max(0, Math.min(1, f));
      var done = [], end = Math.floor(f * N);
      for (j = 0; j <= end; j++) done.push(proj(mid[j % N][0], mid[j % N][1], 1));
      var h = flat(f), head = proj(h[0], h[1], 1); done.push(head);
      ctx.strokeStyle = "rgba(168,85,247,.22)"; ctx.lineWidth = 11; line(done); ctx.stroke();
      ctx.strokeStyle = "#b56bff"; ctx.lineWidth = 3; line(done); ctx.stroke();

      /* marker stalks */
      ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1.4;
      pins.forEach(function (t) { var w = flat(t); line([proj(w[0], w[1], 0), proj(w[0], w[1], PIN * sinP)]); ctx.stroke(); });

      /* car light */
      var R = 24 * head[2], gl = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], R);
      gl.addColorStop(0, "rgba(255,60,50,.75)"); gl.addColorStop(1, "rgba(225,6,0,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(head[0], head[1], R, 0, 7); ctx.fill();
      ctx.fillStyle = "#ff2a1f"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(head[0], head[1], 6 * head[2], 0, 7); ctx.fill(); ctx.stroke();
    }

    var pins = [], nodes = [], lastF = 0;
    var drag = null, spin = 0, tip = 0, myYaw = 0, myTilt = 0, idle = 0, over = false, rise = 0;
    function place() {
      nodes.forEach(function (g, j) {
        var w = flat(pins[j]), q = proj(w[0], w[1], PIN * sinP);
        g.setAttribute("transform", "translate(" + q[0].toFixed(1) + " " + q[1].toFixed(1) + ") scale(" + (q[2] * .92).toFixed(3) + ")");
      });
    }
    function paint() { camera(); draw(lastF); place(); }

    var host = svg.parentNode;
    if (!still && window.matchMedia("(hover: hover)").matches) {
      host.addEventListener("pointermove", function (e) {
        var b = host.getBoundingClientRect();
        if (drag || e.pointerType === "touch") return;
        aimX = (e.clientX - b.left) / b.width - .5; aimY = (e.clientY - b.top) / b.height - .5;
      });
      host.addEventListener("pointerenter", function (e) { over = e.pointerType !== "touch"; });
      host.addEventListener("pointerleave", function () { over = false; idle = 0; aimX = aimY = 0; });
    }

    /* drag any way: sideways spins, up and down tilts from overhead to track level. A small move is still a tap */
    function swayNow() { return engaged ? 0 : Math.sin(swayT * .35) * .13 * rise + aimX * .4; }
    function tiltNow() { return engaged ? PITCH : (PITCH - aimY * .22) * rise; }
    function clampTilt(v) { return Math.max(0, Math.min(1.4, v)); }
    host.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || e.button) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false }; spin = tip = 0;
    });
    host.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 6) return;
        drag.on = engaged = true; held = false; rise = 1;
        drag.x += dx; drag.y += dy; dx = dy = 0;             // no jump when the drag takes hold
        if (svg.contains(document.activeElement)) document.activeElement.blur();
        host.setPointerCapture(e.pointerId); host.classList.add("dragging");
      }
      var rate = Math.PI / host.clientWidth, turn = -dx * rate, lean = -dy * rate, dt = Math.max(1, e.timeStamp - drag.t) / 1000;
      yaw += turn; pitch = clampTilt(pitch + lean);
      spin = spin * .6 + (turn / dt) * .4; tip = tip * .6 + (lean / dt) * .4;
      drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
      if (still) { free = 1; paint(); }
    });
    function drop(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.on) {
        if (e.timeStamp - drag.t > 90) spin = tip = 0;              // paused before letting go: no fling
        spin = Math.max(-6, Math.min(6, spin)); tip = Math.max(-4, Math.min(4, tip)); idle = 0;
        myYaw = yaw - swayNow(); myTilt = pitch - tiltNow();   // carry on from exactly here
        host.classList.remove("dragging");
      }
      drag = null;
    }
    host.addEventListener("pointerup", drop); host.addEventListener("pointercancel", drop);
    host.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; if (!d) return;
      e.preventDefault(); idle = 0;
      if (still) { yaw += d * .2; paint(); } else { held = false; engaged = true; myYaw += d * .3; }
    });
    resize();
    window.addEventListener("resize", function () { resize(); paint(); });

    return {
      setPins: function (stops, els) { pins = stops; nodes = els; paint(); },
      hold: function (on) { held = on; },
      car: function (f) { lastF = f; if (still) paint(); },
      frame: function (t) {
        var dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
        if (!born) born = t;
        free += ((engaged ? 1 : 0) - free) * (1 - Math.exp(-dt * 5));
        if (!held && !(drag && drag.on)) {   // stay put while a marker is being read
          swayT += dt;
          var up = Math.max(0, Math.min(1, (t - born - 500) / 1500)); rise = Math.max(rise, 1 - Math.pow(1 - up, 3));
          var ease = 1 - Math.exp(-dt * 4);
          myYaw += spin * dt; yaw += spin * dt; spin *= Math.exp(-dt * 2.2);
          if (tip) { var to = clampTilt(pitch + tip * dt); myTilt += to - pitch; pitch = to; tip *= Math.exp(-dt * 3.5); }
          if (!over && (idle += dt) > 12) {   // left alone: drift back the short way round
            engaged = false;
            var full = Math.PI * 2, laps = Math.round(myYaw / full) * full; myYaw -= laps; yaw -= laps;
            var back = Math.exp(-dt * 1.1); myYaw *= back; myTilt *= back;
          }
          yaw += (myYaw + swayNow() - yaw) * ease;
          pitch += (tiltNow() + myTilt - pitch) * ease;
        }
        paint();
      }
    };
  };
})();
