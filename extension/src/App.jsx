import Picker from './picker/Picker.jsx'
import './App.css'

function App() {
  return (
    <>
      <table>
        <tr>
          <th>Type </th>
          <td><Picker options = {["Video", "Playlist"]} name="type" evenSpacing={true}/> </td>
        </tr>
        <tr>
          <th>Video #</th>
          <td><input type='number'/> - <input type='number'/></td>
        </tr>
        <tr>
          <th>URL</th>
          <td><input type="url"/></td>
        </tr>
        <tr>
          <th>Format</th>
          <td><Picker options = {['Video', 'Audio']} name="format" evenSpacing={true}/></td>
        </tr>
        <tr>
          <th>Res</th>
          <td><Picker options = {['144p', '360p']} name="res" evenSpacing={true}/></td>
        </tr>
      </table>
     
    </>
  )
}

export default App
