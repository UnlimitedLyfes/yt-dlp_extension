# YouTube downloader for Chrome

Download YouTube videos and audio with a Chrome extension and a Windows helper that runs yt-dlp.

## Windows setup

1. Install [Node.js](https://nodejs.org/) 22.12 or newer, an [official yt-dlp release](https://github.com/yt-dlp/yt-dlp/releases/latest), and [FFmpeg](https://ffmpeg.org/). Add `node.exe`, `yt-dlp.exe`, `ffmpeg.exe`, and `ffprobe.exe` to your PATH. The helper uses Node.js for YouTube's JavaScript challenges. If you use the pip distribution, install `yt-dlp[default]` to include the [challenge scripts](https://github.com/yt-dlp/yt-dlp/wiki/EJS).
2. Build the extension from the repository root in PowerShell.

   ```powershell
   Push-Location extension
   npm ci
   npm run build
   Pop-Location
   ```

3. Open `chrome://extensions`, turn on **Developer mode**, and load `extension/dist` using **Load unpacked**. Copy the extension ID.
4. Register the helper for your Windows account. Run the command below from the repository root. The script prompts for the ID and accepts `-ExtensionId` for unattended setup or `-CheckOnly` to check dependencies.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\localapp\setup.ps1
   ```

5. Open the extension popup. Restart Chrome if you changed PATH while Chrome was running. Run setup again if you move the checkout or Chrome assigns a new extension ID.

For an existing installation, reload the rebuilt extension on `chrome://extensions` and run step 4 again.

## Downloads

Open the popup on a YouTube tab or paste a video or playlist URL. Leave the trim fields blank for the full video. For a playlist, leave the item field blank for all entries or enter a selection such as `1,3-8`. The **Download folder** setting accepts a full Windows path. Clear the saved field to use your Downloads folder.

Choose MP4, MKV, or WebM for video, with resolutions from 144p to 4320p depending on the source. Choose MP3, M4A, Opus, FLAC, or WAV for audio. MP3, M4A, and Opus offer target bitrates from 64 to 320 kbps.

You can close and reopen the popup during downloads. It shows active jobs and the helper's last 20 finished jobs for the current Chrome session. Cancel one job or use **Stop all** for jobs started by the current helper.

## Checks

Run `npm test` in `localapp` for download options, native-message framing, connection lifecycle, and job-state checks. Run `npm run lint` and `npm run build` in `extension` to check the popup and background worker.
