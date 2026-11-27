export const RESOLUTIONS = ['BEST', '144p', '240p', '360p', '480p', '720p', '1080p', '1440p', '2160p', '4320p'];
export const FILE_TYPES = {
  video: ['mp4', 'mkv', 'webm'],
  audio: ['mp3', 'm4a', 'opus', 'flac', 'wav'],
};
export const BITRATE_FILE_TYPES = ['mp3', 'm4a', 'opus'];
export const AUDIO_BITRATES = ['auto', '64', '96', '128', '160', '192', '256', '320'];

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID = /^[A-Za-z0-9_-]{1,128}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);

export function parseYouTubeUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) {
    return null;
  }

  const [, route, id, extra] = url.pathname.split('/');
  let videoId;
  if (url.hostname === 'youtu.be' && !id) {
    videoId = route;
  } else if (YOUTUBE_HOSTS.has(url.hostname)) {
    if (url.pathname === '/playlist') {
      const playlistId = url.searchParams.get('list') ?? '';
      return PLAYLIST_ID.test(playlistId)
        ? { type: 'playlist', url: 'https://www.youtube.com/playlist?list=' + playlistId }
        : null;
    }
    if (url.pathname === '/watch') videoId = url.searchParams.get('v');
    if (['shorts', 'live', 'embed'].includes(route) && !extra) videoId = id;
  }
  return videoId && VIDEO_ID.test(videoId)
    ? { type: 'video', url: 'https://www.youtube.com/watch?v=' + videoId }
    : null;
}

function parseTimestamp(value) {
  const parts = value.split(':');
  if (!/^\d{1,6}(?::[0-5]\d){0,2}$/.test(value)) {
    throw new Error('Enter timestamps as seconds, mm:ss, or hh:mm:ss.');
  }
  return parts.reduce((seconds, part) => (seconds * 60) + Number(part), 0);
}

function validatePlaylistSelection(value) {
  if (typeof value !== 'string' || value.length > 256) {
    throw new Error('Enter playlist items as numbers or ranges, such as 1,3-8.');
  }
  const selection = value.trim().replace(/\s*,\s*/g, ',').replace(/\s*-\s*/g, '-');
  if (selection && !/^[1-9]\d{0,5}(?:-[1-9]\d{0,5})?(?:,[1-9]\d{0,5}(?:-[1-9]\d{0,5})?)*$/.test(selection)) {
    throw new Error('Enter playlist items as numbers or ranges, such as 1,3-8.');
  }
  if (selection.split(',').some(item => {
    const [first, last] = item.split('-').map(Number);
    return last < first;
  })) {
    throw new Error('Playlist ranges must start with the smaller item number.');
  }
  return selection;
}

export function validateFolder(value) {
  if (typeof value !== 'string' || value.length > 1024) {
    throw new Error('Enter a Windows download folder.');
  }
  const folder = value.trim();
  if (!folder) return '';
  const drivePath = /^[a-z]:[\\/]/i.test(folder);
  const networkPath = /^\\\\(?!\.{1,2}\\)[^\\/]+\\[^\\/]+/.test(folder);
  const pathWithoutDrive = drivePath ? folder.slice(2) : folder;
  const hasControlCharacter = [...folder].some(character => character.charCodeAt(0) < 32);
  if ((!drivePath && !networkPath) || /[<>:"|?*]/.test(pathWithoutDrive) || hasControlCharacter) {
    throw new Error('Enter a full Windows folder path, such as C:\\Videos.');
  }
  return folder;
}

export function validateDownload(options) {
  const target = parseYouTubeUrl(options?.url);
  if (!target) throw new Error('Enter a YouTube video or playlist URL.');
  const { format, resolution, start, end, playlistItems } = options;
  if (!['video', 'audio'].includes(format)) throw new Error('Choose video or audio.');
  if (format === 'video' && !RESOLUTIONS.includes(resolution)) throw new Error('Choose a video resolution.');

  const fileType = options.fileType === undefined ? FILE_TYPES[format][0] : options.fileType;
  if (!FILE_TYPES[format].includes(fileType)) throw new Error('Choose a file type for the selected format.');

  const download = { ...target, format, fileType, resolution, folder: validateFolder(options.folder ?? '') };
  if (format === 'audio' && BITRATE_FILE_TYPES.includes(fileType)) {
    const bitrate = options.bitrate === undefined ? 'auto' : options.bitrate;
    if (!AUDIO_BITRATES.includes(bitrate)) throw new Error('Choose an audio bitrate.');
    download.bitrate = bitrate;
  }
  if (target.type === 'playlist') {
    download.playlistItems = validatePlaylistSelection(playlistItems ?? '');
  } else {
    if (typeof start !== 'string' || typeof end !== 'string') throw new Error('Enter valid timestamps.');
    const trimmedStart = start.trim();
    const trimmedEnd = end.trim();
    if (trimmedStart || trimmedEnd) {
      const first = trimmedStart ? parseTimestamp(trimmedStart) : 0;
      const last = trimmedEnd ? parseTimestamp(trimmedEnd) : null;
      if (last !== null && last <= first) throw new Error('End time must be after start time.');
      if (first !== 0 || last !== null) download.range = { start: first, end: last };
    }
  }
  return download;
}
