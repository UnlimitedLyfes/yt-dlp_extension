import assert from 'node:assert/strict';
import test from 'node:test';
import { parseYouTubeUrl, validateDownload, validateFolder } from '../../extension/src/communicationUtil.js';
import { buildDownloadArgs } from '../downloads.js';

const video = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const options = { url: video, format: 'video', resolution: 'BEST', start: '', end: '' };

test('normalizes watch, short, live and playlist links without relying on the player', () => {
  for (const input of [
    video + '&list=PL123&t=15',
    'https://youtu.be/dQw4w9WgXcQ?t=15',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ',
  ]) {
    assert.deepEqual(parseYouTubeUrl(input), { type: 'video', url: video });
  }
  const playlist = 'https://www.youtube.com/playlist?list=PL123';
  assert.deepEqual(parseYouTubeUrl(playlist + '&si=abc'), { type: 'playlist', url: playlist });
  assert.equal(parseYouTubeUrl('https://youtube.com.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(parseYouTubeUrl('https://youtube.com@localhost/watch?v=dQw4w9WgXcQ'), null);
});

test('defaults to full MP4 with audio and honors resolution and download-folder choices', () => {
  const args = buildDownloadArgs(options);
  assert.equal(args[args.indexOf('-f') + 1], 'bv*+ba/b');
  assert.equal(args[args.indexOf('--remux-video') + 1], 'mp4');
  assert.equal(args.includes('--download-sections'), false);
  assert.equal(args.includes('--force-keyframes-at-cuts'), false);
  assert.deepEqual(args.slice(-2), ['--', video]);
  const otherJob = buildDownloadArgs(options);
  assert.notEqual(args[args.indexOf('-o') + 1], otherJob[otherJob.indexOf('-o') + 1]);

  const folder = 'C:/Media Folder';
  const selected = buildDownloadArgs({ ...options, resolution: '1080p', folder, args: ['--ignored'] });
  assert.equal(selected[selected.indexOf('-S') + 1], 'res:1080,vcodec:h264,acodec:aac');
  assert.equal(selected[selected.indexOf('-P') + 1], folder);
  assert.equal(selected.includes('--ignored'), false);
  assert.throws(() => validateFolder('..'), /full Windows folder/);
});

test('supports MP3, finite clips and open-ended clips', () => {
  const args = buildDownloadArgs({ ...options, format: 'audio', start: '00:04', end: '1:03:05' });
  assert.equal(args[args.indexOf('--audio-format') + 1], 'mp3');
  assert.equal(args[args.indexOf('--download-sections') + 1], '*4-3785');
  assert.equal(args.includes('--force-keyframes-at-cuts'), true);
  assert.deepEqual(validateDownload({ ...options, start: '15' }).range, { start: 15, end: null });
  assert.deepEqual(validateDownload({ ...options, end: '00:15' }).range, { start: 0, end: 15 });
  assert.throws(() => validateDownload({ ...options, end: '00:00' }), /after start/);
  assert.throws(() => validateDownload({ ...options, start: '1:99' }), /timestamps/);
  assert.throws(() => validateDownload({ ...options, start: '20', end: '10' }), /after start/);
});

test('downloads all playlist entries by default and validates selected ranges', () => {
  const playlist = { ...options, url: 'https://www.youtube.com/playlist?list=PL123' };
  assert.equal(buildDownloadArgs(playlist).includes('--playlist-items'), false);
  const selected = buildDownloadArgs({ ...playlist, playlistItems: '1, 3 - 8, 19' });
  assert.equal(selected[selected.indexOf('--playlist-items') + 1], '1,3-8,19');
  assert.equal(selected.includes('--download-sections'), false);
  assert.throws(() => buildDownloadArgs({ ...playlist, playlistItems: '1 2' }), /numbers or ranges/);
  assert.throws(() => buildDownloadArgs({ ...playlist, playlistItems: '8-3' }), /smaller/);
});

test('accepts additional video resolutions and configures each video container', () => {
  for (const resolution of ['240p', '480p', '720p', '1440p', '2160p', '4320p']) {
    const args = buildDownloadArgs({ ...options, fileType: 'mkv', resolution });
    assert.equal(args[args.indexOf('-S') + 1], 'res:' + resolution.slice(0, -1));
    assert.equal(args[args.indexOf('--remux-video') + 1], 'mkv');
  }
  const webm = buildDownloadArgs({ ...options, fileType: 'webm' });
  assert.equal(webm[webm.indexOf('--merge-output-format') + 1], 'webm/mkv');
  assert.equal(webm[webm.indexOf('--recode-video') + 1], 'webm');
  assert.throws(() => buildDownloadArgs({ ...options, fileType: 'mp3' }), /file type/);
});

test('configures bitrates for lossy audio and retains automatic extraction for lossless audio', () => {
  const audio = { ...options, format: 'audio' };
  for (const [fileType, encoder] of [['mp3', 'libmp3lame'], ['m4a', 'aac'], ['opus', 'libopus']]) {
    const args = buildDownloadArgs({ ...audio, fileType, bitrate: '192' });
    assert.equal(args[args.indexOf('--audio-format') + 1], 'wav');
    assert.equal(args[args.indexOf('--recode-video') + 1], fileType);
    assert.match(args[args.indexOf('--postprocessor-args') + 1], new RegExp(encoder + ' -b:a 192k'));
  }
  assert.equal(buildDownloadArgs({ ...audio, fileType: 'm4a', bitrate: 'auto' }).includes('--recode-video'), false);
  for (const fileType of ['flac', 'wav']) {
    const args = buildDownloadArgs({ ...audio, fileType, bitrate: '192' });
    assert.equal(args[args.indexOf('--audio-format') + 1], fileType);
    assert.equal(args.includes('--recode-video'), false);
  }
  assert.throws(() => buildDownloadArgs({ ...audio, bitrate: '999' }), /bitrate/);
  assert.throws(() => buildDownloadArgs({ ...audio, fileType: 'webm' }), /file type/);
});
