/* ==========================================================================
   Enorvis — main.js
   --------------------------------------------------------------------------
   Dependencies (loaded before this file):
   jQuery 4.1.0 · GSAP 3 + ScrollTrigger · Lenis · three.js r128

   Modules
   1.  Config
   2.  Environment & helpers
   3.  Time (visitor's own time zone)
   4.  Smooth scroll
   5.  Cursor & magnetic buttons
   6.  Header & menu
   7.  Hero WebGL orb
   8.  Scroll animations
   9.  Service demos
   10. Pricing spotlight
   11. Contact form
   12. Footer clock & world times
   13. Footer wordmark spotlight
   14. Opening sequence
   15. Vis — chat agent
   16. Boot
   ========================================================================== */

(function ($) {
  'use strict';

  /* 1. Config
     ======================================================================== */
  const CONFIG = {
    whatsapp: '923000130536',

    /* Vis can answer locally (built-in knowledge below) or through your own
       n8n / AI workflow. Paste an n8n "Webhook" node URL here to switch.
       Request  (POST JSON): { sessionId, message, history: [{ role, text }] }
       Response (JSON):      { "reply": "text or simple HTML" }
       If the webhook fails, Vis falls back to its local answers. */
    visWebhookUrl: '',

    /* Contact form. Paste an n8n "Webhook" node URL here to receive enquiries.
       Request (POST JSON): { name, email, company, budget, services: [], message }
       While this is empty, the form opens WhatsApp with the enquiry filled in. */
    contactWebhookUrl: '',

    visTeaserDelay: 12000,
    worldCities: [
      { name: 'New York', zone: 'America/New_York' },
      { name: 'London', zone: 'Europe/London' },
      { name: 'Dubai', zone: 'Asia/Dubai' },
      { name: 'Singapore', zone: 'Asia/Singapore' },
      { name: 'Sydney', zone: 'Australia/Sydney' }
    ]
  };


  /* 2. Environment & helpers
     ======================================================================== */
  const ENV = {
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    finePointer: window.matchMedia('(hover: hover) and (pointer: fine)').matches,
    hasGsap: typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined',
    hasLenis: typeof window.Lenis !== 'undefined',
    hasThree: typeof window.THREE !== 'undefined',
    isMobile: () => window.innerWidth < 900
  };

  const pad = (n) => String(n).padStart(2, '0');

  const storage = {
    get(key) {
      try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
      try { window.sessionStorage.setItem(key, value); } catch (e) { /* storage unavailable */ }
    }
  };

  const waLink = (text) =>
    'https://wa.me/' + CONFIG.whatsapp + (text ? '?text=' + encodeURIComponent(text) : '');

  /* Runs fn on every animation frame, but only while el is on screen */
  const whileVisible = (el, fn) => {
    let frame = 0;
    const loop = () => { fn(); frame = window.requestAnimationFrame(loop); };

    new IntersectionObserver(([entry]) => {
      window.cancelAnimationFrame(frame);
      if (entry.isIntersecting) loop();
    }).observe(el);
  };


  /* 3. Time — always the visitor's own time zone
     ======================================================================== */
  const Time = {
    zone: (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC',

    /* "Karachi", "New York", "London"… from the IANA zone name */
    city() {
      const last = this.zone.split('/').pop() || 'Your time';
      return last.replace(/_/g, ' ');
    },

    /* "GMT+5", "EST", "BST"… */
    abbr(date) {
      try {
        const part = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
          .formatToParts(date || new Date())
          .find((p) => p.type === 'timeZoneName');
        return part ? part.value : '';
      } catch (e) {
        return '';
      }
    },

    /* Time in the visitor's own locale format (12h or 24h, as they use it) */
    localShort(date) {
      return (date || new Date()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    },

    /* { h, m, s } in any IANA zone */
    partsIn(zone) {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false
      }).formatToParts(new Date());
      const get = (type) => Number(parts.find((p) => p.type === type).value);
      return { h: get('hour') % 24, m: get('minute'), s: get('second') };
    },

    renderLabels() {
      const now = new Date();
      $('[data-local-time]').text(this.localShort(now));
      $('[data-local-zone]').text(this.abbr(now));
    },

    init() {
      this.renderLabels();
      window.setInterval(() => this.renderLabels(), 10000);
    }
  };


  /* 4. Smooth scroll
     ======================================================================== */
  const Scroll = {
    lenis: null,

    init() {
      if (ENV.hasLenis && !ENV.reduceMotion) {
        this.lenis = new window.Lenis({ lerp: 0.1 });
        this.lenis.stop();

        if (ENV.hasGsap) {
          this.lenis.on('scroll', window.ScrollTrigger.update);
          gsap.ticker.add((t) => this.lenis.raf(t * 1000));
          gsap.ticker.lagSmoothing(0);
        } else {
          const raf = (t) => { this.lenis.raf(t); window.requestAnimationFrame(raf); };
          window.requestAnimationFrame(raf);
        }
      }

      $(document).on('click', 'a[href^="#"]', (e) => {
        const id = $(e.currentTarget).attr('href');
        if (id === '#') return;
        const target = id === '#top' ? document.body : document.querySelector(id);
        if (!target) return;

        e.preventDefault();
        Menu.close();
        this.to(target, id === '#top' ? 0 : -20);
      });
    },

    to(target, offset) {
      if (this.lenis) {
        this.lenis.scrollTo(target, {
          offset: offset || 0,
          duration: 1.6,
          easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)   // ease in and out
        });
      } else {
        target.scrollIntoView({ behavior: ENV.reduceMotion ? 'auto' : 'smooth' });
      }
    },

    start() { if (this.lenis) this.lenis.start(); },
    stop() { if (this.lenis) this.lenis.stop(); },

    onScroll(fn) {
      if (this.lenis) {
        this.lenis.on('scroll', (e) => fn(e.scroll, e.velocity));
      } else {
        $(window).on('scroll', () => fn(window.scrollY, 0));
      }
    }
  };


  /* 5. Cursor & magnetic buttons
     ======================================================================== */
  const Cursor = {
    init() {
      if (!ENV.finePointer) return;

      const dot = document.querySelector('.cursor');
      const ring = document.querySelector('.cursor-ring');
      const $label = $('.cursor-ring__label');
      let mx = window.innerWidth / 2;
      let my = window.innerHeight / 2;
      let rx = mx;
      let ry = my;

      $(window).on('mousemove', (e) => {
        mx = e.clientX;
        my = e.clientY;
        dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      });

      const follow = () => {
        rx += (mx - rx) * 0.16;
        ry += (my - ry) * 0.16;
        ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
        window.requestAnimationFrame(follow);
      };
      follow();

      $(document)
        .on('mouseenter', 'a, button, [data-cursor]', function () {
          ring.classList.add('is-hover');
          $label.text($(this).data('cursor') || '');
        })
        .on('mouseleave', 'a, button, [data-cursor]', () => ring.classList.remove('is-hover'));

      $('.magnetic').each(function () {
        const el = this;
        $(el)
          .on('mousemove', (e) => {
            const r = el.getBoundingClientRect();
            const x = e.clientX - r.left - r.width / 2;
            const y = e.clientY - r.top - r.height / 2;
            el.style.transition = 'transform .2s';
            el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
          })
          .on('mouseleave', () => {
            el.style.transition = 'transform .7s cubic-bezier(.22,1,.36,1)';
            el.style.transform = '';
          });
      });
    }
  };


  /* 6. Header & menu
     ======================================================================== */
  const Menu = {
    $root: $(document.documentElement),

    toggle() { this.isOpen() ? this.close() : this.open(); },
    isOpen() { return this.$root.hasClass('menu-open'); },

    open() {
      this.$root.addClass('menu-open');
      $('#burger').attr({ 'aria-expanded': 'true', 'aria-label': 'Close menu' });
      $('#menu').attr('aria-hidden', 'false');
      Scroll.stop();
    },

    close() {
      if (!this.isOpen()) return;
      this.$root.removeClass('menu-open');
      $('#burger').attr({ 'aria-expanded': 'false', 'aria-label': 'Open menu' });
      $('#menu').attr('aria-hidden', 'true');
      Scroll.start();
    }
  };

  const Header = {
    init() {
      const $header = $('#header');
      const progress = document.getElementById('scrollProgress');
      let lastY = 0;
      let max = 0;

      // Measured when the page height changes, not on every scroll event
      const measure = () => { max = document.documentElement.scrollHeight - window.innerHeight; };
      new ResizeObserver(measure).observe(document.body);
      $(window).on('resize', measure);

      Scroll.onScroll((y) => {
        $header.toggleClass('is-compact', y > 80);

        if (y > lastY + 4 && y > window.innerHeight * 1.2 && !Menu.isOpen()) $header.addClass('is-hidden');
        if (y < lastY - 4) $header.removeClass('is-hidden');
        lastY = y;

        progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      });

      // Sliding pill behind the hovered nav link
      const $nav = $('#nav');
      const $pill = $nav.find('.nav__pill');
      $nav.find('a')
        .on('mouseenter', function () {
          $pill.css({ left: this.offsetLeft, width: this.offsetWidth, opacity: 1 });
        });
      $nav.on('mouseleave', () => $pill.css('opacity', 0));

      $('#burger').on('click', () => Menu.toggle());
      $(document).on('keydown', (e) => { if (e.key === 'Escape') Menu.close(); });
    }
  };


  /* 7. Hero WebGL orb
     ======================================================================== */
  const HeroGL = {
    state: { scroll: 0, intro: 0, visible: true },
    canvas: null,

    NOISE: `
      vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
      vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
      vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
      vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
      float snoise(vec3 v){
        const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
        vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
        vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
        vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
        vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
        float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
        vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
        vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
        vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
        vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
        vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
        vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
        vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
        p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
        vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
        return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
      }`,

    init() {
      if (!ENV.hasThree) return false;
      const THREE = window.THREE;
      this.canvas = document.getElementById('heroCanvas');

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
      } catch (e) {
        return false;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, ENV.isMobile() ? 1.5 : 1.75));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.z = 8;

      /* Orb */
      const orbMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAmp: { value: 0.2 },
          uMouse: { value: new THREE.Vector2() }
        },
        vertexShader: this.NOISE + `
          uniform float uTime; uniform float uAmp; uniform vec2 uMouse;
          varying vec3 vPos; varying float vD; varying vec3 vN;

          float disp(vec3 n){
            float a = snoise(n * .9 + vec3(uTime * .14, uTime * .1, 0.) + vec3(uMouse * .35, 0.));
            float b = snoise(n * 2.1 - vec3(0., uTime * .18, uTime * .08)) * .22;
            return (a + b) * uAmp;
          }

          void main(){
            vec3 nrm = normalize(position);
            vec3 tg = normalize(cross(nrm, abs(nrm.y) > .99 ? vec3(1.,0.,0.) : vec3(0.,1.,0.)));
            vec3 bt = normalize(cross(nrm, tg));
            float e = .012;
            vec3 n1 = normalize(position + tg * e);
            vec3 n2 = normalize(position + bt * e);
            float r = length(position);
            float d = disp(nrm);
            vec3 p0 = nrm * r + nrm * d;
            vec3 p1 = n1 * r + n1 * disp(n1);
            vec3 p2 = n2 * r + n2 * disp(n2);
            vec3 nn = normalize(cross(p1 - p0, p2 - p0));
            if (dot(nn, nrm) < 0.) nn = -nn;
            vN = normalize(normalMatrix * nn);
            vD = d;
            vec4 mv = modelViewMatrix * vec4(p0, 1.);
            vPos = mv.xyz;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vPos; varying float vD; varying vec3 vN;

          void main(){
            vec3 n = normalize(vN);
            vec3 v = normalize(-vPos);
            float fr = pow(1. - max(dot(n, v), 0.), 2.4);

            vec3 blue = vec3(.184,.42,1.), purple = vec3(.48,.25,.95);
            vec3 orange = vec3(1.,.48,.24), deep = vec3(.015,.015,.045);

            float t = smoothstep(-.35, .35, vD + n.y * .25);
            vec3 col = mix(deep, mix(blue, purple, t), .18 + .25 * fr);

            float band = sin(vD * 16. + n.x * 4. + uTime * .5) * .5 + .5;
            col += mix(blue, purple, band) * pow(band, 6.) * .25;

            float rim = fr * smoothstep(0., 1., dot(n, normalize(vec3(.8,-.7,.2))));
            col = mix(col, orange, clamp(rim * 1.2, 0., .85));
            col += fr * mix(blue, purple, .4) * .9;

            vec3 l = normalize(vec3(-.6,.8,.7));
            col += pow(max(dot(reflect(-l, n), v), 0.), 48.) * vec3(.9,.95,1.) * .9;
            col += pow(max(dot(reflect(-normalize(vec3(.7,-.5,.6)), n), v), 0.), 30.) * orange * .5;

            gl_FragColor = vec4(col, 1.);
          }`
      });

      const segments = ENV.isMobile() ? 140 : 200;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(1.35, segments, segments), orbMaterial);
      const group = new THREE.Group();
      group.add(orb);
      scene.add(group);

      /* Particle ring ("continuum") */
      const count = ENV.isMobile() ? 1600 : 3200;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const phases = new Float32Array(count);
      const palette = {
        blue: new THREE.Color('#2F6BFF'),
        purple: new THREE.Color('#7B3FF2'),
        orange: new THREE.Color('#FF7A3D'),
        white: new THREE.Color('#CFD8FF')
      };

      for (let i = 0; i < count; i++) {
        const inRing = i < count * 0.78;
        const angle = Math.random() * Math.PI * 2;
        const radius = inRing ? 2.35 + (Math.random() - 0.5) * 1.1 * Math.random() : 2 + Math.random() * 4.5;
        const y = inRing ? (Math.random() - 0.5) * 0.14 : (Math.random() - 0.5) * 6;

        positions.set([Math.cos(angle) * radius, y, Math.sin(angle) * radius], i * 3);

        const k = Math.random();
        const c = k < 0.1 ? palette.orange : k < 0.5 ? palette.blue : k < 0.85 ? palette.purple : palette.white;
        colors.set([c.r, c.g, c.b], i * 3);

        sizes[i] = inRing ? Math.random() * 1.6 + 0.5 : Math.random() * 1.2 + 0.3;
        phases[i] = Math.random() * Math.PI * 2;
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));

      const pointsMaterial = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        vertexShader: `
          attribute float size; attribute float phase;
          uniform float uTime; uniform float uPR;
          varying vec3 vC; varying float vA;
          void main(){
            vC = color;
            vec3 p = position;
            p.y += sin(uTime * .8 + phase) * .04;
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            gl_PointSize = size * uPR * (26. / -mv.z);
            vA = .55 + .45 * sin(uTime * 1.5 + phase);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying vec3 vC; varying float vA;
          void main(){
            float a = smoothstep(.5, 0., length(gl_PointCoord - .5));
            gl_FragColor = vec4(vC * a * vA, a * vA);
          }`
      });

      const points = new THREE.Points(geometry, pointsMaterial);
      points.rotation.set(0.38, 0, -0.18);
      group.add(points);

      /* Interaction */
      const mouse = { x: 0, y: 0, tx: 0, ty: 0, speed: 0 };
      $(window).on('pointermove', (e) => {
        const nx = e.clientX / window.innerWidth * 2 - 1;
        const ny = -(e.clientY / window.innerHeight * 2 - 1);
        mouse.speed = Math.min(1, mouse.speed + Math.hypot(nx - mouse.tx, ny - mouse.ty) * 2);
        mouse.tx = nx;
        mouse.ty = ny;
      });

      const resize = () => {
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
      };
      resize();
      $(window).on('resize', resize);

      const clock = new THREE.Clock();
      const state = this.state;

      const frame = () => {
        window.requestAnimationFrame(frame);
        if (!state.visible || document.hidden) return;

        const t = clock.getElapsedTime();
        const mobile = ENV.isMobile();

        mouse.x += (mouse.tx - mouse.x) * 0.05;
        mouse.y += (mouse.ty - mouse.y) * 0.05;
        mouse.speed *= 0.95;

        orbMaterial.uniforms.uTime.value = t;
        orbMaterial.uniforms.uAmp.value = 0.2 + mouse.speed * 0.18 + state.scroll * 0.2;
        orbMaterial.uniforms.uMouse.value.set(mouse.x, mouse.y);
        pointsMaterial.uniforms.uTime.value = t;

        const baseX = mobile ? 0.45 : 1.95;
        const baseY = mobile ? 1.4 : 0.2;
        group.position.x = baseX + mouse.x * 0.18 + state.scroll * (mobile ? 0 : 0.6);
        group.position.y = baseY + mouse.y * 0.12 + state.scroll * 1.6;
        group.scale.setScalar((mobile ? 0.62 : 0.9) * (0.2 + 0.8 * state.intro) * (1 - state.scroll * 0.25));

        orb.rotation.y = t * 0.12 + mouse.x * 0.4;
        orb.rotation.x = mouse.y * 0.3;
        points.rotation.y = t * 0.08 + state.scroll * 1.4;

        renderer.render(scene, camera);
      };
      frame();

      return true;
    }
  };


  /* 8. Scroll animations
     ======================================================================== */
  const ScrollFX = {
    splitWords(el) {
      const walk = (node) => {
        Array.from(node.childNodes).forEach((child) => {
          if (child.nodeType === 3) {
            const frag = document.createDocumentFragment();
            child.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) {
                frag.appendChild(document.createTextNode(part));
              } else {
                const span = document.createElement('span');
                span.className = 'word';
                span.textContent = part;
                frag.appendChild(span);
              }
            });
            node.replaceChild(frag, child);
          } else if (child.nodeType === 1) {
            if (child.tagName === 'EM') child.classList.add('word');
            else walk(child);
          }
        });
      };
      walk(el);
      return el.querySelectorAll('.word');
    },

    marquee() {
      const track = document.getElementById('marquee');
      track.innerHTML += track.innerHTML;
      let half = 0;
      new ResizeObserver(() => { half = track.scrollWidth / 2; }).observe(track);
      let x = 0;
      let velocity = 0;

      Scroll.onScroll((y, v) => { velocity = v || 0; });

      gsap.ticker.add(() => {
        const dir = velocity < 0 ? -1 : 1;
        x -= (1.1 + Math.abs(velocity) * 0.35) * dir;
        if (x < -half) x += half;
        if (x > 0) x -= half;
        const skew = gsap.utils.clamp(-12, 12, -velocity * 0.6);
        track.style.transform = `translateX(${x}px) skewX(${skew}deg)`;
        velocity *= 0.9;
      });
    },

    /* The line drops from the first node to the last. Its tip stays on one
       viewport line, and each node lights up as the tip reaches it. */
    processRail() {
      const ST = window.ScrollTrigger;
      const tipLine = 'center 62%';
      const steps = document.getElementById('steps');
      const nodes = gsap.utils.toArray('.step__node', steps);
      const last = nodes[nodes.length - 1];

      const measure = () => {
        const nodeCentre = last.offsetTop + last.offsetHeight / 2;
        steps.style.setProperty('--rail-end', (last.parentElement.offsetHeight - nodeCentre) + 'px');
      };
      measure();
      ST.addEventListener('refreshInit', measure);

      gsap.fromTo('#railFill', { clipPath: 'inset(0% 0% 100% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
        scrollTrigger: { trigger: nodes[0], start: tipLine, endTrigger: last, end: tipLine, scrub: true }
      });

      nodes.forEach((node) => {
        ST.create({
          trigger: node, start: tipLine,
          onEnter: () => node.parentElement.classList.add('is-active'),
          onLeaveBack: () => node.parentElement.classList.remove('is-active')
        });
      });
    },

    init() {
      if (!ENV.hasGsap) return;
      const ST = window.ScrollTrigger;

      /* Hero ↔ orb */
      if (HeroGL.canvas) {
        ST.create({
          trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true,
          onUpdate: (s) => { HeroGL.state.scroll = s.progress; }
        });
        ST.create({
          trigger: '.statement', start: 'top 90%', end: 'top 20%', scrub: true,
          onUpdate: (s) => {
            const o = 1 - s.progress;
            HeroGL.canvas.style.opacity = o;
            HeroGL.state.visible = o > 0.01;
            HeroGL.canvas.style.visibility = HeroGL.state.visible ? '' : 'hidden';
          }
        });
      }

      gsap.to('.hero__inner', {
        yPercent: -12, opacity: 0.2, ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
      });

      this.marquee();

      /* Statement — words light up */
      const words = this.splitWords(document.getElementById('statement'));
      gsap.to(words, {
        opacity: 1, stagger: 0.08, ease: 'none',
        scrollTrigger: { trigger: '#statement', start: 'top 78%', end: 'bottom 45%', scrub: true }
      });

      gsap.utils.toArray('.section-title').forEach((title) => {
        gsap.from(title, {
          y: 80, opacity: 0, duration: 1.3, ease: 'expo.out',
          scrollTrigger: { trigger: title, start: 'top 85%' }
        });
      });

      /* Services — horizontal on desktop, stacked on mobile */
      const media = gsap.matchMedia();

      media.add('(min-width: 901px)', () => {
        const track = document.getElementById('servicesTrack');
        const distance = () => track.scrollWidth - window.innerWidth;

        const tween = gsap.to(track, {
          x: () => -distance(), ease: 'none',
          scrollTrigger: {
            trigger: '#servicesPin', start: 'top top', end: () => '+=' + distance(),
            pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true,
            refreshPriority: 1   // adds page height, so measure it before the sections below
          }
        });

        gsap.utils.toArray('.card__visual', track).forEach((visual) => {
          gsap.from(visual, {
            scale: 0.85, rotate: -3, opacity: 0.3, ease: 'none',
            scrollTrigger: {
              trigger: visual.parentElement, containerAnimation: tween,
              start: 'left 95%', end: 'left 40%', scrub: true
            }
          });
        });
      });

      media.add('(max-width: 900px)', () => {
        gsap.utils.toArray('.card').forEach((card) => {
          gsap.from(card, {
            y: 60, opacity: 0, duration: 1, ease: 'expo.out',
            scrollTrigger: { trigger: card, start: 'top 88%' }
          });
        });
      });

      this.processRail();

      gsap.utils.toArray('.step').forEach((step) => {
        gsap.from(step.querySelectorAll('h4, p, .mono'), {
          y: 40, opacity: 0, stagger: 0.08, duration: 1, ease: 'expo.out',
          scrollTrigger: { trigger: step, start: 'top 82%' }
        });
      });

      /* Counters */
      $('[data-count]').each(function () {
        const el = this;
        const counter = { value: 0 };
        gsap.to(counter, {
          value: Number($(el).data('count')), duration: 2, ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 85%' },
          onUpdate: () => { el.textContent = Math.round(counter.value); }
        });
      });

      gsap.from('.plan', {
        y: 80, opacity: 0, stagger: 0.12, duration: 1.2, ease: 'expo.out',
        scrollTrigger: { trigger: '.plans', start: 'top 80%' }
      });

      gsap.from('.contact__lead, .contact__links, .form', {
        y: 50, opacity: 0, stagger: 0.1, duration: 1.2, ease: 'expo.out',
        scrollTrigger: { trigger: '.contact__grid', start: 'top 75%' }
      });

      gsap.from('#ctaTitle .line > span', {
        yPercent: 110, rotate: 4, stagger: 0.1, duration: 1.4, ease: 'expo.out',
        scrollTrigger: { trigger: '#ctaTitle', start: 'top 80%' }
      });

      /* Footer */
      gsap.from('#clock', {
        scale: 0.6, opacity: 0, rotate: -40, duration: 2, ease: 'expo.out',
        scrollTrigger: { trigger: '.footer', start: 'top 75%' }
      });
      gsap.from('#footerWord svg', {
        yPercent: 40, opacity: 0, duration: 1.8, ease: 'expo.out',
        scrollTrigger: { trigger: '#footerWord', start: 'top 95%' }
      });

      ST.refresh();
    }
  };


  /* 9. Service demos (looping mini UIs)
     ======================================================================== */
  const Demos = {
    buildWave() {
      $('.js-wave').each(function () {
        for (let i = 0; i < 34; i++) {
          $('<i>').css({
            animationDelay: (-Math.random() * 1.1).toFixed(2) + 's',
            animationDuration: (0.7 + Math.random() * 0.8).toFixed(2) + 's'
          }).appendTo(this);
        }
      });
    },

    loop(box) {
      const $box = $(box);
      const items = $box.children('.ui, .bubble').not('.is-static').toArray();
      const step = Number($box.data('step')) || 1000;
      const isChat = $box.data('chat') === true;
      let index = 0;
      let timer = null;
      let $typing = null;

      const clearTyping = () => { if ($typing) { $typing.remove(); $typing = null; } };

      const next = () => {
        if (index >= items.length) {
          timer = setTimeout(() => {
            $(items).removeClass('is-shown');
            index = 0;
            timer = setTimeout(next, 600);
          }, 2600);
          return;
        }

        const item = items[index];

        if (isChat && item.classList.contains('bubble--out') && !$typing) {
          $typing = $('<div class="bubble bubble--out typing is-shown"><i></i><i></i><i></i></div>').insertBefore(item);
          timer = setTimeout(() => {
            clearTyping();
            item.classList.add('is-shown');
            index++;
            timer = setTimeout(next, step);
          }, 900);
          return;
        }

        item.classList.add('is-shown');
        index++;
        timer = setTimeout(next, step);
      };

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!timer) next();
          } else {
            clearTimeout(timer);
            timer = null;
            clearTyping();
          }
        });
      }, { threshold: 0.25 });

      observer.observe(box);
    },

    init() {
      this.buildWave();
      if (ENV.reduceMotion) {
        $('.js-demo').children().addClass('is-shown');
        return;
      }
      $('.js-demo').each((i, box) => this.loop(box));
    }
  };


  /* 10. Pricing spotlight
     ======================================================================== */
  const Pricing = {
    init() {
      $('.plan').on('pointermove', function (e) {
        const r = this.getBoundingClientRect();
        this.style.setProperty('--x', (e.clientX - r.left) + 'px');
        this.style.setProperty('--y', (e.clientY - r.top) + 'px');
      });
    }
  };


  /* 11. Contact form
     ======================================================================== */
  const ContactForm = {
    $form: null,

    init() {
      this.$form = $('#contactForm');
      if (CONFIG.contactWebhookUrl) $('#contactNote').text('Or email hello@enorvis.com directly.');

      this.$form
        .on('blur', '[required]', (e) => this.validate(e.target))
        .on('input change', '.is-invalid [required]', (e) => this.validate(e.target))
        .on('submit', (e) => {
          e.preventDefault();
          this.submit();
        });
    },

    validate(input) {
      const valid = input.value.trim() !== '' && input.checkValidity();
      $(input).attr('aria-invalid', String(!valid)).closest('.field').toggleClass('is-invalid', !valid);
      return valid;
    },

    data() {
      const form = new FormData(this.$form.get(0));
      const text = (key) => String(form.get(key) || '').trim();
      return {
        name: text('name'),
        email: text('email'),
        company: text('company'),
        budget: text('budget'),
        services: form.getAll('services'),
        message: text('message')
      };
    },

    submit() {
      const invalid = this.$form.find('[required]').toArray().filter((input) => !this.validate(input));
      if (invalid.length) {
        invalid[0].focus();
        return;
      }

      if (CONFIG.contactWebhookUrl) this.sendToWebhook(this.data());
      else this.openWhatsApp(this.data());
    },

    whatsAppUrl(data) {
      return waLink([
        `Hi Enorvis, I'm ${data.name}${data.company ? ' from ' + data.company : ''}.`,
        data.message,
        data.services.length ? 'Interested in: ' + data.services.join(', ') : '',
        'Budget: ' + data.budget,
        'Email: ' + data.email
      ].filter(Boolean).join('\n'));
    },

    openWhatsApp(data) {
      const url = this.whatsAppUrl(data);
      window.open(url, '_blank', 'noopener');
      this.done('One last step.', [
        'Press send in WhatsApp and your message reaches us. Didn\'t open? ',
        $('<a target="_blank" rel="noopener">').attr('href', url).text('Open WhatsApp')
      ]);
    },

    sendToWebhook(data) {
      const $button = this.$form.find('[type="submit"]').prop('disabled', true);
      const $note = $('#contactNote').removeClass('is-error').text('Sending…');

      $.ajax({
        url: CONFIG.contactWebhookUrl,
        method: 'POST',
        contentType: 'application/json',
        timeout: 20000,
        data: JSON.stringify(data)
      })
        .done(() => this.done('Message received.', 'Thanks! We\'ll get back to you within one business day.'))
        .fail(() => {
          $note.addClass('is-error').empty().append(
            'That didn\'t send. Please try again, or ',
            $('<a target="_blank" rel="noopener">').attr('href', this.whatsAppUrl(data)).text('send it on WhatsApp'), '.'
          );
        })
        .always(() => $button.prop('disabled', false));
    },

    done(title, content) {
      $('#contactDoneTitle').text(title);
      $('#contactDoneText').empty().append(content);
      this.$form.addClass('is-sent');
      document.getElementById('contactDone').focus({ preventScroll: true });
      if (ENV.hasGsap) window.ScrollTrigger.refresh();   // the page just got shorter
    }
  };


  /* 12. Footer clock & world times (visitor's local time)
     ======================================================================== */
  const FooterClock = {
    NS: 'http://www.w3.org/2000/svg',

    el(tag, attrs, parent) {
      const node = document.createElementNS(this.NS, tag);
      Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
      parent.appendChild(node);
      return node;
    },

    buildFace(svg) {
      const defs = this.el('defs', {}, svg);
      defs.innerHTML = `
        <filter id="clockGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <linearGradient id="clockRing" x1="0" y1="-300" x2="0" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#2F6BFF" stop-opacity=".9"/>
          <stop offset=".6" stop-color="#7B3FF2" stop-opacity=".5"/>
          <stop offset="1" stop-color="#7B3FF2" stop-opacity=".05"/>
        </linearGradient>
        <radialGradient id="clockFaceFill">
          <stop offset="0" stop-color="#0D0F24"/><stop offset="1" stop-color="#06060B"/>
        </radialGradient>`;

      this.el('circle', { r: 236, fill: 'url(#clockFaceFill)' }, svg);
      this.el('circle', { r: 270, fill: 'none', stroke: 'url(#clockRing)', 'stroke-width': 1 }, svg);
      this.el('circle', { r: 236, fill: 'none', stroke: 'rgba(255,255,255,.08)', 'stroke-width': 1 }, svg);

      const ticks = [];
      for (let i = 0; i < 60; i++) {
        const a = i / 60 * Math.PI * 2;
        const major = i % 5 === 0;
        const r1 = major ? 212 : 222;
        const base = major ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.2)';
        const tick = this.el('line', {
          x1: Math.sin(a) * r1, y1: -Math.cos(a) * r1,
          x2: Math.sin(a) * 232, y2: -Math.cos(a) * 232,
          stroke: base, 'stroke-width': major ? 2.5 : 1.2, 'stroke-linecap': 'round'
        }, svg);
        tick.dataset.base = base;
        ticks.push(tick);
      }

      // 24-hour outer ring
      for (let h = 0; h < 24; h += 3) {
        const a = h / 24 * Math.PI * 2;
        const label = this.el('text', {
          x: Math.sin(a) * 254, y: -Math.cos(a) * 254 + 4, 'text-anchor': 'middle',
          fill: 'rgba(255,255,255,.35)', 'font-family': 'JetBrains Mono, monospace', 'font-size': 11
        }, svg);
        label.textContent = pad(h);
      }

      const hands = {
        hour: this.el('line', { x1: 0, y1: 18, x2: 0, y2: -120, stroke: '#fff', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg),
        minute: this.el('line', { x1: 0, y1: 22, x2: 0, y2: -185, stroke: '#CFD8FF', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg),
        second: this.el('line', { x1: 0, y1: 34, x2: 0, y2: -214, stroke: '#FF7A3D', 'stroke-width': 2, 'stroke-linecap': 'round', filter: 'url(#clockGlow)' }, svg),
        day: this.el('circle', { r: 5, fill: '#FF7A3D', filter: 'url(#clockGlow)' }, svg)
      };

      this.el('circle', { r: 9, fill: '#FF7A3D', filter: 'url(#clockGlow)' }, svg);
      this.el('circle', { r: 3, fill: '#06060B' }, svg);

      return { ticks, hands };
    },

    buildCities() {
      const youZone = Time.zone;
      const cities = CONFIG.worldCities.slice();
      const match = cities.find((c) => c.zone === youZone);

      if (match) {
        match.isYou = true;
      } else {
        cities.unshift({ name: Time.city(), zone: youZone, isYou: true });
      }

      const $list = $('#cities').empty();
      cities.forEach((city) => {
        $('<li class="city">')
          .toggleClass('is-you', !!city.isYou)
          .append('<i class="city__dot"></i>')
          .append($('<span class="city__name">').text(city.name).append(city.isYou ? '<small>YOU</small>' : ''))
          .append('<time>--:--</time>')
          .appendTo($list);
      });

      return { cities, $rows: $list.children() };
    },

    init() {
      const svg = document.getElementById('clockFace');
      if (!svg) return;

      const { ticks, hands } = this.buildFace(svg);
      const { cities, $rows } = this.buildCities();
      const sweep = document.getElementById('clockSweep');
      const digital = document.getElementById('clockDigital');

      $('#clockZone').text(Time.city() + ' · ' + Time.abbr());

      let lastSecond = -1;

      const tick = () => {
        const now = new Date();          // visitor's own local time
        const h = now.getHours();
        const m = now.getMinutes();
        const s = now.getSeconds();
        const sec = s + now.getMilliseconds() / 1000;
        const min = m + sec / 60;
        const hr = (h % 12) + min / 60;

        hands.second.setAttribute('transform', `rotate(${sec * 6})`);
        hands.minute.setAttribute('transform', `rotate(${min * 6})`);
        hands.hour.setAttribute('transform', `rotate(${hr * 30})`);

        const dayAngle = (h + min / 60) / 24 * Math.PI * 2;
        hands.day.setAttribute('cx', Math.sin(dayAngle) * 270);
        hands.day.setAttribute('cy', -Math.cos(dayAngle) * 270);

        sweep.style.transform = `rotate(${sec * 6}deg)`;

        if (s !== lastSecond) {
          lastSecond = s;
          digital.innerHTML = `${pad(h)}:${pad(m)}<span>:${pad(s)}</span>`;

          ticks.forEach((t, i) => t.setAttribute('stroke', i === s ? '#FF7A3D' : t.dataset.base));

          $rows.each(function (i) {
            const p = Time.partsIn(cities[i].zone);
            const isDay = p.h >= 7 && p.h < 19;
            $(this).find('time').text(pad(p.h) + ':' + pad(p.m));
            $(this).find('.city__dot').attr('class', 'city__dot ' + (isDay ? 'is-day' : 'is-night'));
          });
        }
      };
      whileVisible(svg, tick);
    }
  };


  /* 13. Footer wordmark spotlight
     ======================================================================== */
  const WordSpot = {
    init() {
      const wrap = document.getElementById('footerWord');
      const spot = document.getElementById('wordSpot');
      if (!wrap || !spot) return;

      const svg = wrap.querySelector('svg');
      let sx = 500, sy = 160, tx = null, ty = null;

      $(wrap)
        .on('pointermove', (e) => {
          const r = svg.getBoundingClientRect();
          tx = 305 + (e.clientX - r.left) / r.width * 395;
          ty = 112 + (e.clientY - r.top) / r.height * 92;
        })
        .on('pointerleave', () => { tx = null; ty = null; });

      whileVisible(wrap, () => {
        const t = performance.now() / 1000;
        const gx = tx !== null ? tx : 500 + Math.sin(t * 0.5) * 170;
        const gy = ty !== null ? ty : 160;
        sx += (gx - sx) * 0.08;
        sy += (gy - sy) * 0.08;
        spot.setAttribute('cx', sx);
        spot.setAttribute('cy', sy);
      });
    }
  };


  /* 14. Opening sequence
     ======================================================================== */
  const Intro = {
    heroIn() {
      const tl = gsap.timeline();
      tl.from('#heroTitle .line > span', { yPercent: 115, rotate: 5, duration: 1.6, stagger: 0.09, ease: 'expo.out' })
        .from('.js-reveal', { y: 30, opacity: 0, duration: 1.2, stagger: 0.08, ease: 'expo.out' }, '-=1.2')
        .from('.header__bar', { y: -40, opacity: 0, duration: 1.2, ease: 'expo.out' }, '-=1.3');
      if (HeroGL.canvas) tl.to(HeroGL.state, { intro: 1, duration: 2.4, ease: 'expo.out' }, 0);
    },

    finish() {
      $('#loader').remove();
      $('body').removeClass('is-loading');
      Scroll.start();
      ScrollFX.init();
      Vis.scheduleTeaser();
    },

    skip() {
      HeroGL.state.intro = 1;
      this.finish();
    },

    play() {
      if (ENV.reduceMotion || !ENV.hasGsap) { this.skip(); return; }

      const loader = document.getElementById('loader');
      const center = document.getElementById('loaderCenter');
      const mark = document.getElementById('loaderMark');
      const tiles = gsap.utils.toArray('.tile', loader);
      const others = tiles.filter((t) => t !== center);
      const labels = loader.querySelectorAll('.tile__w, .tile__n');
      const countEl = document.getElementById('loaderCount');
      const counter = { value: 0 };

      const length = mark.getTotalLength();
      gsap.set(mark, { strokeDasharray: length, strokeDashoffset: length });
      gsap.set(tiles, { scale: 0, rotate: () => gsap.utils.random(-14, 14), borderRadius: '50%' });
      gsap.set(labels, { yPercent: 120, opacity: 0 });

      // Offsets from the centre tile, measured once the grid is laid out
      const offset = (el, axis) => {
        const r = el.getBoundingClientRect();
        const c = center.getBoundingClientRect();
        return (axis === 'x' ? r.left - c.left : r.top - c.top) * 2.4;
      };

      const tl = gsap.timeline();
      tl.to(counter, {
        value: 100, duration: 2.6, ease: 'power2.inOut',
        onUpdate: () => { countEl.textContent = String(Math.round(counter.value)).padStart(3, '0'); }
      }, 0)
        .to(center, { scale: 1, rotate: 0, borderRadius: '', duration: 1, ease: 'expo.out' }, 0.1)
        .to(mark, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, 0.35)
        .to(center.querySelector('.tile__glow'), { opacity: 1, duration: 1 }, 0.8)
        .to(others, {
          scale: 1, rotate: 0, borderRadius: '', duration: 1.1, ease: 'expo.out',
          stagger: { each: 0.07, from: 'center', grid: [3, 3] }
        }, 0.45)
        .to(labels, { yPercent: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.03 }, 0.9)
        .to(others, { y: (i) => (i % 2 ? 12 : -12), duration: 0.6, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.9)

        .addLabel('out', 3.0)
        .to(others, {
          x: (i, el) => offset(el, 'x'),
          y: (i, el) => offset(el, 'y'),
          rotate: () => gsap.utils.random(-25, 25),
          scale: 0.6, opacity: 0, duration: 1.1, ease: 'expo.in'
        }, 'out')
        .to('.loader__count, .loader__caption', { opacity: 0, duration: 0.4 }, 'out')
        .to(mark, { opacity: 0, duration: 0.4 }, 'out+=0.7')
        .to(center, {
          scale: () => Math.max(window.innerWidth, window.innerHeight) / center.offsetWidth * 1.6,
          borderRadius: 0, duration: 1.2, ease: 'expo.inOut'
        }, 'out+=0.55')
        .set(loader, { backgroundColor: 'transparent' }, 'out+=1.5')
        .to(center, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 'out+=1.6')
        .add(() => this.heroIn(), 'out+=1.45')
        .add(() => this.finish(), 'out+=2.3');

      // Click anywhere during the intro to jump to the reveal
      $(loader).on('click', () => { if (tl.progress() < 0.55) tl.seek('out'); });
    }
  };


  /* 15. Vis — chat agent
     ======================================================================== */
  const Vis = {
    $root: null,
    $messages: null,
    $chips: null,
    $input: null,
    history: [],
    flow: null,          // active guided flow (quote)
    lead: {},
    busy: false,
    greeted: false,
    sessionId: 'vis-' + Math.random().toString(36).slice(2, 10),

    /* ---------- Knowledge ---------- */
    CHIPS_MAIN: ['What do you build?', 'Pricing', 'How it works', 'Get a quote', 'Talk to a human'],

    intents: [
      {
        id: 'greet',
        test: /^(hi|hey|hello|salam|assalam(u ?alaikum)?|yo|good (morning|afternoon|evening))[\s!.,]*$/i,
        reply: () => 'Hi there! I\'m Vis. Ask me anything about our AI agents, or I can put together a quick quote for you.',
        chips: ['What do you build?', 'Pricing', 'Get a quote']
      },
      {
        id: 'payment',
        test: /\b(payment|pay|upfront|deposit|milestone|installment|terms)\b/i,
        reply: () => 'Payment is simple:<ul><li>Projects <strong>under $2k</strong>: 50% upfront, 50% on delivery</li><li>Projects <strong>over $2k</strong>: 40% / 30% / 30% across milestones</li></ul>',
        chips: ['Pricing', 'Get a quote']
      },
      {
        id: 'pricing',
        test: /\b(price|pricing|cost|how much|budget|quote|rate|fee|\$)/i,
        reply: () => 'Builds are one-time projects:<ul><li><strong>Starter</strong>: $1k–2k, one focused agent</li><li><strong>Growth</strong>: $2k–5k, a connected system across calls, chat and follow-ups</li><li><strong>Scale</strong>: $5k–8k, a full AI workforce</li></ul>Want a tailored estimate?',
        chips: ['Get a quote', 'Payment terms', 'How it works']
      },
      {
        id: 'leadgen',
        test: /\b(lead|leads|prospect|outreach|cold email|lead gen)/i,
        reply: () => '<strong>Lead generation agent</strong>. It finds prospects that match your ideal customer, enriches their details, scores them and starts personalised outreach, then drops the hot ones into your CRM.',
        chips: ['Pricing', 'AI receptionist', 'Get a quote']
      },
      {
        id: 'receptionist',
        test: /\b(call|calls|phone|receptionist|voice|missed call|answering)/i,
        reply: () => '<strong>AI receptionist</strong>. A natural-sounding voice agent that picks up every call 24/7, answers common questions, books appointments straight into your calendar and passes urgent calls to a person.',
        chips: ['WhatsApp assistant', 'Pricing', 'Get a quote']
      },
      {
        id: 'whatsapp',
        test: /\b(whatsapp|chatbot|chat bot|web ?chat|instagram|messenger|dm)/i,
        reply: () => '<strong>WhatsApp &amp; chat assistant</strong>. It replies in seconds on WhatsApp and your website, knows your services and prices, captures customer details and hands warm leads to your team. (I\'m a small example of one.)',
        chips: ['Lead generation', 'Pricing', 'Get a quote']
      },
      {
        id: 'process',
        test: /\b(process|how (does|do) (it|you) work|steps|start|onboard)/i,
        reply: () => 'Four steps:<ul><li><strong>Discover</strong>: find where leads and calls slip away</li><li><strong>Design</strong>: script, rules and handoffs, approved by you</li><li><strong>Build &amp; connect</strong>: built in n8n and wired to your tools</li><li><strong>Launch &amp; improve</strong>: we monitor and tune it</li></ul>',
        chips: ['How long does it take?', 'Get a quote']
      },
      {
        id: 'timeline',
        test: /\b(how long|timeline|turnaround|when|deadline|weeks?|days?)\b/i,
        reply: () => 'It depends on the agent and how many tools it connects to. A focused single agent is much quicker than a multi-channel system. Share a few details and the team will give you a clear timeline.',
        chips: ['Get a quote', 'Talk to a human']
      },
      {
        id: 'tools',
        test: /\b(n8n|crm|hubspot|zoho|salesforce|google|calendar|calendly|integrat|connect|sheets|api)/i,
        reply: () => 'We build in <strong>n8n</strong> and connect agents to the tools you already use: calendars, CRMs, Google Workspace, WhatsApp, phone lines and more. If it has an API, we can usually plug into it.',
        chips: ['What do you build?', 'Get a quote']
      },
      {
        id: 'where',
        test: /\b(where|located|location|based|country|time ?zone|international)\b/i,
        reply: () => 'We\'re a remote agency working with businesses in the US, UK, Australia, New Zealand, Europe and the Middle East. Your agents work in your time zone, around the clock.',
        chips: ['What do you build?', 'Talk to a human']
      },
      {
        id: 'human',
        test: /\b(human|person|someone|real|talk|speak|contact|call me|reach|whatsapp number|email)\b/i,
        reply: () => 'Of course. The team is one tap away on WhatsApp.<br><a class="vis-msg__cta" href="' + waLink('Hi Enorvis, I was chatting with Vis on your website and would like to talk.') + '" target="_blank" rel="noopener">Open WhatsApp →</a>',
        chips: ['Get a quote', 'Pricing']
      },
      {
        id: 'services',
        test: /\b(what (do|can) you|services?|offer|build|agents?|automation|help me)\b/i,
        reply: () => 'We build three kinds of AI agents:<ul><li><strong>Lead generation</strong>: find, score and reach buyers</li><li><strong>AI receptionist</strong>: answers every call, books appointments</li><li><strong>WhatsApp &amp; chat assistant</strong>: instant replies, lead capture</li></ul>Each one connects to the tools you already use.',
        chips: ['Lead generation', 'AI receptionist', 'WhatsApp assistant']
      },
      {
        id: 'thanks',
        test: /\b(thanks|thank you|thx|great|awesome|perfect|cool)\b/i,
        reply: () => 'Happy to help! Anything else you\'d like to know?',
        chips: ['Get a quote', 'Talk to a human']
      }
    ],

    /* Guided quote flow — collects business, problem and name */
    quoteFlow: [
      {
        key: 'business',
        ask: 'Great, it only takes three questions. <strong>What kind of business do you run?</strong>',
        chips: ['Clinic / dental', 'Real estate', 'Agency / services', 'E-commerce']
      },
      {
        key: 'problem',
        ask: 'Got it. <strong>What\'s the biggest thing slipping through the cracks right now?</strong>',
        chips: ['Missed calls', 'Slow WhatsApp replies', 'Not enough leads', 'Manual follow-ups']
      },
      {
        key: 'name',
        ask: 'Last one: <strong>what\'s your name?</strong>',
        chips: []
      }
    ],

    /* ---------- UI ---------- */
    init() {
      this.$root = $('#vis');
      this.$messages = $('#visMessages');
      this.$chips = $('#visChips');
      this.$input = $('#visInput');

      $('#visLauncher').on('click', () => this.open());
      $('#visClose').on('click', () => this.close());
      $(document).on('click', '[data-open-vis]', (e) => { e.preventDefault(); this.open(); });

      $('#visTeaser')
        .on('click', (e) => {
          if ($(e.target).closest('.vis__teaser-close').length) {
            this.hideTeaser();
            return;
          }
          this.open();
        });

      $('#visForm').on('submit', (e) => {
        e.preventDefault();
        const text = String(this.$input.val() || '').trim();
        if (!text) return;
        this.$input.val('');
        this.handle(text);
      });

      this.$chips.on('click', '.vis__chip', (e) => this.handle($(e.currentTarget).text()));

      $(document).on('keydown', (e) => {
        if (e.key === 'Escape' && this.isOpen()) this.close();
      });

      // Keep the page from scrolling while the chat scrolls
      this.$messages.attr('data-lenis-prevent', '');
    },

    isOpen() { return this.$root.hasClass('is-open'); },

    open() {
      if (this.isOpen()) return;
      this.hideTeaser();
      $('#visBadge').removeClass('is-visible');
      this.$root.addClass('is-open');
      $('#visLauncher').attr('aria-expanded', 'true');
      $('#visPanel').attr('aria-hidden', 'false');
      storage.set('vis-seen', '1');

      if (window.innerWidth <= 600) {
        $('body').addClass('vis-locked');
        Scroll.stop();
      } else {
        setTimeout(() => this.$input.trigger('focus'), 350);
      }

      if (!this.greeted) {
        this.greeted = true;
        this.botSay(
          'Hi! I\'m <strong>Vis</strong>, the Enorvis AI agent. I can explain our agents, pricing and process, or build you a quote in under a minute.',
          this.CHIPS_MAIN,
          400
        );
      }
    },

    close() {
      this.$root.removeClass('is-open');
      $('#visLauncher').attr('aria-expanded', 'false');
      $('#visPanel').attr('aria-hidden', 'true');
      if ($('body').hasClass('vis-locked')) {
        $('body').removeClass('vis-locked');
        Scroll.start();
      }
    },

    scheduleTeaser() {
      if (storage.get('vis-seen')) return;
      setTimeout(() => { if (!this.isOpen()) $('#visBadge').addClass('is-visible'); }, CONFIG.visTeaserDelay / 2);
      setTimeout(() => {
        if (!this.isOpen() && !storage.get('vis-seen')) $('#visTeaser').addClass('is-visible');
      }, CONFIG.visTeaserDelay);
    },

    hideTeaser() {
      $('#visTeaser').removeClass('is-visible');
      storage.set('vis-seen', '1');
    },

    scrollDown() {
      const el = this.$messages.get(0);
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    },

    setChips(chips) {
      this.$chips.empty();
      (chips || []).forEach((label) => {
        $('<button type="button" class="vis__chip">').text(label).appendTo(this.$chips);
      });
    },

    userSay(text) {
      $('<div class="vis-msg vis-msg--user">').text(text).appendTo(this.$messages);
      this.history.push({ role: 'user', text });
      this.scrollDown();
    },

    showTyping() {
      const $typing = $('<div class="vis-msg vis-msg--bot vis-msg--typing typing"><i></i><i></i><i></i></div>')
        .appendTo(this.$messages);
      this.scrollDown();
      return $typing;
    },

    /* Bot replies are written by us (trusted HTML); user text is always escaped */
    botSay(html, chips, delay) {
      this.busy = true;
      this.setChips([]);
      const $typing = this.showTyping();

      const wait = typeof delay === 'number' ? delay : 500 + Math.min(900, html.length * 6);

      return new Promise((resolve) => {
        setTimeout(() => {
          $typing.remove();
          $('<div class="vis-msg vis-msg--bot">').html(html).appendTo(this.$messages);
          this.history.push({ role: 'bot', text: $('<div>').html(html).text() });
          this.setChips(chips);
          this.scrollDown();
          this.busy = false;
          resolve();
        }, wait);
      });
    },

    /* ---------- Brain ---------- */
    handle(text) {
      if (this.busy) return;
      this.userSay(text);

      if (this.flow !== null) {
        this.continueQuote(text);
        return;
      }

      if (/\b(get a quote|quote me|estimate|start a project|hire)\b/i.test(text)) {
        this.startQuote();
        return;
      }

      if (CONFIG.visWebhookUrl) {
        this.askWebhook(text);
        return;
      }

      this.answerLocally(text);
    },

    answerLocally(text) {
      const lower = text.toLowerCase();
      const aliases = {
        'payment terms': 'payment',
        'lead generation': 'leadgen',
        'ai receptionist': 'receptionist',
        'whatsapp assistant': 'whatsapp',
        'how long does it take?': 'timeline',
        'how it works': 'process',
        'pricing': 'pricing',
        'talk to a human': 'human'
      };

      const intent = aliases[lower]
        ? this.intents.find((i) => i.id === aliases[lower])
        : this.intents.find((i) => i.test.test(text));

      if (intent) {
        this.botSay(intent.reply(), intent.chips);
        return;
      }

      this.botSay(
        'Good question. I don\'t have a confident answer to that one, and I\'d rather not guess. The team can answer it directly on WhatsApp, or I can help with something else.' +
        '<br><a class="vis-msg__cta" href="' + waLink('Hi Enorvis, I have a question: ' + text) + '" target="_blank" rel="noopener">Ask the team →</a>',
        this.CHIPS_MAIN
      );
    },

    askWebhook(text) {
      this.busy = true;
      this.setChips([]);
      const $typing = this.showTyping();

      $.ajax({
        url: CONFIG.visWebhookUrl,
        method: 'POST',
        contentType: 'application/json',
        dataType: 'json',
        timeout: 20000,
        data: JSON.stringify({ sessionId: this.sessionId, message: text, history: this.history.slice(-12) })
      })
        .done((res) => {
          $typing.remove();
          this.busy = false;
          const reply = res && (res.reply || res.output || res.text);
          if (reply) {
            this.botSay(String(reply), this.CHIPS_MAIN, 0);
          } else {
            this.answerLocally(text);
          }
        })
        .fail(() => {
          $typing.remove();
          this.busy = false;
          this.answerLocally(text);
        });
    },

    startQuote() {
      this.flow = 0;
      this.lead = {};
      const step = this.quoteFlow[0];
      this.botSay(step.ask, step.chips);
    },

    continueQuote(text) {
      const step = this.quoteFlow[this.flow];
      this.lead[step.key] = text;
      this.flow++;

      if (this.flow < this.quoteFlow.length) {
        const next = this.quoteFlow[this.flow];
        this.botSay(next.ask, next.chips);
        return;
      }

      this.flow = null;
      const { name, business, problem } = this.lead;
      const message =
        `Hi Enorvis, I'm ${name}. I run a ${business} business and our main problem is: ${problem}. ` +
        `I'd like a quote for an AI agent.`;

      // Escape user-provided values before putting them into HTML
      const safe = (v) => $('<div>').text(v).html();

      this.botSay(
        `Thanks, <strong>${safe(name)}</strong>! Here's your summary:` +
        `<ul><li>Business: ${safe(business)}</li><li>Main problem: ${safe(problem)}</li></ul>` +
        'Send it to the team on WhatsApp and they\'ll come back with a recommendation and an estimate.' +
        `<br><a class="vis-msg__cta" href="${waLink(message)}" target="_blank" rel="noopener">Send on WhatsApp →</a>`,
        ['Pricing', 'How it works', 'What do you build?']
      );
    }
  };


  /* 16. Boot
     ======================================================================== */
  $(function () {
    document.documentElement.classList.add('js');
    $('#year').text(new Date().getFullYear());

    if (ENV.hasGsap) gsap.registerPlugin(window.ScrollTrigger);

    Time.init();
    Scroll.init();
    Cursor.init();
    Header.init();
    HeroGL.init();
    Demos.init();
    Pricing.init();
    ContactForm.init();
    FooterClock.init();
    WordSpot.init();
    Vis.init();
  });

  const startIntro = () => Intro.play();
  if (document.readyState === 'complete') {
    $(startIntro);
  } else {
    $(window).on('load', startIntro);
  }

})(jQuery);
