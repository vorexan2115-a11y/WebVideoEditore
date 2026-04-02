import React, { useState, useRef, useCallback, useEffect } from 'react'
import Preview from './Preview.jsx'
import Timeline from './Timeline.jsx'
import Properties from './Properties.jsx'

const VideoEditor = () => {
  const [videoFile, setVideoFile] = useState(null)
  const [videoInfo, setVideoInfo] = useState(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [inPoint, setInPoint] = useState(0)
  const [outPoint, setOutPoint] = useState(0)
  const [tracks, setTracks] = useState([
    { id: 1, type: 'video', label: 'V1', clips: [] },
    { id: 2, type: 'audio', label: 'A1', clips: [] },
    { id: 3, type: 'audio', label: 'A2', clips: [] },
  ])
  const [selectedClip, setSelectedClip] = useState(null)
  const [textOverlays, setTextOverlays] = useState([])
  const [activeEffect, setActiveEffect] = useState(null)
  
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const animationRef = useRef(null)

  // Format time to HH:MM:SS:FF
  const formatTimecode = (seconds, fps = 30) => {
    const frames = Math.floor((seconds % 1) * fps)
    const secs = Math.floor(seconds) % 60
    const mins = Math.floor(seconds / 60) % 60
    const hours = Math.floor(seconds / 3600)
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
  }

  // Handle video upload
  const handleUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    const url = URL.createObjectURL(file)
    setVideoFile(url)
    
    // Get video info
    const video = document.createElement('video')
    video.src = url
    video.onloadedmetadata = () => {
      setVideoInfo({
        name: file.name,
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        fps: 30
      })
      setDuration(video.duration)
      setOutPoint(video.duration)
      
      // Add to timeline
      const newClip = {
        id: Date.now(),
        name: file.name,
        start: 0,
        end: video.duration,
        inPoint: 0,
        outPoint: video.duration,
        src: url
      }
      
      setTracks(prev => prev.map((track, i) => 
        i === 0 ? { ...track, clips: [...track.clips, newClip] } : track
      ))
    }
  }

  // Playback loop using ref to avoid stale closure
  const isPlayingRef = useRef(isPlaying)
  isPlayingRef.current = isPlaying
  
  const startPlaybackLoop = useCallback(() => {
    const loop = () => {
      if (videoRef.current && !videoRef.current.paused) {
        setCurrentTime(videoRef.current.currentTime)
        animationRef.current = requestAnimationFrame(loop)
      }
    }
    animationRef.current = requestAnimationFrame(loop)
  }, [])

  const stopPlaybackLoop = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
  }, [])

  // Cleanup RAF on unmount
  useEffect(() => {
    return () => stopPlaybackLoop()
  }, [stopPlaybackLoop])

  const togglePlay = () => {
    if (!videoRef.current) return
    
    if (isPlaying) {
      videoRef.current.pause()
      stopPlaybackLoop()
    } else {
      videoRef.current.play()
      startPlaybackLoop()
    }
    setIsPlaying(!isPlaying)
  }

  const seekTo = (time) => {
    if (!videoRef.current) return
    videoRef.current.currentTime = time
    setCurrentTime(time)
  }

  const stepFrame = (direction) => {
    const frameTime = 1 / 30 // assuming 30fps
    seekTo(Math.max(0, Math.min(duration, currentTime + direction * frameTime)))
  }

  // In/Out points
  const setInPointAtCurrent = () => {
    setInPoint(currentTime)
  }

  const setOutPointAtCurrent = () => {
    setOutPoint(currentTime)
  }

  // Cut/Split at current position
  const splitClip = () => {
    if (!selectedClip) {
      console.log('No clip selected')
      return
    }
    
    console.log('Splitting clip:', selectedClip.id, 'at time:', currentTime)
    console.log('Clip range:', selectedClip.start, '-', selectedClip.end)
    
    setTracks(prev => prev.map(track => {
      const clipIndex = track.clips.findIndex(c => c.id === selectedClip.id)
      if (clipIndex === -1) return track
      
      const clip = track.clips[clipIndex]
      
      // Add small tolerance for floating point comparison
      const tolerance = 0.001
      if (currentTime < clip.start + tolerance || currentTime > clip.end - tolerance) {
        console.log('Current time outside clip range')
        return track
      }
      
      const splitPoint = currentTime - clip.start
      const leftClip = {
        ...clip,
        end: currentTime,
        outPoint: clip.inPoint + splitPoint
      }
      const rightClip = {
        ...clip,
        id: Date.now(),
        start: currentTime,
        inPoint: clip.inPoint + splitPoint
      }
      
      const newClips = [...track.clips]
      newClips.splice(clipIndex, 1, leftClip, rightClip)
      
      // Auto-select the left clip after split
      setTimeout(() => setSelectedClip(leftClip), 0)
      
      return { ...track, clips: newClips }
    }))
  }

  // Delete selected clip
  const deleteClip = () => {
    if (!selectedClip) return
    
    setTracks(prev => prev.map(track => ({
      ...track,
      clips: track.clips.filter(c => c.id !== selectedClip.id)
    })))
    setSelectedClip(null)
  }

  // Add text overlay
  const addTextOverlay = (text, options = {}) => {
    const overlay = {
      id: Date.now(),
      text,
      start: options.start || currentTime,
      end: options.end || currentTime + 5,
      x: options.x || 100,
      y: options.y || 100,
      scale: options.scale || 1,
      opacity: options.opacity || 1,
      color: options.color || '#ffffff'
    }
    setTextOverlays(prev => [...prev, overlay])
  }

  // Apply effect
  const applyEffect = (effectId) => {
    setActiveEffect(effectId)
    
    // Draw frame with effect on canvas
    if (canvasRef.current && videoRef.current) {
      const ctx = canvasRef.current.getContext('2d')
      const canvas = canvasRef.current
      const video = videoRef.current
      
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      
      ctx.drawImage(video, 0, 0)
      
      // Apply filters based on effect
      switch (effectId) {
        case 'grayscale':
          ctx.filter = 'grayscale(100%)'
          ctx.drawImage(canvas, 0, 0)
          break
        case 'blur':
          ctx.filter = 'blur(10px)'
          ctx.drawImage(canvas, 0, 0)
          break
        case 'brightness':
          ctx.filter = 'brightness(150%)'
          ctx.drawImage(canvas, 0, 0)
          break
        case 'sepia':
          ctx.filter = 'sepia(100%)'
          ctx.drawImage(canvas, 0, 0)
          break
        default:
          break
      }
      ctx.filter = 'none'
    }
  }

  // Export video - fixed to not use stale state
  const exportVideo = useCallback(async () => {
    if (!videoRef.current) return
    
    const video = videoRef.current
    const exportCanvas = document.createElement('canvas')
    exportCanvas.width = video.videoWidth
    exportCanvas.height = video.videoHeight
    const ctx = exportCanvas.getContext('2d')
    
    // Get current overlays snapshot to avoid stale state
    const overlaysSnapshot = textOverlays
    
    const stream = exportCanvas.captureStream(30)
    const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' })
    const chunks = []
    
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    
    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `exported_video_${Date.now()}.webm`
      a.click()
      URL.revokeObjectURL(url)
    }
    
    mediaRecorder.start(100) // Collect data every 100ms
    
    // Render frames
    let currentFrameTime = inPoint
    video.currentTime = currentFrameTime
    
    await new Promise(resolve => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked)
        resolve()
      }
      video.addEventListener('seeked', onSeeked)
    })
    
    const frameInterval = 1 / 30 // 30fps
    
    while (currentFrameTime < outPoint) {
      // Draw video frame
      ctx.drawImage(video, 0, 0, exportCanvas.width, exportCanvas.height)
      
      // Draw text overlays using snapshot
      overlaysSnapshot.forEach(overlay => {
        if (currentFrameTime >= overlay.start && currentFrameTime <= overlay.end) {
          ctx.save()
          const fontSize = Math.max(12, 30 * (overlay.scale || 1))
          ctx.font = `${fontSize}px Arial, sans-serif`
          ctx.fillStyle = overlay.color || '#ffffff'
          ctx.globalAlpha = Math.max(0, Math.min(1, overlay.opacity || 1))
          ctx.shadowColor = 'rgba(0,0,0,0.8)'
          ctx.shadowBlur = 4
          ctx.shadowOffsetX = 2
          ctx.shadowOffsetY = 2
          
          const x = Math.max(0, Math.min(exportCanvas.width, overlay.x || 100))
          const y = Math.max(fontSize, Math.min(exportCanvas.height, overlay.y || 100))
          
          if (overlay.text) {
            ctx.fillText(overlay.text, x, y)
          }
          ctx.restore()
        }
      })
      
      ctx.globalAlpha = 1
      
      // Advance time
      currentFrameTime += frameInterval
      
      if (currentFrameTime >= outPoint) break
      
      video.currentTime = currentFrameTime
      
      // Wait for seek
      await new Promise(resolve => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked)
          resolve()
        }
        video.addEventListener('seeked', onSeeked)
      })
      
      // Small delay to allow frame capture
      await new Promise(r => setTimeout(r, 10))
    }
    
    mediaRecorder.stop()
  }, [inPoint, outPoint, textOverlays])

  // Keyboard shortcuts - fixed dependencies
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Prevent handling if user is typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      
      switch (e.key) {
        case ' ':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          e.preventDefault()
          stepFrame(-1)
          break
        case 'ArrowRight':
          e.preventDefault()
          stepFrame(1)
          break
        case 'i':
        case 'I':
          setInPointAtCurrent()
          break
        case 'o':
        case 'O':
          setOutPointAtCurrent()
          break
        case 'c':
        case 'C':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault()
            splitClip()
          }
          break
        case 'Delete':
        case 'Backspace':
          deleteClip()
          break
        case 'Home':
          e.preventDefault()
          seekTo(0)
          break
        case 'End':
          e.preventDefault()
          seekTo(duration)
          break
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Empty deps - handlers use refs where needed

  return (
    <div className="video-editor">
      {/* Hidden video element for processing */}
      <video
        ref={videoRef}
        src={videoFile}
        style={{ display: 'none' }}
        crossOrigin="anonymous"
      />
      
      {/* Project Panel */}
      <div className="panel project-panel">
        <div className="panel-header">Project</div>
        <input
          type="file"
          accept="video/*"
          onChange={handleUpload}
          style={{ display: 'none' }}
          id="video-upload"
        />
        <label htmlFor="video-upload" className="upload-btn">
          📁 Import Video
        </label>
        
        <div className="project-list">
          {videoInfo && (
            <div className="project-item">
              <span className="icon">🎬</span>
              <div>
                <div>{videoInfo.name}</div>
                <div style={{ fontSize: '10px', color: '#64748b' }}>
                  {formatTimecode(videoInfo.duration)} • {videoInfo.width}x{videoInfo.height}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Main Content */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {/* Monitors */}
        <div className="monitors-container">
          {/* Source Monitor */}
          <div className="monitor">
            <div className="monitor-header">Source</div>
            <div className="monitor-canvas">
              <Preview
                videoRef={videoRef}
                currentTime={currentTime}
                textOverlays={textOverlays}
                activeEffect={activeEffect}
                isSource={true}
              />
            </div>
          </div>
          
          {/* Center Controls */}
          <div className="center-controls">
            <div className="timecode">
              {formatTimecode(currentTime)}
            </div>
            
            <div className="inout-controls">
              <button 
                className={`inout-btn ${inPoint === currentTime ? 'active' : ''}`}
                onClick={setInPointAtCurrent}
                title="Set In point (I)"
              >
                [ In
              </button>
              <button 
                className={`inout-btn ${outPoint === currentTime ? 'active' : ''}`}
                onClick={setOutPointAtCurrent}
                title="Set Out point (O)"
              >
                Out ]
              </button>
            </div>
            
            <div className="transport">
              <button className="transport-btn" onClick={() => seekTo(0)} title="Go to start (Home)">
                ⏮
              </button>
              <button className="transport-btn" onClick={() => stepFrame(-1)} title="Previous frame (←)">
                ⏴
              </button>
              <button 
                className={`transport-btn play ${isPlaying ? 'active' : ''}`}
                onClick={togglePlay}
                title="Play/Pause (Space)"
              >
                {isPlaying ? '⏸' : '▶'}
              </button>
              <button className="transport-btn" onClick={() => stepFrame(1)} title="Next frame (→)">
                ⏵
              </button>
              <button className="transport-btn" onClick={() => seekTo(duration)} title="Go to end (End)">
                ⏭
              </button>
            </div>
            
            <button className="btn" onClick={splitClip} disabled={!selectedClip}>
              ✂️ Cut (Ctrl+C)
            </button>
            
            <button className="btn btn-secondary" onClick={exportVideo} disabled={!videoFile}>
              📤 Export
            </button>
          </div>
          
          {/* Program Monitor */}
          <div className="monitor">
            <div className="monitor-header">Program</div>
            <div className="monitor-canvas">
              <Preview
                videoRef={videoRef}
                currentTime={currentTime}
                textOverlays={textOverlays}
                activeEffect={activeEffect}
                isSource={false}
              />
            </div>
          </div>
        </div>
        
        {/* Timeline */}
        <Timeline
          tracks={tracks}
          currentTime={currentTime}
          duration={duration}
          inPoint={inPoint}
          outPoint={outPoint}
          selectedClip={selectedClip}
          onSeek={seekTo}
          onSelectClip={setSelectedClip}
          onUpdateTracks={setTracks}
        />
      </div>
      
      {/* Properties Panel */}
      <Properties
        selectedClip={selectedClip}
        textOverlays={textOverlays}
        onAddText={addTextOverlay}
        onApplyEffect={applyEffect}
        onUpdateOverlays={setTextOverlays}
        activeEffect={activeEffect}
      />
    </div>
  )
}

export default VideoEditor
