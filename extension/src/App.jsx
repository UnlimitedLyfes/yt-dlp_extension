/* global chrome */
import { useEffect, useRef, useState } from 'react'
import Picker from './Picker/Picker.jsx'
import {
  AUDIO_BITRATES, BITRATE_FILE_TYPES, FILE_TYPES, RESOLUTIONS, parseYouTubeUrl, validateDownload, validateFolder,
} from './communicationUtil.js'
import './App.css'

const FORMAT_OPTIONS = [
  { value: 'video', label: 'Video' },
  { value: 'audio', label: 'Audio' },
]
const ACTIVE = new Set(['starting', 'running', 'processing', 'cancelling'])
const STATUS_LABELS = {
  starting: 'Starting', running: 'Downloading', processing: 'Processing', cancelling: 'Cancelling',
  cancelled: 'Cancelled', completed: 'Completed', failed: 'Failed',
}

function fileTypeLabel(fileType) {
  return fileType === 'webm' ? 'WebM' : fileType.toUpperCase()
}

function App() {
  const port = useRef(null)
  const [options, setOptions] = useState({
    url: '', format: 'video', resolution: 'BEST', bitrate: 'auto', start: '', end: '', playlistItems: '',
  })
  const [fileTypes, setFileTypes] = useState({ video: FILE_TYPES.video[0], audio: FILE_TYPES.audio[0] })
  const [activeVideo, setActiveVideo] = useState(null)
  const [folder, setFolder] = useState('')
  const [folderInput, setFolderInput] = useState('')
  const [preferencesReady, setPreferencesReady] = useState(false)
  const [folderMessage, setFolderMessage] = useState('')
  const [connection, setConnection] = useState('connecting')
  const [connectionError, setConnectionError] = useState('')
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(null)
  const [jobs, setJobs] = useState([])

  const target = parseYouTubeUrl(options.url)
  const duration = target?.url === activeVideo?.url ? activeVideo?.duration : null
  const fileType = fileTypes[options.format]

  useEffect(() => {
    const worker = chrome.runtime.connect({ name: 'downloads' })
    port.current = worker
    worker.onMessage.addListener(message => {
      switch (message.type) {
        case 'snapshot':
          setConnection('connected')
          setConnectionError('')
          setMissing(message.missing)
          setJobs(message.jobs)
          break
        case 'job':
          setJobs(current => {
            if (current.some(job => job.id === message.job.id)) {
              return current.map(job => job.id === message.job.id ? message.job : job)
            }
            return [message.job, ...current].filter((job, index) => index < 28 || ACTIVE.has(job.status))
          })
          break
        case 'disconnected':
          setConnection('offline')
          setConnectionError(message.error)
          break
        case 'error':
          setError(message.error)
          break
      }
    })
    worker.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message
      port.current = null
      setConnection('offline')
      setConnectionError(reason || 'Reopen the popup to connect to the extension.')
    })
    worker.postMessage({ type: 'refresh' })
    return () => {
      port.current = null
      worker.disconnect()
    }
  }, [])

  useEffect(() => {
    let mounted = true
    chrome.storage.local.get({ folder: '' }).then(saved => {
      if (!mounted) return
      const value = validateFolder(saved.folder)
      setFolder(value)
      setFolderInput(value)
    }).catch(() => {
      if (mounted) setFolderMessage('Could not read the saved folder. Using Downloads.')
    }).finally(() => {
      if (mounted) setPreferencesReady(true)
    })

    async function readActiveTab() {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!mounted || !tab) return

      const current = parseYouTubeUrl(tab.url)
      if (!current) return
      setOptions(previous => previous.url ? previous : { ...previous, url: current.url })
      if (current.type !== 'video' || tab.id == null) return

      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => document.querySelector('.ytp-time-duration')?.textContent?.trim() || null,
      })
      if (mounted && result?.result) setActiveVideo({ url: current.url, duration: result.result })
    }

    readActiveTab().catch(() => {})
    return () => { mounted = false }
  }, [])

  function setOption(key, value) {
    setError('')
    setOptions(previous => ({ ...previous, [key]: value }))
  }

  function changeUrl(url) {
    setError('')
    setOptions(previous => {
      const oldUrl = parseYouTubeUrl(previous.url)?.url
      const newUrl = parseYouTubeUrl(url)?.url
      return oldUrl === newUrl ? { ...previous, url } : { ...previous, url, start: '', end: '', playlistItems: '' }
    })
  }

  function request(message) {
    if (!port.current) {
      setError('Reopen the popup to connect to the extension.')
      return
    }
    try {
      port.current.postMessage(message)
    } catch (error) {
      setError(error.message)
    }
  }

  function handleDownload(event) {
    event.preventDefault()
    setError('')
    const requestOptions = { ...options, fileType, folder }
    try {
      validateDownload(requestOptions)
      request({ type: 'download', options: requestOptions })
    } catch (error) {
      setError(error.message)
    }
  }

  async function saveFolder(event) {
    event.preventDefault()
    try {
      const value = validateFolder(folderInput)
      await chrome.storage.local.set({ folder: value })
      setFolder(value)
      setFolderInput(value)
      setFolderMessage(value ? 'Download folder saved.' : 'Using the default Downloads folder.')
    } catch (error) {
      setFolderMessage(error.message)
    }
  }

  const ready = connection === 'connected' && missing?.length === 0
  const helperMessage = connection === 'connecting' ? 'Connecting to the Windows helper…'
    : connection === 'offline' ? 'Windows helper unavailable. ' + connectionError
    : missing === null ? 'Checking for yt-dlp, FFmpeg and ffprobe…'
    : missing.length ? 'Missing from PATH: ' + missing.join(', ') + '. Install them and restart Chrome.'
    : ''

  return (
    <main>
      {helperMessage && <div className="helper" role="status">
        <p>{helperMessage}</p>
        {(connection === 'offline' || missing?.length > 0) && (
          <button type="button" onClick={() => {
            setError('')
            request({ type: connection === 'offline' ? 'refresh' : 'retry-dependencies' })
          }}>Check again</button>
        )}
      </div>}

      <form className="download-form" onSubmit={handleDownload}>
        <label htmlFor="url">YouTube URL</label>
        <input id="url" type="url" value={options.url} placeholder="https://www.youtube.com/…" required
          onChange={event => changeUrl(event.target.value)} />

        {target?.type === 'playlist' && <label className="form-row">
          <span>Playlist items</span>
          <input value={options.playlistItems} placeholder="All items, or 1,3-8"
            onChange={event => setOption('playlistItems', event.target.value)} />
        </label>}

        {target?.type === 'video' && <fieldset>
          <legend>Trim <span className="hint">(optional)</span></legend>
          <div className="trim">
            <label>From <input value={options.start} placeholder="00:00"
              onChange={event => setOption('start', event.target.value)} /></label>
            <label>To <input value={options.end} placeholder={duration || 'End'}
              onChange={event => setOption('end', event.target.value)} /></label>
          </div>
        </fieldset>}

        <fieldset>
          <legend>Format</legend>
          <Picker options={FORMAT_OPTIONS} name="format" value={options.format}
            evenSpacing onChange={value => setOption('format', value)} />
        </fieldset>

        <div className="output-options">
          <label className="form-row">
            File type
            <select value={fileType} onChange={event => {
              const value = event.target.value
              setError('')
              setFileTypes(current => ({ ...current, [options.format]: value }))
            }}>
              {FILE_TYPES[options.format].map(value => <option key={value} value={value}>{fileTypeLabel(value)}</option>)}
            </select>
          </label>
          {options.format === 'video' && <label className="form-row">
            Resolution
            <select value={options.resolution} onChange={event => setOption('resolution', event.target.value)}>
              {RESOLUTIONS.map(value => <option key={value} value={value}>{value === 'BEST' ? 'Best' : value}</option>)}
            </select>
          </label>}
          {options.format === 'audio' && BITRATE_FILE_TYPES.includes(fileType) && <label className="form-row">
            Bitrate
            <select value={options.bitrate} onChange={event => setOption('bitrate', event.target.value)}>
              {AUDIO_BITRATES.map(value => <option key={value} value={value}>
                {value === 'auto' ? 'Auto' : value + ' kbps'}
              </option>)}
            </select>
          </label>}
        </div>

        <button className="download-button" type="submit" disabled={!ready || !preferencesReady}>Download</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>

      <details>
        <summary>Download folder</summary>
        <form className="folder-form" onSubmit={saveFolder}>
          <label htmlFor="folder">Windows folder path</label>
          <div className="folder-controls">
            <input id="folder" value={folderInput} placeholder="Default Downloads folder"
              onChange={event => { setFolderInput(event.target.value); setFolderMessage('') }} />
            <button type="submit" disabled={!preferencesReady}>Save</button>
          </div>
          {folderMessage && <p role="status">{folderMessage}</p>}
        </form>
      </details>

      {jobs.length > 0 && <section className="jobs" aria-labelledby="jobs-title">
        <div className="job-heading">
          <h2 id="jobs-title">Downloads</h2>
          {jobs.some(job => ACTIVE.has(job.status)) && (
            <button type="button" disabled={!ready} onClick={() => request({ type: 'cancel-all' })}>Stop all</button>
          )}
        </div>
        <ul>
          {jobs.map(job => (
            <li key={job.id}>
              <div className="job-heading">
                <strong>{fileTypeLabel(job.fileType ?? FILE_TYPES[job.format][0])} · {
                  connection === 'offline' && ACTIVE.has(job.status) ? 'Status unavailable' : STATUS_LABELS[job.status]
                }</strong>
                {['running', 'processing'].includes(job.status) && (
                  <button type="button" disabled={!ready} onClick={() => request({ type: 'cancel', id: job.id })}>Cancel</button>
                )}
              </div>
              <small className="job-path">{job.url}</small>
              {job.status === 'running' && connection === 'connected' && (
                <progress max="100" value={job.progress} aria-label="Current file download progress" />
              )}
              {job.output && <small className="job-path">{job.files > 1 ? job.files + ' files. Latest: ' : ''}{job.output}</small>}
              {job.error && <p className="error">{job.error}</p>}
            </li>
          ))}
        </ul>
      </section>}
    </main>
  )
}

export default App
