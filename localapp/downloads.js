import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { FILE_TYPES, validateDownload } from '../extension/src/communicationUtil.js';

const execFileAsync = promisify(execFile);
const YTDLP = [
  '--ignore-config', '--no-plugin-dirs', '--no-js-runtimes',
  '--js-runtimes', 'node:' + process.execPath,
];
const MISSING = 'Install yt-dlp, FFmpeg and ffprobe on PATH, then restart Chrome.';
const MAX_HISTORY = 20;
const MAX_ACTIVE = 8;
const AUDIO_ENCODERS = {
  mp3: 'libmp3lame',
  m4a: 'aac',
  opus: 'libopus',
};

export function buildDownloadArgs(options, jobId = randomUUID()) {
  const download = validateDownload(options);
  const args = [
    ...YTDLP, '--no-simulate', '--newline', '--progress', '--no-colors',
    '--progress-template', 'download:progress:%(progress._percent_str)s',
    '--progress-template', 'postprocess:postprocess:%(progress.status)s',
    '--print', 'after_move:output:%(filepath)j', '--windows-filenames',
    '-P', download.folder || join(homedir(), 'Downloads'),
    '-o', '%(title).160B [%(id)s] %(epoch)s-' + jobId.replaceAll('-', '').slice(0, 12) + '.%(ext)s',
  ];

  if (download.type === 'playlist') {
    args.push('--yes-playlist');
    if (download.playlistItems) args.push('--playlist-items', download.playlistItems);
  } else {
    args.push('--no-playlist');
    if (download.range) {
      const { start, end } = download.range;
      args.push('--download-sections', '*' + start + '-' + (end ?? 'inf'), '--force-keyframes-at-cuts');
    }
  }

  const { fileType, bitrate } = download;
  if (download.format === 'audio') {
    if (bitrate && bitrate !== 'auto') {
      // Extract lossless audio first so yt-dlp cannot copy an already-matching codec.
      const encoderArgs = '-c:a ' + AUDIO_ENCODERS[fileType] + ' -b:a ' + bitrate + 'k';
      const rateMode = fileType === 'opus' ? ' -vbr off' : '';
      args.push('-f', 'ba/b', '-x', '--audio-format', 'wav', '--recode-video', fileType,
        '--postprocessor-args', 'VideoConvertor+ffmpeg_o:' + encoderArgs + rateMode);
    } else {
      args.push('-f', 'ba/b', '-x', '--audio-format', fileType);
    }
  } else {
    const resolution = download.resolution === 'BEST' ? [] : ['res:' + download.resolution.slice(0, -1)];
    if (fileType === 'mp4') resolution.push('vcodec:h264', 'acodec:aac');
    if (fileType === 'webm') resolution.push('vext:webm', 'aext:webm');
    args.push('-f', 'bv*+ba/b');
    if (resolution.length) args.push('-S', resolution.join(','));
    if (fileType === 'webm') {
      args.push('--merge-output-format', 'webm/mkv', '--recode-video', 'webm',
        '--postprocessor-args', 'VideoConvertor+ffmpeg_o:-c:v libvpx-vp9 -c:a libopus');
    } else {
      args.push('--merge-output-format', fileType, '--remux-video', fileType);
    }
  }
  return [...args, '--', download.url];
}

async function checkDependencies() {
  const tools = [
    ['yt-dlp', [...YTDLP, '--version']],
    ['ffmpeg', ['-version']],
    ['ffprobe', ['-version']],
  ];
  const checks = await Promise.allSettled(tools.map(([command, args]) =>
    execFileAsync(command, args, { timeout: 8000, windowsHide: true })));
  return tools.filter((_, index) => checks[index].status === 'rejected').map(([command]) => command);
}

async function terminateProcess(child) {
  if (process.platform === 'win32') {
    await execFileAsync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
      timeout: 10000, windowsHide: true,
    });
  } else if (!child.kill()) {
    throw new Error('The download process could not be stopped.');
  }
}

export function createDownloadManager(send, {
  launch = spawn, terminate = terminateProcess, check = checkDependencies,
} = {}) {
  const jobs = new Map();
  const active = new Map();
  let missing = null;
  let checking;

  function snapshot() {
    send({ type: 'snapshot', jobs: [...jobs.values()].reverse(), missing });
  }

  function refreshDependencies() {
    if (!checking) {
      checking = check().then(result => {
        missing = result;
        snapshot();
      }).catch(() => {
        missing = ['yt-dlp', 'ffmpeg', 'ffprobe'];
        snapshot();
      }).finally(() => { checking = undefined; });
    }
  }

  function update(job, changes) {
    Object.assign(job, changes);
    send({ type: 'job', job: { ...job } });
  }

  function finish(job, changes) {
    active.delete(job.id);
    update(job, changes);
    const history = [...jobs.keys()].filter(id => !active.has(id));
    for (const id of history.slice(0, -MAX_HISTORY)) jobs.delete(id);
  }

  function start(options) {
    const id = randomUUID();
    const args = buildDownloadArgs(options, id);
    if (missing === null) throw new Error('Wait for the Windows helper to check its dependencies.');
    if (missing.length) throw new Error(MISSING);
    if (active.size >= MAX_ACTIVE) throw new Error('Wait for a download to finish before starting another.');
    const job = {
      id, url: args.at(-1), format: options.format, fileType: options.fileType ?? FILE_TYPES[options.format][0],
      status: 'starting', files: 0,
    };
    const child = launch('yt-dlp', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const entry = { child, job, cancellation: 'none', closed: false, lastError: '' };
    jobs.set(job.id, job);
    active.set(job.id, entry);
    update(job, {});

    function handleLine(line) {
      if (line.startsWith('progress:') && entry.cancellation === 'none') {
        const percentage = Number.parseFloat(line.slice('progress:'.length));
        if (Number.isFinite(percentage) && (job.status !== 'running' || percentage !== job.progress)) {
          update(job, { status: 'running', progress: Math.min(100, Math.max(0, percentage)) });
        }
      } else if (line === 'postprocess:started' && entry.cancellation === 'none' && job.status !== 'processing') {
        update(job, { status: 'processing', progress: undefined });
      } else if (line.startsWith('output:')) {
        let output;
        try {
          output = JSON.parse(line.slice('output:'.length));
        } catch {
          return;
        }
        if (typeof output === 'string') update(job, { output: output.slice(0, 4096), files: job.files + 1 });
      } else if (line.startsWith('ERROR:')) {
        entry.lastError = line.slice(0, 600);
      }
    }

    for (const stream of [child.stdout, child.stderr]) {
      createInterface({ input: stream, crlfDelay: Infinity }).on('line', handleLine);
    }
    child.once('spawn', () => {
      if (job.status === 'starting') update(job, { status: 'running' });
    });
    child.once('error', error => {
      finish(job, { status: 'failed', error: error.code === 'ENOENT' ? MISSING : 'Could not start yt-dlp: ' + error.message });
    });
    child.once('close', code => {
      if (!active.has(job.id)) return;
      entry.closed = true;
      entry.code = code;
      settle(entry);
    });
  }

  function settle(entry) {
    const { job, cancellation, code, closed, lastError } = entry;
    if (!closed || cancellation === 'pending') return;
    if (cancellation === 'confirmed' && code !== 0) {
      finish(job, { status: 'cancelled' });
    } else if (code === 0 && job.files) {
      finish(job, { status: 'completed', progress: 100 });
    } else {
      finish(job, {
        status: 'failed',
        error: lastError || (code === 0 ? 'yt-dlp produced no files. Check the URL or playlist selection.'
          : 'yt-dlp ended unexpectedly' + (code === null ? '.' : ' (exit code ' + code + ').')),
      });
    }
  }

  async function cancel(id) {
    const entry = active.get(id);
    if (!entry || entry.cancellation !== 'none' || !entry.child.pid || entry.closed ||
        entry.child.exitCode !== null || entry.child.signalCode !== null) return;
    const previousStatus = entry.job.status;
    entry.cancellation = 'pending';
    update(entry.job, { status: 'cancelling', error: undefined });
    try {
      await terminate(entry.child);
      entry.cancellation = 'confirmed';
    } catch {
      entry.cancellation = 'none';
      if (!entry.closed && active.has(id)) {
        update(entry.job, { status: previousStatus, error: 'Could not stop the download. Try again.' });
      }
    }
    if (active.has(id)) settle(entry);
  }

  function handle(message) {
    try {
      switch (message?.type) {
        case 'status':
          snapshot();
          if (missing === null) refreshDependencies();
          break;
        case 'refresh':
          refreshDependencies();
          break;
        case 'download':
          start(message.options);
          break;
        case 'cancel':
          cancel(message.id);
          break;
        case 'cancel-all':
          for (const id of active.keys()) cancel(id);
          break;
        default:
          throw new Error('Unknown request.');
      }
    } catch (error) {
      send({ type: 'error', error: error.message });
    }
  }

  return { handle, close: () => { for (const id of active.keys()) cancel(id); } };
}
