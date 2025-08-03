import Picker from './Picker/Picker.jsx'
import React, { useState } from 'react'
import './App.css'

function App() {
  // For detecting if Video# should be shown
  const [pickedType, setPickedType] = useState('Video')

  function displayVideoPicker(){
    console.log(pickedType);
    if(pickedType === 'Playlist'){
      return (
        <tr>
          <th>Video #</th>
          <td><input type='text' placeholder='1,3-8,19'/></td>
        </tr>
      )}
    }

  return (
    <>
      <table>
        <tbody>
          <tr>
            <th>Type </th>
            <td> <Picker options = {["Video", "Playlist"]} name="type" evenSpacing={true} setState={setPickedType}/> </td>
          </tr>
            {displayVideoPicker()}
          <tr>
            <th>URL</th>
            <td><input type="url" placeholder='https://...'/></td>
          </tr>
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
              <button >Download!</button>
            </td>
          </tr>
        </tbody>
      </table>
     
    </>
  )
}

export default App
