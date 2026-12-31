/* ==========================================================================
   Enorvis — main script
   Modules: loader, scroll progress, header + menu, smooth scroll,
            particle story (shapes, drawing, scrolling), service tiles, reveals,
            footer line,
            cursor trail, project form, chat.
   Depends on: jQuery, GSAP, Lenis. The home page also uses Three.js.
   ========================================================================== */
(function ($, gsap) {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ROOT = document.documentElement.getAttribute('data-root') || '';   // '../' on pages inside a folder
  var lenis = null;          // smooth scrolling, set up in initSmoothScroll

  // n8n production webhook of the "Enorvis Website Chat Agent" workflow.
  // Replace with a public URL once n8n is hosted online.
  var CHAT_ENDPOINT = 'http://localhost:5678/webhook/enorvis-chat';
  var WHATSAPP = 'https://wa.me/923000130536';

  /* ---------- Loading bar: finish once every asset has loaded ---------- */
  function initLoader() {
    var $loader = $('.page-loader');
    var finish = function () { $loader.addClass('is-done'); };

    if (document.readyState === 'complete') finish();
    else $(window).on('load', finish);
  }

  /* ---------- Scroll progress bar: how far down the page you are ---------- */
  function initScrollProgress() {
    var $bar = $('.scroll-progress');
    var update = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, $(window).scrollTop() / max) : 0;
      $bar.css('transform', 'scaleX(' + ratio + ')');
    };
    $(window).on('scroll resize load', update);
    update();
  }

  /* ---------- Header: compact glass pill after the landing screen, mobile menu ---------- */
  function initHeader() {
    var $header = $('.site-header');
    var $landing = $('.scene--hero');
    var $toggle = $('.menu-toggle');
    var $menu = $('#mainNav');

    var update = function () {
      var top = $(window).scrollTop();
      var compactAt = $landing.length ? $landing.outerHeight() * 0.5 : 80;

      // Moves the lime reflection across the glass as the page scrolls
      $header[0].style.setProperty('--sheen', ((top / 9) % 160 - 30) + '%');
      $header.toggleClass('is-compact', top > compactAt);
    };
    $(window).on('scroll resize', update);
    update();

    function setMenu(open) {
      $menu.toggleClass('is-open', open);
      $toggle.attr('aria-expanded', String(open));
      if (lenis) lenis[open ? 'stop' : 'start']();
    }
    $toggle.on('click', function () { setMenu(!$menu.hasClass('is-open')); });
    $menu.on('click', 'a', function () { setMenu(false); });
    $(document).on('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- Smooth scrolling and anchor links ---------- */
  function scrollToTarget(target) {
    var offset = target.id === 'top' ? 0 : -(parseInt($(target).css('scroll-margin-top'), 10) || 0);
    if (lenis) lenis.scrollTo(target, { offset: offset, duration: 1.2 });
    else window.scrollTo({ top: $(target).offset().top + offset, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function initSmoothScroll() {
    if (window.Lenis && !reduceMotion) {
      lenis = new window.Lenis({ lerp: 0.1 });
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    }

    // Deferred a tick so the mobile menu has restarted scrolling first
    $(document).on('click', 'a[href^="#"]', function (e) {
      var id = this.getAttribute('href');
      var target = id.length > 1 && document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      window.setTimeout(function () { scrollToTarget(target); }, 0);
    });

    // Layout shifts once fonts arrive; measure again, then honour a #section in the address
    $(window).on('load', function () {
      var target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (target) scrollToTarget(target);
    });
  }

  /* ---------- Particle story: the shapes ---------- */
  // Each shape is a list of points: x, y, z and heat (0 = graphite green, 1 = bright lime-white).
  // Shapes fit a space about 8 wide and 4.4 high, centred on 0,0.
  function buildShapes(count) {
    var random = Math.random;
    function between(a, b) { return a + (b - a) * random(); }
    function bell() { return (random() + random() + random() + random() - 2) / 2; }

    function make(sample) {
      var data = new Float32Array(count * 4);
      for (var i = 0; i < count; i++) data.set(sample(i), i * 4);
      return data;
    }

    // Shares the points between parts by weight: [[weight, sampler], …]
    function compose(parts) {
      var total = parts.reduce(function (sum, part) { return sum + part[0]; }, 0);
      return make(function () {
        var pick = random() * total;
        for (var i = 0; i < parts.length - 1; i++) {
          pick -= parts[i][0];
          if (pick < 0) return parts[i][1]();
        }
        return parts[parts.length - 1][1]();
      });
    }

    /* Building blocks */
    function area(x, y, w, h, z, heat) {
      return function () { return [x + between(-w, w) / 2, y + between(-h, h) / 2, z + between(-0.03, 0.03), heat * between(0.7, 1)]; };
    }
    function outline(x, y, w, h, r, z, heat) {
      var straightX = w - 2 * r, straightY = h - 2 * r, arc = Math.PI * r / 2;
      return function () {
        var side = random() < 0.5 ? 1 : -1;
        var d = random() * (straightX + straightY + 2 * arc);
        var px, py, angle;
        if (d < straightX) { px = d - straightX / 2; py = h / 2; }
        else if (d < straightX + arc) { angle = (d - straightX) / r; px = straightX / 2 + Math.sin(angle) * r; py = straightY / 2 + Math.cos(angle) * r; }
        else if (d < straightX + arc + straightY) { px = w / 2; py = straightY / 2 - (d - straightX - arc); }
        else { angle = (d - straightX - arc - straightY) / r; px = straightX / 2 + Math.cos(angle) * r; py = -straightY / 2 - Math.sin(angle) * r; }
        return [x + px * side, y + py * side, z + between(-0.05, 0.05), heat * between(0.75, 1)];
      };
    }
    function sphere(x, y, z, r, heat) {
      return function () {
        var u = between(-1, 1), a = random() * Math.PI * 2, s = Math.sqrt(1 - u * u) * r;
        return [x + s * Math.cos(a), y + u * r, z + s * Math.sin(a), heat * between(0.6, 1)];
      };
    }
    // A curved connection between two points
    function link(x1, y1, x2, y2, heat) {
      return function () {
        var t = random(), s = t * t * (3 - 2 * t);
        return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * s + between(-0.025, 0.025), between(-0.04, 0.04), heat * between(0.5, 1)];
      };
    }

    /* 1. Hero: an endless twisting ribbon with the headline in its centre */
    var rows = 26;
    var columns = Math.floor(count / rows);   // full columns only, so the two ends meet without a gap
    var ribbon = make(function (i) {
      var column = i < columns * rows ? Math.floor(i / rows) : Math.floor(random() * columns);   // spread the few left over
      var u = column / columns * Math.PI * 2;
      var v = (i % rows) / (rows - 1) - 0.5;
      var twist = u * 1.5;
      var spread = v * 1.7;
      return [
        (5.3 + spread * Math.cos(twist)) * Math.cos(u),
        (3 + spread * 0.8 * Math.cos(twist)) * Math.sin(u) + 1.9,
        spread * Math.sin(twist) * 1.3,
        0.25 + Math.abs(v) * 1.1 + 0.25 * Math.max(0, -Math.sin(u))
      ];
    });

    /* 2. Problem: everything scattered */
    var scatter = make(function () {
      return [bell() * 7.5, bell() * 3.4, bell() * 5, Math.pow(random(), 4)];
    });

    /* 3. Websites: a browser window with a page inside */
    var browser = compose([
      [16, outline(0, 0, 7, 4.3, 0.25, 0, 0.75)],
      [5, area(0, 1.68, 7, 0.03, 0, 0.6)],
      [1, sphere(-3.2, 1.92, 0, 0.07, 1)], [1, sphere(-2.95, 1.92, 0, 0.07, 0.7)], [1, sphere(-2.7, 1.92, 0, 0.07, 0.5)],
      [3, outline(0.2, 1.92, 3, 0.24, 0.11, 0, 0.45)],
      [10, area(-1.75, 1.05, 2.7, 0.3, 0.35, 1)],
      [8, area(-2.05, 0.6, 2.1, 0.3, 0.35, 1)],
      [4, area(-1.85, 0.2, 2.5, 0.07, 0.3, 0.45)], [3, area(-2.1, 0.03, 2, 0.07, 0.3, 0.45)],
      [6, area(-2.5, -0.4, 1.2, 0.34, 0.55, 0.9)],
      [16, sphere(1.75, 0.45, 0.4, 0.85, 0.8)],
      [5, outline(-2.2, -1.42, 2, 0.95, 0.12, 0.25, 0.65)], [4, area(-2.2, -1.42, 1.9, 0.85, 0.2, 0.22)],
      [5, outline(0, -1.42, 2, 0.95, 0.12, 0.25, 0.65)], [4, area(0, -1.42, 1.9, 0.85, 0.2, 0.22)],
      [5, outline(2.2, -1.42, 2, 0.95, 0.12, 0.25, 0.65)], [4, area(2.2, -1.42, 1.9, 0.85, 0.2, 0.22)]
    ]);

    /* 4. Agents: a question and its answer */
    var chat = compose([
      [14, outline(-1.5, 1.05, 4.3, 1.6, 0.45, -0.5, 0.45)],
      [8, area(-1.5, 1.05, 4, 1.35, -0.55, 0.15)],
      [3, link(-3.1, 0.25, -3.45, -0.2, 0.5)], [3, link(-3.45, -0.2, -2.6, 0.25, 0.5)],
      [6, area(-1.8, 1.3, 2.9, 0.13, -0.4, 0.6)], [4, area(-2.2, 0.85, 2.1, 0.13, -0.4, 0.6)],
      [18, outline(1.4, -1.05, 4.7, 1.8, 0.5, 0.6, 1)],
      [12, area(1.4, -1.05, 4.4, 1.5, 0.55, 0.3)],
      [3, link(3.2, -1.95, 3.6, -2.4, 0.95)], [3, link(3.6, -2.4, 2.65, -1.95, 0.95)],
      [7, sphere(0.4, -1.05, 0.75, 0.25, 1)], [7, sphere(1.4, -1.05, 0.75, 0.25, 1)], [7, sphere(2.4, -1.05, 0.75, 0.25, 1)]
    ]);

    /* 5. Automation: one agent in the middle, connected to every tool */
    var nodes = [[-3.7, 0, 0.42], [3.5, 1.65, 0.42], [3.9, 0, 0.42], [3.5, -1.65, 0.42], [-2.9, 1.65, 0.3], [-2.9, -1.65, 0.3]];
    var network = compose([
      [22, sphere(0, 0, 0, 1.05, 0.9)],
      [8, sphere(0, 0, 0, 0.45, 1)],
      [7, function () { var a = random() * Math.PI * 2; return [Math.cos(a) * 1.65, Math.sin(a) * 0.35, Math.sin(a) * 1.65, between(0.5, 0.9)]; }]
    ].concat(nodes.map(function (n) { return [7, sphere(n[0], n[1], 0, n[2], 0.75)]; }))
      .concat(nodes.map(function (n) { return [6, link(n[0], n[1], n[0] < 0 ? -1 : 1, n[1] * 0.3, 0.7)]; })));

    /* 6. Result: lift-off */
    var TILT = -0.62;
    function tilted(x, y, z, heat) {
      return [x * Math.cos(TILT) - y * Math.sin(TILT) + 0.3, x * Math.sin(TILT) + y * Math.cos(TILT) + 0.25, z, heat];
    }
    var rocket = compose([
      [40, function () {   // body, pointed at the top
        var t = random(), a = random() * Math.PI * 2;
        var r = 0.68 * Math.pow(Math.sin(Math.PI * (0.2 + 0.8 * (1 - t) * 0.92)), 0.75);
        if (t > 0.75) r *= Math.sqrt(Math.max(0, (1 - t) / 0.25));
        return tilted(Math.cos(a) * r, -0.9 + t * 3.1, Math.sin(a) * r, between(0.45, 0.85));
      }],
      [6, function () { var a = random() * Math.PI * 2; return tilted(Math.cos(a) * 0.27, 1 + Math.sin(a) * 0.27, 0.68, 1); }],
      [14, function () {   // three fins
        var a = Math.floor(random() * 3) * Math.PI * 2 / 3 + 0.5, out = random(), up = random();
        var r = 0.45 + out * 0.75;
        return tilted(Math.cos(a) * r, -1.15 + up * (1 - out * 0.65) - out * 0.35, Math.sin(a) * r, between(0.6, 0.95));
      }],
      [26, function () {   // flame
        var t = Math.pow(random(), 1.6), a = random() * Math.PI * 2, r = (0.12 + t * 0.5) * Math.sqrt(random());
        return tilted(Math.cos(a) * r, -1.15 - t * 2.3, Math.sin(a) * r, 1 - t * 0.75);
      }],
      [10, function () { return [bell() * 7.5, bell() * 3.4, bell() * 4, Math.pow(random(), 3) * 0.6]; }]
    ]);

    return [ribbon, scatter, browser, chat, network, rocket];
  }

  /* ---------- Particle story: drawing and scrolling ---------- */
  var STORY_RIPPLE = [1, 0.7, 0.05, 0.08, 0.1, 0.1];   // how much each shape sways

  var STORY_VERTEX = [
    'attribute vec4 aFrom;',
    'attribute vec4 aTo;',
    'attribute float aSeed;',
    'uniform float uMix, uTime, uSize, uRipple, uPush;',
    'uniform vec2 uMouse;',
    'varying float vHeat;',
    'void main() {',
    '  float m = smoothstep(0.0, 1.0, clamp(uMix * 1.6 - aSeed * 0.6, 0.0, 1.0));',
    '  vec4 point = mix(aFrom, aTo, m);',
    '  vec3 p = point.xyz;',
    '  float a = aSeed * 6.2832;',
    // Points burst outwards half way between two shapes
    '  p += sin(m * 3.1416) * vec3(cos(a * 7.0), sin(a * 5.0), cos(a * 3.0)) * (0.4 + aSeed) * 0.9;',
    '  p += uRipple * 0.17 * vec3(sin(p.y * 1.7 + uTime), sin(p.x * 1.3 + uTime * 1.2), cos(p.x + p.y + uTime));',
    // The cursor pushes points away
    '  vec2 away = p.xy - uMouse;',
    '  float force = exp(-dot(away, away) * 1.5) * uPush;',
    '  p.xy += away / (length(away) + 0.001) * force * 0.6;',
    '  p.z += force * 0.8;',
    // A band of light keeps passing through
    '  float sweep = pow(0.5 + 0.5 * sin(p.x * 0.9 - uTime * 1.4), 8.0);',
    '  vHeat = clamp(point.w + sweep * 0.3 + force * 0.4, 0.0, 1.2);',
    '  vec4 view = modelViewMatrix * vec4(p, 1.0);',
    '  gl_Position = projectionMatrix * view;',
    '  gl_PointSize = uSize * (0.65 + vHeat * 0.8) * (10.0 / -view.z);',
    '}'
  ].join('\n');

  var STORY_FRAGMENT = [
    'varying float vHeat;',
    'void main() {',
    '  float glow = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));',
    '  vec3 color = mix(vec3(0.30, 0.38, 0.20), vec3(0.70, 0.93, 0.16), smoothstep(0.0, 0.65, vHeat));',
    '  color = mix(color, vec3(0.96, 1.0, 0.80), smoothstep(0.75, 1.2, vHeat));',
    '  gl_FragColor = vec4(color, glow * glow * (0.4 + vHeat * 0.6));',
    '}'
  ].join('\n');

  function smooth(from, to, value) {
    var t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  }

  function initStory() {
    var story = document.querySelector('.story');
    if (!story) return;

    var stage = story.querySelector('.story__stage');
    var scenes = Array.prototype.slice.call(story.querySelectorAll('.scene'));
    var texts = scenes.map(function (scene) { return scene.querySelector('.scene__text'); });
    var $dots = $(story).find('.dots a');
    var last = scenes.length - 1;
    var progress = 0;   // 0 = first scene, 1 = second scene, …

    function update() {
      progress = Math.min(last, Math.max(0, -story.getBoundingClientRect().top / scenes[0].offsetHeight));
      var raw = -story.getBoundingClientRect().top / scenes[0].offsetHeight;

      texts.forEach(function (text, i) {
        var d = raw - i;
        var shown = (i === 0 ? 1 : smooth(-0.35, -0.08, d)) * (i === last ? 1 : 1 - smooth(0.42, 0.62, d));
        text.style.opacity = shown.toFixed(3);
        text.style.visibility = shown < 0.01 ? 'hidden' : 'visible';
      });

      var nearest = Math.min(last, Math.max(0, Math.round(raw)));
      $dots.each(function (i) {
        $(this).toggleClass('is-active', i === nearest);
        if (i === nearest) this.setAttribute('aria-current', 'true');
        else this.removeAttribute('aria-current');
      });
    }
    $(window).on('scroll resize load', update);
    update();

    try {
      startParticles(stage, function () { return progress; });
    } catch (error) {
      // No WebGL: the story still reads well on its glowing background
      window.console.warn('Particles not available:', error);
    }
  }

  function startParticles(stage, getProgress) {
    var THREE = window.THREE;
    var small = window.matchMedia('(max-width: 767.98px), (pointer: coarse)').matches;
    var count = small ? 7000 : 16000;
    var ratio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    var renderer = new THREE.WebGLRenderer({ canvas: stage.querySelector('canvas'), alpha: true });
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    var viewHeight = 2 * 10 * Math.tan(Math.PI / 8);   // world units visible at the shapes' distance
    var shapes = buildShapes(count).map(function (data) { return new THREE.BufferAttribute(data, 4); });
    var geometry = new THREE.BufferGeometry();
    var seeds = new Float32Array(count);
    for (var i = 0; i < count; i++) seeds[i] = Math.random();

    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    var uniforms = {
      uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: 5 * ratio }, uRipple: { value: 1 },
      uMouse: { value: new THREE.Vector2(99, 99) }, uPush: { value: small ? 0 : 1 }
    };
    var points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: uniforms, vertexShader: STORY_VERTEX, fragmentShader: STORY_FRAGMENT,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
    }));
    points.frustumCulled = false;
    scene.add(points);

    // Quiet dust in the background
    var dust = new Float32Array(900);
    for (var j = 0; j < dust.length; j += 3) {
      dust[j] = (Math.random() - 0.5) * 26;
      dust[j + 1] = (Math.random() - 0.5) * 14;
      dust[j + 2] = -Math.random() * 8;
    }
    var dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    var dustPoints = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: 0xaab3a2, size: 0.035, transparent: true, opacity: 0.55 }));
    scene.add(dustPoints);

    camera.position.z = 10;
    renderer.setPixelRatio(ratio);

    var mouse = { x: 0, y: 0, inside: false };
    var width = 1, height = 1;
    function resize() {
      width = stage.clientWidth;
      height = stage.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      points.scale.setScalar(Math.min(0.92, Math.max(0.46, viewHeight * camera.aspect / 9.5)));
      points.position.y = -1.75;
    }
    $(window).on('resize', resize);
    resize();
    $(window).on('pointermove', function (e) {
      mouse.inside = true;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    });

    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }).observe(stage);
    }

    var segment = -1;
    var eased = getProgress();
    var clock = new THREE.Clock();

    renderer.setAnimationLoop(function () {
      if (!visible) return;
      var time = reduceMotion ? 0 : clock.getElapsedTime();

      eased += (getProgress() - eased) * (reduceMotion ? 1 : 0.12);
      var from = Math.min(shapes.length - 2, Math.floor(eased));
      if (from !== segment) {
        segment = from;
        geometry.setAttribute('aFrom', shapes[from]);
        geometry.setAttribute('aTo', shapes[from + 1]);
      }

      var mix = smooth(0.4, 0.92, eased - from);
      uniforms.uMix.value = mix;
      uniforms.uTime.value = time;
      uniforms.uRipple.value = STORY_RIPPLE[from] + (STORY_RIPPLE[from + 1] - STORY_RIPPLE[from]) * mix;

      points.rotation.y = Math.sin(time * 0.35) * 0.22;
      points.rotation.x = Math.sin(time * 0.27) * 0.07;
      dustPoints.rotation.z = time * 0.008;

      if (mouse.inside && !small) {
        var x = (mouse.x / width - 0.5) * viewHeight * camera.aspect;
        var y = (0.5 - (mouse.y - stage.getBoundingClientRect().top) / height) * viewHeight;
        uniforms.uMouse.value.set(x / points.scale.x, (y - points.position.y) / points.scale.y);
      }
      renderer.render(scene, camera);
    });
  }

  /* ---------- Service tiles: a light follows the cursor ---------- */
  function initTiles() {
    $('.tile').on('pointermove', function (e) {
      var box = this.getBoundingClientRect();
      this.style.setProperty('--x', (e.clientX - box.left) + 'px');
      this.style.setProperty('--y', (e.clientY - box.top) + 'px');
    });
  }

  /* ---------- Scroll reveals ---------- */
  function initReveals() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    var $singles = $('[data-reveal]');
    var $groups = $('[data-stagger]');

    gsap.set($singles, { autoAlpha: 0, y: 40 });
    $groups.each(function () {
      gsap.set($(this).children(), { autoAlpha: 0, y: 40 });
    });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        observer.unobserve(el);

        var targets = el.hasAttribute('data-stagger') ? el.children : el;
        gsap.to(targets, {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.1,
          clearProps: 'transform'
        });
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    $singles.add($groups).each(function () { observer.observe(this); });
  }

  /* ---------- Footer: draw the thin line once it is in view ---------- */
  function initFooterLine() {
    var line = document.querySelector('.footer-block__line');
    if (!line || reduceMotion || !('IntersectionObserver' in window)) return;

    line.classList.add('is-waiting');
    new IntersectionObserver(function (entries, observer) {
      if (!entries[0].isIntersecting) return;
      line.classList.remove('is-waiting');
      observer.disconnect();
    }, { threshold: 0.3 }).observe(line);
  }

  /* ---------- A flowing line that trails the cursor (mouse only) ---------- */
  function initCursorLine() {
    if (reduceMotion || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    var canvas = $('<canvas class="trail" aria-hidden="true">').appendTo('body')[0];
    var ctx = canvas.getContext('2d');
    var target = null;
    var points = [];
    var COUNT = 34;   // more points make a longer tail

    function resize() {
      var ratio = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    $(window).on('resize', resize);
    resize();

    $(window).on('pointermove', function (e) {
      if (!target) {
        for (var i = 0; i < COUNT; i++) points.push({ x: e.clientX, y: e.clientY });
      }
      target = { x: e.clientX, y: e.clientY };
    });

    gsap.ticker.add(function () {
      if (!target) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Each point eases towards the one ahead of it
      var lead = target;
      points.forEach(function (point) {
        point.x += (lead.x - point.x) * 0.42;
        point.y += (lead.y - point.y) * 0.42;
        lead = point;
      });

      ctx.strokeStyle = '#c6f432';
      ctx.lineCap = 'round';
      for (var i = 1; i < COUNT - 1; i++) {
        var fade = 1 - i / COUNT;
        ctx.globalAlpha = fade;
        ctx.lineWidth = 0.5 + fade * 2;
        ctx.beginPath();
        ctx.moveTo((points[i - 1].x + points[i].x) / 2, (points[i - 1].y + points[i].y) / 2);
        ctx.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + points[i + 1].x) / 2, (points[i].y + points[i + 1].y) / 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  }

  /* ---------- Magnetic button ---------- */
  function initMagnetic() {
    if (reduceMotion) return;

    $('[data-magnetic]').on('pointermove', function (e) {
      var box = this.getBoundingClientRect();
      gsap.to(this, { x: (e.clientX - box.left - box.width / 2) * 0.3, y: (e.clientY - box.top - box.height / 2) * 0.5, duration: 0.3 });
    }).on('pointerleave', function () {
      gsap.to(this, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    });
  }

  /* ---------- Start a project form ---------- */
  function initProjectForm() {
    var $form = $('#projectForm');
    if (!$form.length) return;

    var EMAIL = 'hello@enorvis.com';
    var endpoint = String($form.attr('data-endpoint') || '').trim();   // Google Apps Script web app URL
    var $button = $form.find('[type="submit"]');
    var $status = $('#formStatus');

    function showStatus(message, isError) {
      $status.text(message).toggleClass('is-error', !!isError).prop('hidden', false);
    }

    // Save the brief to the Google Sheet
    function send(data) {
      var params = new URLSearchParams();
      ['name', 'email', 'company', 'website', 'problem', 'fax'].forEach(function (name) {
        params.append(name, data.get(name) || '');
      });
      params.append('need', data.getAll('need').join(', '));

      $button.prop('disabled', true).text('Sending…');
      $status.prop('hidden', true);

      fetch(endpoint, { method: 'POST', body: params })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (!result.ok) throw new Error('Brief rejected');
          $form[0].reset();
          $form.removeClass('was-validated');
          showStatus('Thank you. Your brief has been received and we\'ll be in touch by email.');
        })
        .catch(function () {
          showStatus('Sorry, that did not go through. Please try again or write to ' + EMAIL + '.', true);
        })
        .then(function () {
          $button.prop('disabled', false).text('Send the brief');
        });
    }

    // Fallback while no endpoint is set: hand the brief to the visitor's email app
    function openEmail(data) {
      var field = function (name) { return String(data.get(name) || '').trim() || '-'; };
      var body = [
        'Needs: ' + (data.getAll('need').join(', ') || '-'),
        'Name: ' + field('name'),
        'Email: ' + field('email'),
        'Company: ' + field('company'),
        'Website: ' + field('website'),
        '',
        field('problem')
      ].join('\n');

      window.location.href = 'mailto:' + EMAIL +
        '?subject=' + encodeURIComponent('New project brief from ' + field('name')) +
        '&body=' + encodeURIComponent(body);

      showStatus('Your email app should open with the brief ready. Press send there, or write to ' + EMAIL + '.');
    }

    $form.on('submit', function (e) {
      e.preventDefault();
      $form.addClass('was-validated');
      if (!this.checkValidity()) {
        $form.find(':invalid').first().trigger('focus');
        return;
      }

      var data = new FormData(this);
      if (endpoint) send(data);
      else openEmail(data);
    });
  }

  /* ---------- Chat: a corner button that answers questions ---------- */
  // Instant answers for the suggestion buttons: no server, no API cost, works on any host
  var CHAT_ANSWERS = {
    'What can you automate?': 'Lead replies on WhatsApp, web chat and email, appointment booking, CRM and data entry, reports and dashboards, social posting, and follow-ups. If you do it every day, we can probably automate it.',
    'Do you build websites?': 'Yes. We design business websites and landing pages and redesign existing sites, and we can connect them to an AI agent so enquiries are answered straight away.',
    'What does it cost?': 'It depends on the project, so we give a fixed quote after a free 30-minute call. You can start small, with one website or one automation, and grow from there.'
  };
  var CHAT_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/><path d="M9 11h8M9 14h5"/>' +
    '</svg>';
  var CHAT_MARKUP =
    '<button type="button" class="chat-launcher" aria-controls="chatPanel" aria-expanded="false" aria-label="Ask Vis: chat with the Enorvis agent">' +
      '<span class="chat-launcher__orb" aria-hidden="true"><canvas></canvas></span>Ask Vis' +
    '</button>' +
    '<section class="chat" id="chatPanel" data-lenis-prevent role="dialog" aria-labelledby="chatTitle" hidden>' +
      '<header class="chat__head">' +
        '<span class="chat__avatar">' + CHAT_ICON + '</span>' +
        '<div><h2 id="chatTitle">Vis</h2><p>Ask me about websites and automation</p></div>' +
        '<button type="button" class="btn-close chat__close" aria-label="Close chat"></button>' +
      '</header>' +
      '<div class="chat__log" role="log" aria-live="polite"></div>' +
      '<div class="chat__suggestions">' +
        '<button type="button">What can you automate?</button>' +
        '<button type="button">Do you build websites?</button>' +
        '<button type="button">What does it cost?</button>' +
      '</div>' +
      '<form class="chat__form">' +
        '<input type="text" class="form-control" maxlength="600" placeholder="Type your question" aria-label="Your question" autocomplete="off">' +
        '<button type="submit" class="btn">Send</button>' +
      '</form>' +
    '</section>';

  // A small turning globe of particles inside the "Ask Vis" button
  function initLauncherOrb($launcher) {
    var COUNT = 110, SIZE = 44;   // drawn on a 44 x 44 grid, scaled to the orb
    var canvas = $launcher.find('canvas')[0];
    var ctx = canvas.getContext('2d');
    var time = 0, energy = 0, active = false;
    canvas.width = canvas.height = SIZE * 3;   // sharp on every screen

    function draw() {
      ctx.setTransform(3, 0, 0, 3, SIZE * 1.5, SIZE * 1.5);
      ctx.clearRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);

      for (var i = 0; i < COUNT; i++) {
        var y = 1 - 2 * (i + 0.5) / COUNT;          // points spread evenly over a sphere
        var angle = i * 2.39996 + time * 0.8;
        var ring = Math.sqrt(1 - y * y);
        var depth = Math.sin(angle) * ring;         // -1 = far, 1 = near
        var radius = 16.5 + Math.sin(y * 5 + time * 2) * (1 + energy * 1.5);
        ctx.globalAlpha = 0.25 + (depth + 1) * 0.375;
        ctx.fillStyle = depth > 0.35 ? '#efffc0' : '#b9e82c';
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * ring * radius, y * radius, 0.6 + (depth + 1) * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    draw();
    if (reduceMotion) return;

    // Livelier while hovered or focused
    $launcher.on('pointerenter focus', function () { active = true; });
    $launcher.on('pointerleave blur', function () { active = false; });
    gsap.ticker.add(function (now, delta) {
      energy += ((active ? 1 : 0) - energy) * 0.08;
      time += delta / 1000 * (1 + energy * 2);
      draw();
    });
  }

  function initChat() {
    $('body').append(CHAT_MARKUP);

    var $launcher = $('.chat-launcher');
    initLauncherOrb($launcher);
    var $panel = $('#chatPanel');
    var $log = $panel.find('.chat__log');
    var $input = $panel.find('input');
    var $suggestions = $panel.find('.chat__suggestions');
    var history = [];   // recent turns, so the agent can follow up
    var unanswered = [];   // questions to hand over to WhatsApp
    var busy = false;

    // A localhost webhook only exists for pages opened on this computer
    var isLocalPage = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    var online = isLocalPage || !/\/\/(localhost|127\.0\.0\.1)/.test(CHAT_ENDPOINT);

    if (!reduceMotion) gsap.from($launcher[0], { scale: 0, duration: 0.6, delay: 1.2, ease: 'back.out(1.7)', clearProps: 'transform' });

    /* --- Conversation --- */
    function addMessage(text, who) {
      var $message = $('<div>').addClass('chat__msg chat__msg--' + who).text(text);
      $log.append($message);
      $log.scrollTop($log[0].scrollHeight);
      return $message;
    }

    // Hands the visitor to a person: WhatsApp opens with their questions already written
    function addHandoff(question) {
      unanswered.push(question);
      var message = 'Hi Enorvis, I have a question from your website:\n' + unanswered.join('\n');

      addMessage('That one is best answered by a person on our team. Your question is ready to send on WhatsApp.', 'bot').append(
        $('<a class="chat__whatsapp" target="_blank" rel="noopener noreferrer">').attr('href', WHATSAPP + '?text=' + encodeURIComponent(message)).text('Continue on WhatsApp'),
        $('<a>').attr('href', ROOT + 'start-a-project.html').text('Or use the project form')
      );
      $log.scrollTop($log[0].scrollHeight);
    }

    function remember(question, reply) {
      history.push({ role: 'user', text: question }, { role: 'bot', text: reply });
      history = history.slice(-6);
    }

    function answer(question, reply) {
      addMessage(reply, 'bot');
      remember(question, reply);
    }

    function ask(question) {
      if (busy) return;
      addMessage(question, 'user');
      $suggestions.prop('hidden', true);

      if (CHAT_ANSWERS.hasOwnProperty(question)) { answer(question, CHAT_ANSWERS[question]); return; }
      if (!online) { addHandoff(question); return; }

      busy = true;
      var $typing = addMessage('', 'bot').addClass('chat__msg--typing').html('<span></span><span></span><span></span>');
      var controller = new AbortController();
      var timer = window.setTimeout(function () { controller.abort(); }, 30000);

      fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question, history: history }),
        signal: controller.signal
      })
        .then(function (response) {
          if (!response.ok) throw new Error('Chat request failed');
          return response.json();
        })
        .then(function (data) {
          if (!data.reply) throw new Error('Empty reply');
          $typing.remove();
          answer(question, data.reply);
        })
        .catch(function () {
          $typing.remove();
          addHandoff(question);
        })
        .then(function () {
          window.clearTimeout(timer);
          busy = false;
        });
    }

    /* --- Open / close --- */
    function toggle(open) {
      $panel.prop('hidden', !open);
      $launcher.attr('aria-expanded', String(open)).toggleClass('is-open', open);

      if (!open) {
        $launcher.trigger('focus');
        return;
      }
      if (!$log.children().length) addMessage('Hi! I am Vis, the Enorvis agent. Do you need a website, automation or both?', 'bot');
      if (!reduceMotion) gsap.fromTo($panel[0], { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' });
      $input.trigger('focus');
    }

    $launcher.on('click', function () { toggle($panel.prop('hidden')); });
    $panel.find('.chat__close').on('click', function () { toggle(false); });
    $panel.on('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
    $suggestions.on('click', 'button', function () { ask($(this).text()); });

    $panel.find('form').on('submit', function (e) {
      e.preventDefault();
      var question = String($input.val()).trim();
      if (!question || busy) return;
      $input.val('');
      ask(question);
    });
  }

  /* ---------- Boot ---------- */
  $(function () {
    initLoader();
    initScrollProgress();
    initSmoothScroll();
    initHeader();
    initStory();
    initTiles();
    initReveals();
    initFooterLine();
    initProjectForm();
    initCursorLine();
    initMagnetic();
    initChat();
  });

})(window.jQuery, window.gsap);
