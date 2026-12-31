/* ==========================================================================
   Olive & Oak — concept by Enorvis
   Modules: menu photos, booking form, hero, scroll motion, sideways plates.
   Depends on: jQuery, GSAP + ScrollTrigger, Bootstrap (mobile menu).
   ========================================================================== */
(function ($) {
  'use strict';

  /* ---------- Menu: show the dish being pointed at ---------- */
  function initMenuPhotos() {
    var $photo = $('[data-menu-photo]');
    var $dishes = $('[data-photo]');

    // Load the photos early, so changing dish feels instant
    $(window).on('load', function () {
      $dishes.each(function () { new Image().src = photoPath(this); });
    });

    $dishes.on('mouseenter focus', function () {
      var src = photoPath(this);
      if ($photo.attr('src') === src) return;
      $dishes.removeClass('is-active');
      $(this).addClass('is-active');
      $photo.attr('src', src);
      gsap.fromTo($photo[0], { scale: 1.12, opacity: 0.4 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'power2.out', overwrite: true });
    });
  }

  function photoPath(link) {
    return 'assets/images/' + link.getAttribute('data-photo') + '.jpg';
  }

  /* ---------- Booking form (sample: nothing is sent) ---------- */
  function initBooking() {
    $('[data-chips]').each(function () {
      var name = this.getAttribute('data-chips');
      var selected = this.getAttribute('data-selected');
      var html = this.getAttribute('data-options').split(',').map(function (value, i) {
        var id = name + i;
        return '<input class="btn-check" type="radio" name="' + name + '" id="' + id + '" value="' + value + '"' + (value === selected ? ' checked' : '') + '>' +
               '<label for="' + id + '">' + value + '</label>';
      });
      this.innerHTML = html.join('');
    });

    var today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    $('#bookDate').attr('min', today.toISOString().slice(0, 10));

    $('#bookingForm').on('submit', function (e) {
      e.preventDefault();
      var data = new FormData(this);
      var day = new Date(data.get('date') + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      var guests = data.get('guests') === '1' ? '1 guest' : data.get('guests') + ' guests';
      $(this).find('.book__status').text(
        'Thanks, ' + data.get('name') + '. A table for ' + guests + ' on ' + day + ' at ' + data.get('time') + '. This is a demo, so nothing was sent.'
      );
    });
  }

  /* ---------- Hero: the plate lands, the name rises around it ---------- */
  function initHero() {
    gsap.timeline({ defaults: { ease: 'power4.out' } })
      .from('.hero__plate', { scale: 0.2, rotation: -160, opacity: 0, duration: 1.6 })
      .from('.hero__line > span', { yPercent: 110, duration: 1.2, stagger: 0.14 }, 0.35)
      .from('.hero__foot > *', { y: 30, opacity: 0, duration: 0.9, stagger: 0.12, clearProps: 'all' }, 0.9)
      // The wheel starts turning only after the entrance, so the two never fight
      .add(function () {
        gsap.to('.hero__plate', { rotation: 120, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 } });
      });
  }

  /* ---------- Scroll motion ---------- */
  function initScrollMotion() {
    gsap.fromTo('.story__photo img', { yPercent: -13 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: '.story__photo', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    gsap.utils.toArray('[data-reveal]').forEach(function (element) {
      gsap.from(element, { y: 36, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 88%' } });
    });

    gsap.from('[data-chat] .bubble', {
      y: 20, opacity: 0, scale: 0.96, duration: 0.5, stagger: 0.7, ease: 'back.out(1.6)',
      scrollTrigger: { trigger: '[data-chat]', start: 'top 70%' }
    });
  }

  /* ---------- Plates: pinned, moving sideways. Small screens swipe instead ---------- */
  function initPlates() {
    var section = document.querySelector('.plates');
    var track = section.querySelector('.plates__track');
    function distance() { return track.scrollWidth - window.innerWidth; }

    section.classList.add('is-pinned');
    gsap.to(track, {
      x: function () { return -distance(); }, ease: 'none',
      scrollTrigger: { trigger: section, start: 'center center', end: function () { return '+=' + distance(); }, pin: true, scrub: 0.6, invalidateOnRefresh: true }
    });
    return function () { section.classList.remove('is-pinned'); };
  }

  /* ---------- Boot ---------- */
  $(function () {
    initMenuPhotos();
    initBooking();

    gsap.registerPlugin(ScrollTrigger);
    var media = gsap.matchMedia();
    // Created in page order, so the pinned section pushes everything after it correctly
    media.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', initPlates);
    media.add('(prefers-reduced-motion: no-preference)', function () {
      initHero();
      initScrollMotion();
    });
    $(window).on('load', function () { ScrollTrigger.sort(); ScrollTrigger.refresh(); });
  });
})(window.jQuery);
