# yt-dlp_extension
Extension + Local App for downloading from Youtube with preferred types using yt-dlp

Installation:
1. Install dependencies: [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFMPEG](https://ffmpeg.org/)
    - Make sure both are working by trying to download via yt-dlp that uses post-processing (ffmpeg)
        - Bahala ka na bai

2. Add the file location of /localapp/nativemessaging.json to your registry:
`REG ADD "HKCU\Software\Google\Chrome\NativeMessagingHosts\local.unlimitedlyfes.ytdlp_extension" /ve /t REG_SZ /d "C:\path\to\yt-dlp_extension\localapp\nativemessaging.json" /f`

3. Upload /extension/dist/ as a chrome extension

4. Copy the chrome extension's URL, open /localapp/nativemessaging.json, and replace the allowed_origins with the copied extension URL

5. Change the paths in nativemessaging.json and run.bat to the appropriate paths in your machine

gudnayt