/* ==========================================================================
   Northline Dental — concept by Enorvis
   Modules: appointment form with live reminder, hero, scroll motion.
   Depends on: jQuery, GSAP + ScrollTrigger, Bootstrap (menu, accordion).
   ========================================================================== */
(function ($) {
  'use strict';

  /* ---------- Appointment form (sample: nothing is sent) ---------- */
  function initAppointment() {
    var $form = $('#appointmentForm');

    // The sample reminder on the phone follows whatever is chosen
    $form.on('input change', function () {
      var data = new FormData(this);
      fill('name', String(data.get('name')).trim() || 'Sam');
      fill('reason', data.get('reason').toLowerCase());
      fill('day', data.get('day'));
      fill('time', data.get('time'));
    });

    $form.on('submit', function (e) {
      e.preventDefault();
      var data = new FormData(this);
      $form.find('.appointment__status').text(
        'Thanks, ' + data.get('name') + '. We noted ' + data.get('day') + ' at ' + data.get('time') + '. This is a demo, so nothing was sent.'
      );
    });
  }

  function fill(name, value) {
    $('[data-fill="' + name + '"]').text(value);
  }

  /* ---------- Hero: the line draws itself into a smile ---------- */
  function initHero() {
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.hero h1 span', { x: -60, opacity: 0, duration: 0.9, stagger: 0.12 })
      .from('.hero__text p, .hero__actions', { y: 24, opacity: 0, duration: 0.7, stagger: 0.1 }, 0.45)
      .from('.hero__photo', { clipPath: 'inset(0% 0% 100% 0% round 28px)', duration: 1.1, ease: 'power3.inOut' }, 0.2)
      .fromTo('.hero__line path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut' }, 0.5);
  }

  /* ---------- Scroll motion ---------- */
  function initScrollMotion() {
    gsap.utils.toArray('[data-reveal]').forEach(function (element) {
      gsap.from(element, { y: 32, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 90%' } });
    });

    // The line grows from step to step
    gsap.fromTo('.visit__steps', { '--fill': 0 }, {
      '--fill': 1, ease: 'none',
      scrollTrigger: { trigger: '.visit__steps', start: 'top 70%', end: 'bottom 60%', scrub: 0.5 }
    });
    gsap.utils.toArray('.visit__steps li').forEach(function (step) {
      gsap.from(step, { x: 30, opacity: 0.2, duration: 0.6, ease: 'power2.out', scrollTrigger: { trigger: step, start: 'top 72%' } });
    });

    gsap.fromTo('.team__photo img', { yPercent: -16 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: '.team__photo', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    gsap.from('.phone__message', {
      y: 24, opacity: 0, scale: 0.95, duration: 0.5, stagger: 0.8, ease: 'back.out(1.5)',
      scrollTrigger: { trigger: '.phone', start: 'top 70%' }
    });
  }

  /* ---------- Boot ---------- */
  $(function () {
    initAppointment();

    gsap.registerPlugin(ScrollTrigger);
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
      initHero();
      initScrollMotion();
    });

    // Opening a treatment changes the page height
    $('#treatmentList').on('shown.bs.collapse hidden.bs.collapse', function () { ScrollTrigger.refresh(); });
  });
})(window.jQuery);
