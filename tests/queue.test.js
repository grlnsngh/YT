'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { extractLinks, isOnlyLinks, shortLink, MAX_LINKS } = require('../src/utils/links');
const { qualityToFormat } = require('../src/services/playlistService');
const queueService = require('../src/services/queueService');

test('extractLinks finds every distinct link, in order, however they are separated', () => {
  const text = 'https://youtu.be/aaa\r\nhttps://example.com/v?id=2 \n\n  https://youtu.be/aaa\t(https://x.org/p),';
  assert.deepEqual(extractLinks(text), ['https://youtu.be/aaa', 'https://example.com/v?id=2', 'https://x.org/p']);
});

test('extractLinks ignores anything that is not an http(s) link and caps the list', () => {
  assert.deepEqual(extractLinks('hello world ftp://x.org javascript:alert(1) file:///c:/a'), []);
  assert.deepEqual(extractLinks(''), []);
  assert.deepEqual(extractLinks(null), []);
  const many = Array.from({ length: MAX_LINKS + 20 }, (_, i) => `https://example.com/${i}`).join(' ');
  assert.equal(extractLinks(many).length, MAX_LINKS);
});

test('isOnlyLinks tells a list of links from a sentence that mentions one', () => {
  assert.equal(isOnlyLinks('https://a.com/1\nhttps://b.com/2'), true);
  assert.equal(isOnlyLinks('  https://a.com/1  '), true);
  assert.equal(isOnlyLinks('watch this https://a.com/1 please'), false);
  assert.equal(isOnlyLinks(''), false);
});

test('shortLink gives a readable one-line name', () => {
  assert.equal(shortLink('https://www.youtube.com/watch?v=abc123'), 'youtube.com/watch?v=abc123');
  assert.equal(shortLink('https://example.com/'), 'example.com');
  assert.ok(shortLink('https://example.com/' + 'a'.repeat(200)).length <= 60);
});

test('a queue uses the same quality choices as playlists, MP3 included', () => {
  assert.equal(qualityToFormat('mp3'), 'mp3');
  assert.equal(qualityToFormat('720'), 'bestvideo[height<=720]+bestaudio/best[height<=720]');
});

test('the queue refuses to start without a command or without links', async () => {
  assert.equal((await queueService.downloadQueue(null, { links: ['https://a.com/1'] }, null)).success, false);
  const empty = await queueService.downloadQueue('yt-dlp', { links: [] }, null);
  assert.equal(empty.success, false);
  assert.match(empty.error, /No links/);
  const junk = await queueService.downloadQueue('yt-dlp', { links: [42, null, {}] }, null);
  assert.equal(junk.success, false);
});

test('cancelling when nothing is running does nothing', () => {
  assert.equal(queueService.cancelQueue(), false);
});
