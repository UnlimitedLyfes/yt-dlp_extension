/*global chrome*/
import Picker from './Picker/Picker.jsx'
import React, { useState, useRef } from 'react'
import './App.css'

function App() {
  // For detecting if Video# should be shown
  const [pickedType, setPickedType] = useState('Video')
  const formRef = useRef()

  //Display video picked based on pickedType (video or playlist)
  function displayVideoPicker(){
    console.log(pickedType);
    if(pickedType === 'Playlist'){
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
        {text: args},
        function (response) {
          console.log('Received', response);
        }
      );
    }

    //When Download is clicked turn form into string arguments
    function handleDownload(e){
      e.preventDefault();
      const formData = new FormData(formRef.current);
      const data = Object.fromEntries(formData.entries());
      sendToApp(data.url); //temporary
    }
    
    
  // //connect to youtube api to see how many videos in playlist and the selected video when i hit the check button
  // const https = require("https");

  // const options = {
  //   hostname: "www.googleapis.com",
  //   path: "/youtube/v3/search",
  //   method: "GET"
  // }


  // const req = https.request(options, (res) => {
  //   let data = "";

  //   res.on("data", (chunk) => {
  //     data += chunk;
  //   })

  //   res.on("end", () => {
  //     const parsed = JSON.parse(data);
      
  //   });
  // })


  return (
    <form ref = {formRef} onSubmit = {handleDownload}>
      <table>
        <tbody>
          <tr>
            <th>URL</th>
            <td className='urlTd'>
              <input name="url" type="url" placeholder='https://...'/>
              <button className='checkURL'>✔️</button>
            </td>
          </tr>
          <tr>
            <th>Type</th>
            <td> <Picker options = {["Video", "Playlist"]} name="type" evenSpacing={true} setState={setPickedType}/> </td>
          </tr>
            {displayVideoPicker()}
          <tr>
            <th>Format</th>
            <td><Picker options = {['Video', 'Audio']} name="format" evenSpacing={true}/></td>
          </tr>
          <tr>
            <th>Res</th>
            <td><Picker options = {['144p', '360p']} name="res" evenSpacing={true}/></td>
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
