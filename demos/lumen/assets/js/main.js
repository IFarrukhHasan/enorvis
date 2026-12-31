/* ==========================================================================
   Lumen — concept by Enorvis
   Modules: dimmer, hero, pinned day, scroll reveals, sign-up to CRM.
   Depends on: jQuery, GSAP + ScrollTrigger.
   ========================================================================== */
(function ($) {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Dimmer: 06:00 to 24:00 changes the color of the light ---------- */
  function initDimmer() {
    var $input = $('#dimmer');
    var $output = $('.dimmer output');
    var colorAt = gsap.utils.interpolate(['#cfe2ff', '#fff3da', '#ffc97d', '#ff9b52']);

    function update() {
      var part = $input.val() / 100;
      var half = Math.round((6 + part * 18) * 2);   // steps of half an hour
      var hour = Math.floor(half / 2) % 24;
      $output.text(String(hour).padStart(2, '0') + (half % 2 ? ':30' : ':00'));
      document.documentElement.style.setProperty('--light', colorAt(part));
    }
    $input.on('input', update);
    update();
  }

  /* ---------- Hero: flicker, then on ---------- */
  function initHero() {
    gsap.timeline()
      .set('.hero', { '--on': 0 })
      .from('.lamp__head', { rotation: -24, duration: 1, ease: 'back.out(1.8)' }, 0.2)
      .to('.hero', { '--on': 0.6, duration: 0.06 }, 0.9)
      .to('.hero', { '--on': 0.1, duration: 0.08 })
      .to('.hero', { '--on': 1, duration: 0.9, ease: 'power2.out' }, '+=0.1')
      .from('.hero__text > *', { opacity: 0, x: 50, duration: 0.9, stagger: 0.12, ease: 'power3.out', clearProps: 'all' }, 1.15)
      .from('.dimmer', { opacity: 0, duration: 0.8 }, 1.7);
  }

  /* ---------- One day: the sun crosses while the scenes change ---------- */
  function initDay() {
    var section = document.querySelector('.day');
    var sun = section.querySelector('.day__sun');
    var scenes = section.querySelectorAll('.day__scene');
    section.classList.add('is-pinned');

    function sunX(part) { return function () { return (section.offsetWidth - sun.offsetWidth) * part; }; }
    function sunY(part) { return function () { return section.offsetHeight * part; }; }

    gsap.set([scenes[1], scenes[2]], { autoAlpha: 0, y: 60 });
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: section, start: 'top top', end: '+=220%', pin: true, scrub: 0.6, invalidateOnRefresh: true }
    })
      .fromTo(sun, { x: sunX(0.04), y: sunY(0.45) }, { x: sunX(0.5), y: sunY(0.08), backgroundColor: '#ffd563', duration: 1, ease: 'sine.out' }, 0)
      .to(section, { backgroundColor: '#fff0cd', duration: 1 }, 0)
      .to(scenes[0], { autoAlpha: 0, y: -60, duration: 0.3 }, 0.4)
      .to(scenes[1], { autoAlpha: 1, y: 0, duration: 0.3 }, 0.7)
      .to(sun, { x: sunX(0.96), y: sunY(0.55), backgroundColor: '#ff7a3d', duration: 1, ease: 'sine.in' }, 1.2)
      .to(scenes[1], { autoAlpha: 0, y: -60, duration: 0.3 }, 1.5)
      .to(section, { backgroundColor: '#35170f', duration: 0.5 }, 1.6)
      .to(scenes[2], { autoAlpha: 1, y: 0, duration: 0.3 }, 1.9)
      .to({}, { duration: 0.3 });   // a moment to read the last scene

    return function () { section.classList.remove('is-pinned'); };
  }

  /* ---------- Scroll reveals ---------- */
  function initReveals() {
    gsap.utils.toArray('[data-reveal]').forEach(function (element) {
      gsap.from(element, { y: 32, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 90%' } });
    });
  }

  /* ---------- Sign-up: the button becomes a contact in the CRM (sample) ---------- */
  function initJoin() {
    var $column = $('[data-new]');

    $('#joinForm').on('submit', function (e) {
      e.preventDefault();
      var name = String(new FormData(this).get('name')).trim();
      if (!name) return;

      var $card = $('<p class="crm__card crm__card--new">').text(name).append('<small>Signed up just now</small>');
      $column.find('h3').after($card);
      $column.find('.crm__card').slice(3).remove();
      $(this).find('.join__status').text(name + ' is in the CRM. This is a demo, so nothing was saved or sent.');
      this.reset();
      if (reduceMotion) return;

      // Start the card at the button and let it fly to its place
      var from = $(this).find('.button')[0].getBoundingClientRect();
      var to = $card[0].getBoundingClientRect();
      gsap.from($card[0], { x: from.left - to.left, y: from.top - to.top, scale: 0.7, duration: 1.1, ease: 'power3.inOut', clearProps: 'transform' });
    });
  }

  /* ---------- Boot ---------- */
  $(function () {
    gsap.registerPlugin(ScrollTrigger);
    initDimmer();
    initJoin();
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
      initHero();
      var undoDay = initDay();
      initReveals();
      return undoDay;
    });
  });
})(window.jQuery);
