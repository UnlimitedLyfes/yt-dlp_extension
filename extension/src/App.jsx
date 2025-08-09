/*global chrome*/
import Picker from './Picker/Picker.jsx'
import React, { useState } from 'react'
import './App.css'

function App() {
  // For detecting if Video# should be shown
  //const [pickedType, setPickedType] = useState('Video')
  //const formRef = useRef()  // for non picker inputs
  const [options, setOptions] = useState({
    url: "",
    type: "Video",
    format: "Video",
    res: ""
  })

  // Because I made Picker to accept variables with one value, not objects.
  function setObjectState(setFunction, key){
    return (v) => {
      setFunction(prevState => ({
        ...prevState,
        [key]: v
      }))
    }
  }

  //Display video picked based on pickedType (video or playlist)
  function displayVideoPicker(){
    console.log(options.type);
    if(options.type === 'Playlist'){
      return (
        <tr>
          <th>Video #</th>
          <td><input name="videoNumbers" type='text' placeholder='1,3-8,19' className='videoPicker'/></td>
        </tr>
      )}
    }

  //Handles native messaging
  function sendToApp(args){
    console.log("Sending " + args, typeof(args));
    chrome.runtime.sendNativeMessage(
      'local.unlimitedlyfes.ytdlp_extension',
      {argumentsArray: args},
      function (response) {
        console.log('Received', response);
      }
    );
  }

  //When Download is clicked turn form into string arguments
  function handleDownload(e){
    e.preventDefault();
    const argumentsArray = formatArguments()
    sendToApp(argumentsArray);
  }
      
  //combine options to one string for sending 
  function formatArguments(){
   //const downloadLocation; //For later, but the localapp has default: downloads folder
    const argumentsArray = [];
    switch(options.format){
      case "Video":
        
        break;
      case "Audio":
        argumentsArray.push("-f", "ba")
    }
    argumentsArray.push(options.url);
    return argumentsArray;
  }

  // To check if gonna show video# for playlists



  return (
    <form onSubmit = {handleDownload}>
      <table>
        <tbody>
          <tr>
            <th>URL</th>
            <td className='urlTd'>
              <input name="url" type="url" placeholder='https://...' onBlur={e => { setObjectState(setOptions, "url")(e.target.value) }}/>
              <button className='checkURL'>✔️</button>
            </td>
          </tr>
          <tr>
            <th>Type</th>
            <td> <Picker options = {["Video", "Playlist"]} name="type" evenSpacing={true} setState={setObjectState(setOptions, "type")}/> </td>
          </tr>
            {displayVideoPicker()}
          <tr>
            <th>Format</th>
            <td><Picker options = {['Video', 'Audio']} name="format" evenSpacing={true} setState={setObjectState(setOptions, "format")}/></td>
          </tr>
          <tr>
            <th>Res</th>
            <td><Picker options = {['144p', '360p']} name="res" evenSpacing={true} setState={setObjectState(setOptions, "res")}/></td>
          </tr>
          <tr>
            <td colSpan={2} className = 'download-button-td'>
              <button type="submit">Download!</button>
            </td>
          </tr>
        </tbody>
      </table>
    </form>
  )
}

export default App
