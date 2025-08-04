/*global chrome*/
import Picker from './Picker/Picker.jsx'
import React, { useState } from 'react'
import './App.css'

function App() {
  // For detecting if Video# should be shown
  const [form, setForm] = useState('Video')

  //Display video picked based on pickedType (video or playlist)
  function displayVideoPicker(){
    console.log(pickedType);
    if(pickedType === 'Playlist'){
      return (
        <tr>
          <th>Video #</th>
          <td><input type='text' placeholder='1,3-8,19' className='videoPicker'/></td>
        </tr>
      )}
    }

    function handleDownload(){
      const port = chrome.runtime.connectNative('com.my_company.my_application');
      chrome.runtime.sendNativeMessage(
        'local.unlimitedlyfes.ytdlp_extension',
        {text: 'Hello'},
        function (response) {
          console.log('Received ' + response);
        }
      );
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
    <>
      <table>
        <tbody>
          <tr>
            <th>URL</th>
            <td className='urlTd'>
              <input type="url" placeholder='https://...'/>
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
              <button onClick={handleDownload}>Download!</button>
            </td>
          </tr>
        </tbody>
      </table>
    </>
  )
}

export default App
