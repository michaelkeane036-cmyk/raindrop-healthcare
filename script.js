const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.querySelector('.mobile-nav');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

menuButton.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Open menu' : 'Close menu');
  mobileNav.hidden = isOpen;
});

mobileNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) {
    mobileNav.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open menu');
  }
});

document.querySelector('#year').textContent = new Date().getFullYear();

// Stills remain underneath the videos if playback fails or motion is reduced.
document.querySelectorAll('[data-video-container]').forEach((container) => {
  const video = container.querySelector('video');
  const toggle = container.querySelector('.video-toggle');
  const label = container.dataset.videoLabel || (container.classList.contains('hero-media') ? 'background video' : 'healthcare team video');
  let userPaused = false;
  let isVisible = !('IntersectionObserver' in window);

  function play() {
    if (!isVisible || reducedMotion.matches || userPaused) return;
    video.play().catch(() => {
      container.classList.remove('video-playing');
      toggle.hidden = true;
    });
  }

  video.addEventListener('playing', () => {
    container.classList.add('video-playing');
    toggle.hidden = false;
    toggle.setAttribute('aria-label', `Pause ${label}`);
    toggle.querySelector('use').setAttribute('href', '#icon-pause');
  });
  video.addEventListener('error', () => {
    container.classList.remove('video-playing');
    toggle.hidden = true;
  });
  toggle.addEventListener('click', () => {
    if (video.paused) {
      userPaused = false;
      play();
    } else {
      userPaused = true;
      video.pause();
      toggle.setAttribute('aria-label', `Play ${label}`);
      toggle.querySelector('use').setAttribute('href', '#icon-play');
    }
  });
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) play();
      else video.pause();
    }, { threshold: 0.1 });
    visibility.observe(container);
  } else {
    play();
  }
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      video.pause();
      container.classList.remove('video-playing');
      toggle.hidden = true;
    } else {
      play();
    }
  });
});

// Content is visible by default. Only prepare entrance states when motion is available.
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const headings = document.querySelectorAll('.hero h1, .intro-title, .care-heading h2, .section-center h2, .contact-inner h2');
  headings.forEach((heading) => {
    heading.setAttribute('aria-label', heading.innerText.replace(/\s+/g, ' ').trim());
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let characterIndex = 0;
    nodes.forEach((node) => {
      const fragment = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          fragment.append(document.createTextNode(part));
          return;
        }
        const word = document.createElement('span');
        word.className = 'motion-word';
        word.setAttribute('aria-hidden', 'true');
        Array.from(part).forEach((character) => {
          const letter = document.createElement('span');
          letter.className = 'motion-char';
          letter.style.setProperty('--char-index', characterIndex++);
          letter.textContent = character;
          word.append(letter);
        });
        fragment.append(word);
      });
      node.replaceWith(fragment);
    });
    heading.classList.add('motion-heading');
  });

  const groups = [
    ['.hero-copy .eyebrow, .hero-description, .button-row', 'motion-rise'],
    ['.hero-media', 'motion-media'],
    ['.intro .section-kicker, .intro-copy', 'motion-rise'],
    ['.principles > *', 'motion-card'],
    ['.care-heading > p, .care-heading .label', 'motion-rise'],
    ['.care-feature', 'motion-feature'],
    ['.care-side > *', 'motion-from-right'],
    ['.section-center > :not(h2)', 'motion-rise'],
    ['.steps', 'motion-steps'],
    ['.contact-copy', 'motion-contact'],
    ['.footer-title, .footer-content > *, .footer-bottom', 'motion-rise'],
  ];
  const elements = new Set(headings);
  groups.forEach(([selector, animation]) => {
    document.querySelectorAll(selector).forEach((element, index) => {
      element.classList.add('motion-item', animation);
      element.style.setProperty('--motion-delay', `${Math.min(index % 4, 3) * 130}ms`);
      elements.add(element);
    });
  });
  document.body.classList.add('motion-ready');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.classList.toggle('in-view', entry.isIntersecting));
  }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
  elements.forEach((element) => observer.observe(element));
}

// Native scrolling leaves the steps usable without JavaScript or animation.
const carousel = document.querySelector('.steps-carousel');
const track = document.querySelector('#steps-track');
const controls = carousel.querySelector('.carousel-controls');
const pauseButton = carousel.querySelector('[data-carousel="pause"]');
const status = carousel.querySelector('.carousel-status');
const originalSteps = Array.from(track.querySelectorAll('.step'));
originalSteps.forEach((step) => {
  const copy = step.cloneNode(true);
  copy.classList.remove('motion-item', 'motion-step', 'in-view');
  copy.classList.add('step-copy');
  copy.setAttribute('aria-hidden', 'true');
  track.append(copy);
});
let userPaused = reducedMotion.matches;
let carouselVisible = false;
let carouselHovered = false;
let visibleSince = 0;
let lastTick = performance.now();
controls.hidden = false;

function setPaused(paused) {
  userPaused = paused || reducedMotion.matches;
  document.body.classList.toggle('motion-paused', userPaused);
  pauseButton.disabled = reducedMotion.matches;
  pauseButton.textContent = reducedMotion.matches ? 'Movement off' : userPaused ? 'Resume movement' : 'Pause movement';
  pauseButton.setAttribute('aria-pressed', String(userPaused));
}

function changeSlide(direction) {
  const card = track.querySelector('.step');
  const distance = card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).gap || 0);
  const max = track.scrollWidth - track.clientWidth;
  const next = direction > 0 && track.scrollLeft >= max - 5 ? 0 : Math.max(0, Math.min(max, track.scrollLeft + direction * distance));
  track.scrollTo({ left: next, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  status.textContent = `Showing step ${(Math.round(next / distance) % originalSteps.length) + 1} of ${originalSteps.length}`;
}

setPaused(userPaused);
carousel.querySelector('[data-carousel="previous"]').addEventListener('click', () => { setPaused(true); changeSlide(-1); });
carousel.querySelector('[data-carousel="next"]').addEventListener('click', () => { setPaused(true); changeSlide(1); });
pauseButton.addEventListener('click', () => setPaused(!userPaused));
track.addEventListener('pointerdown', () => setPaused(true));
track.addEventListener('keydown', () => setPaused(true));
carousel.addEventListener('mouseenter', () => { carouselHovered = true; });
carousel.addEventListener('mouseleave', () => { carouselHovered = false; });
carousel.addEventListener('focusin', (event) => { if (event.target !== pauseButton) setPaused(true); });
if ('IntersectionObserver' in window) {
  const visibility = new IntersectionObserver(([entry]) => {
    carouselVisible = entry.isIntersecting;
    if (entry.isIntersecting) visibleSince = performance.now();
  }, { threshold: 0.15 });
  visibility.observe(carousel);
} else {
  carouselVisible = true;
  visibleSince = performance.now();
}
setInterval(() => {
  const now = performance.now();
  const elapsed = Math.min(now - lastTick, 80);
  lastTick = now;
  if (!carouselVisible || carouselHovered || userPaused || reducedMotion.matches || document.hidden || now - visibleSince < 1200) return;
  const copy = track.querySelector('.step-copy');
  const loopLength = copy.offsetLeft - originalSteps[0].offsetLeft;
  const distance = originalSteps[0].getBoundingClientRect().width + parseFloat(getComputedStyle(track).gap || 0);
  if (loopLength <= 0) return;
  track.scrollLeft += distance * elapsed / 3600;
  if (track.scrollLeft >= loopLength) track.scrollLeft -= loopLength;
}, 32);

reducedMotion.addEventListener('change', () => setPaused(true));
