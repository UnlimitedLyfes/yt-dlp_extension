//Handles native messaging
export function sendToApp(portObj, argsArray) {
  console.log("Sending", argsArray);
  portObj.postMessage({ messageArray: argsArray });
}

//combine options to one string for sending
export function formatDownloadArguments(options) {
  //const downloadLocation; //For later, but the localapp has default: downloads folder
  const messageArray = [];
  messageArray.push("YTDLP"); //To signify a ytdlp command

  switch(options.type){
    case "Video": //timerange
    {
        const secondsStart = hmsToSecondsOnly(options.timeRangeStart);
        const secondsEnd = hmsToSecondsOnly(options.timeRangeEnd);
        messageArray.push(
            "--download-sections",
            `*${secondsStart}-${secondsEnd}`,
            "--force-keyframes-at-cuts"
        );
        break;
    }
    case "Playlist": //video#
    {
        const selectionTrimmed = options.videoSelection.replace(/ /g, "");
        messageArray.push("-I", selectionTrimmed);
        break;
    }
  }
  switch (options.format) {
    case "Video":
      if (options.res === "BEST") messageArray.push("-f", "bv");
      else messageArray.push("-S", `res:${options.res.slice(0, -1)}`);
      messageArray.push("--merge-output-format", "mp4", "--remux-video", "mp4");
      break;
    case "Audio":
      messageArray.push(
        "-f",
        "ba",
        "-x",
        "--audio-format",
        "mp3"
      );
  }

  //filename output
  messageArray.push("-o", "%(title)s %(epoch)s.%(ext)s");

  //url
  messageArray.push(options.url);
  return messageArray;
}

function hmsToSecondsOnly(str) {
  var p = str.split(":"),
    s = 0,
    m = 1;

  while (p.length > 0) {
    s += m * parseInt(p.pop(), 10);
    m *= 60;
  }

  return s;
}

