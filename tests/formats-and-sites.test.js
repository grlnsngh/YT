const test = require('node:test');
const assert = require('node:assert/strict');
const { drmSiteName, unsupportedSiteMessage, isSafeFormat } = require('../src/services/url');
const { friendlyError } = require('../src/services/errors');
const { qualityToFormat } = require('../src/services/playlistService');

test('DRM streaming services are recognised, ordinary sites are not', () => {
  for (const [url, name] of [
    ['https://www.netflix.com/watch/80100172', 'Netflix'],
    ['https://www.primevideo.com/detail/0ABC', 'Prime Video'],
    ['https://www.amazon.com/gp/video/detail/B0XYZ', 'Prime Video'],
    ['https://www.amazon.in/video/detail/B0XYZ', 'Prime Video'],
    ['https://www.disneyplus.com/video/abc', 'Disney+'],
    ['https://www.chaupal.com/movies/x', 'Chaupal'],
  ]) assert.equal(drmSiteName(url), name, url);
  for (const url of [
    'https://www.youtube.com/watch?v=abc',
    'https://vimeo.com/123',
    'https://www.amazon.com/dp/B0XYZ', // a product page, not the video store
    'https://notnetflix.com/x',
    'https://netflix.com.evil.example/x',
  ]) assert.equal(drmSiteName(url), null, url);
  assert.match(unsupportedSiteMessage('https://netflix.com/watch/1'), /Netflix.*DRM/);
  assert.equal(unsupportedSiteMessage('https://vimeo.com/1'), null);
});

test('unsupported websites get a plain explanation', () => {
  assert.match(friendlyError('ERROR: Unsupported URL: https://example.com/x'), /isn't supported/);
});

test('mp3 is a valid format word and an MP3 playlist preset exists', () => {
  assert.equal(isSafeFormat('mp3'), true);
  assert.equal(qualityToFormat('mp3'), 'mp3');
  assert.equal(qualityToFormat('audio'), 'bestaudio');
});

test('a missing page is reported as such, not as a network problem', () => {
  assert.match(friendlyError('ERROR: [generic] x: Unable to download webpage: HTTP Error 404: Not Found'), /wasn't found/);
  assert.match(friendlyError('ERROR: Unable to download webpage: getaddrinfo failed'), /internet connection/);
});
