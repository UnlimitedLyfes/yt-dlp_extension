/*global chrome*/
import Picker from './Picker/Picker.jsx'
import React, { useEffect, useState } from 'react'
import './App.css'

function App() {
  //Receiving messages
  const port = chrome.runtime.connectNative('local.unlimitedlyfes.ytdlp_extension')
  port.onMessage.addListener(msg => {
    console.log('RECEIVED', msg);
  })

  //Initialize options picked
  const [options, setOptions] = useState({
    url: "",
    type: "Video",
    timeRangeStart: "00:00",
    timeRangeEnd: "",
    format: "Video",
    res: ""
  })

  // Because I made Picker to accept variables with one value, not objects.
  function setObjectState(setFunction, key, newValue){
    setFunction(prevState => ({
      ...prevState,
      [key]: newValue
    }))
  }


  useEffect(() => {
    // current tab URL to URL field and duration to duration field
    (async () => {
      const [tab] = await chrome.tabs.query({active: true, lastFocusedWindow: true});
      if(tab.url.includes("youtube.com/watch") || tab.url.includes("youtube.com/playlist")){
        
        //getting video duration
        const duration = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          function: ()=>{ return document.querySelector(".ytp-time-duration").innerText },
        }).then(results => results[0].result);

        setObjectState(setOptions, "url", tab.url)
        setObjectState(setOptions, "timeRangeEnd", duration);
        checkURL(tab.url);
      }
    })();
  }, [])

  function displayTimeRangePicker(){
    const isDisabled = options.type !== 'Video';
    return (
      <tr>
        <th className = {isDisabled ? 'disabled' : ''}>Timestamp</th>
        <td><input name="timeRangeStart" type='text' placeholder='hh:mm:ss' className='timeRange' value={options.timeRangeStart} onChange={e => setObjectState(setOptions, "timeRangeStart", e.target.value)} disabled={isDisabled}/>
            &nbsp;- <input name="timeRangeEnd" type='text' placeholder='hh:mm:ss' className='timeRange' value={options.timeRangeEnd} onChange={e => setObjectState(setOptions, "timeRangeEnd", e.target.value)} disabled={isDisabled}/>
        </td>
      </tr>
    )
  }

  //Display video picked based on pickedType (video or playlist)
  function displayVideoPicker(){
    console.log(options.type);
    const isDisabled = options.type !== 'Playlist';
    return (
      <tr>
        <th className = {isDisabled ? 'disabled' : ''}>Video #</th>
        <td><input name="videoNumbers" type='text' placeholder='1,3-8,19' className='videoPicker' disabled={isDisabled}/></td>
      </tr>
    )
  }

  function displayResolutionPicker(){
    if(options.format === 'Video'){
      const optionsArray = ['144p', '360p', '1080p']
      return(
        <tr>
          <th>Res</th>
          <td><Picker options = {['BEST'].concat(optionsArray)} name="res" evenSpacing={true} setState={v => setObjectState(setOptions, "res", v)}/></td>
        </tr>
      )
    }
    
  }

  //Handles native messaging
  function sendToApp(argsArray){
    console.log("Sending", argsArray);
    port.postMessage({ messageArray: argsArray });
  }

  //When Download is clicked turn form into string arguments
  function handleDownload(e){
    e.preventDefault();
    const messageArray = formatDownloadArguments()
    sendToApp(messageArray);
  }
      
  //combine options to one string for sending 
  function formatDownloadArguments(){
   //const downloadLocation; //For later, but the localapp has default: downloads folder
    const messageArray = [];
    messageArray.push("YTDLP") //To signify a ytdlp command

    //timeRange
    if(options.type === "Video"){
      const secondsStart = hmsToSecondsOnly(options.timeRangeStart)
      const secondsEnd = hmsToSecondsOnly(options.timeRangeEnd);
      messageArray.push("--download-sections", `*${secondsStart}-${secondsEnd}`, '--force-keyframes-at-cuts')
    }
    switch(options.format){
      case "Video":
        if(options.res === 'BEST')
          messageArray.push("-f", 'bv')
        else
          messageArray.push("-S", `res:${options.res.slice(0,-1)}`)
        break;
      case "Audio":
        messageArray.push("-f", "ba", '-x', '--audio-format', 'mp3')
    }

    //filename output
    messageArray.push("-o", "%(title)s %(epoch)s.%(ext)s")

    //url
    messageArray.push(options.url);
    return messageArray;
  }

  function hmsToSecondsOnly(str) {
    var p = str.split(':'),
        s = 0, m = 1;

    while (p.length > 0) {
        s += m * parseInt(p.pop(), 10);
        m *= 60;
    }

    return s;
  }

  // Check button pressed: (url is there as an optional argument to solve late renders)
  function checkURL(url){
    //sendToApp(["REQUEST", "--print", "\"%(title)s\"", "--no-warnings", options.url]);
    if(url == null) 
      url = options.url;
    console.log(options);
    if(url.match("com/playlist")){
      console.log("Playlist Detected");
      setObjectState(setOptions, "type", "Playlist")
    }
    else{
      console.log("Video Detected");
      setObjectState(setOptions, "type", "Video")
    }
  }
  // To check if gonna show video# for playlists
  
  function failsafeActivate(){
    sendToApp(["KILL"])
  }

  return (
    <form onSubmit = {handleDownload}>
      <table>
        <tbody>
          <tr>
            <th>URL</th>
            <td className='urlTd'>
              <input name="url" type="url" value={options.url} placeholder='https://...' onChange={e => setObjectState(setOptions, "url", e.target.value) }/>
              <button type="button" className='checkURL' onClick={() => checkURL()}>✔️</button>
            </td>
          </tr>
          {displayTimeRangePicker()}
          {displayVideoPicker()}
          <tr>
            <th>Format</th>
            <td><Picker options = {['Video', 'Audio']} name="format" evenSpacing={true} setState={v => setObjectState(setOptions, "format", v)}/></td>
          </tr>
          {displayResolutionPicker()}
          <tr>
            <td colSpan={2} className = 'download-button-td'>
              <button type="submit">Download!</button>
            </td>
          </tr>
          <tr className="failsafeButton-tr">
            <td colSpan={2}>
              <button type='button' className="failsafeButton" onClick={failsafeActivate}>Stop all downloads</button>
            </td>
          </tr>
        </tbody>
      </table>
    </form>
  )
}

export default App
