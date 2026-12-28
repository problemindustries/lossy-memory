'use strict';

// One pageview per public document load. Keep the payload independent of the editor.
(() => {
  if (location.origin !== 'https://lossy.problem-industries.com' ||
      !['/', '/index.html'].includes(location.pathname) ||
      new URLSearchParams(location.search).has('preview') ||
      navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  fetch('https://wa.pi-web-system.online/api/send', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    keepalive: true,
    body: JSON.stringify({
      type: 'event',
      payload: {
        website: '70448ccf-c077-416f-a161-d89bd11c626b',
        hostname: 'lossy.problem-industries.com',
        // The shared Umami activity feed shows only the path, even across hosts.
        url: '/lossy-memory/',
        title: 'Lossy Memory | Problem Industries'
      }
    })
  }).catch(() => {}); // A blocked or unavailable collector must not affect the studio.
})();
