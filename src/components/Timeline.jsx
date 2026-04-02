import React, { useState, useRef, useCallback, memo } from 'react'

const Timeline = memo(({ 
  tracks, 
  currentTime, 
  duration, 
  inPoint, 
  outPoint,
  selectedClip,
  onSeek,
  onSelectClip,
  onUpdateTracks
}) => {
  // Use refs for drag/resize state to avoid stale closures
  const draggingRef = useRef(null)
  const resizingRef = useRef(null)
  const resizeEdgeRef = useRef(null)
  const dragOffsetRef = useRef(0)
  
  const timelineRef = useRef(null)
  const pixelsPerSecond = 30 // Scale: 30px = 1 second

  // Convert time to pixels
  const timeToPixels = (time) => time * pixelsPerSecond + 50 // +50 for track labels
  const pixelsToTime = (px) => Math.max(0, (px - 50) / pixelsPerSecond)

  // Handle timeline click to seek
  const handleTimelineClick = (e) => {
    if (!timelineRef.current) return
    const rect = timelineRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const time = pixelsToTime(x)
    onSeek(Math.min(time, duration))
  }

  // Start dragging clip
  const handleClipMouseDown = (e, clip, trackId) => {
    e.stopPropagation()
    e.preventDefault()
    
    const rect = e.currentTarget.getBoundingClientRect()
    const offset = e.clientX - rect.left
    
    // Check if resizing (within 6px of edge)
    if (offset < 6) {
      resizingRef.current = { ...clip, trackId }
      resizeEdgeRef.current = 'left'
    } else if (rect.width - offset < 6) {
      resizingRef.current = { ...clip, trackId }
      resizeEdgeRef.current = 'right'
    } else {
      draggingRef.current = { ...clip, trackId }
      dragOffsetRef.current = offset
      onSelectClip(clip)
    }
  }

  // Handle mouse move for drag/resize - reads from refs, not stale closure
  const handleMouseMove = useCallback((e) => {
    if (!timelineRef.current) return
    
    const rect = timelineRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    
    const draggingClip = draggingRef.current
    const resizingClip = resizingRef.current
    const resizeEdge = resizeEdgeRef.current
    const dragOffset = dragOffsetRef.current
    
    if (draggingClip) {
      const newStart = pixelsToTime(x - dragOffset)
      const clipDuration = draggingClip.end - draggingClip.start
      
      onUpdateTracks(prev => prev.map(track => {
        if (track.id !== draggingClip.trackId) return track
        
        return {
          ...track,
          clips: track.clips.map(c => 
            c.id === draggingClip.id 
              ? { ...c, start: newStart, end: newStart + clipDuration }
              : c
          )
        }
      }))
    } else if (resizingClip && resizeEdge) {
      const time = pixelsToTime(x)
      
      onUpdateTracks(prev => prev.map(track => {
        if (track.id !== resizingClip.trackId) return track
        
        return {
          ...track,
          clips: track.clips.map(c => {
            if (c.id !== resizingClip.id) return c
            
            if (resizeEdge === 'left') {
              return { ...c, start: Math.min(time, c.end - 0.1) }
            } else {
              return { ...c, end: Math.max(time, c.start + 0.1) }
            }
          })
        }
      }))
    }
  }, [onUpdateTracks, pixelsPerSecond])

  // Stop dragging
  const handleMouseUp = () => {
    draggingRef.current = null
    resizingRef.current = null
    resizeEdgeRef.current = null
  }

  // Generate time ruler markers
  const generateRulerMarkers = () => {
    const markers = []
    const interval = 5 // Every 5 seconds
    for (let i = 0; i <= duration; i += interval) {
      markers.push(
        <span key={i} style={{ 
          position: 'absolute', 
          left: `${50 + i * pixelsPerSecond}px`,
          transform: 'translateX(-50%)'
        }}>
          {Math.floor(i / 60).toString().padStart(2, '0')}:
          {(i % 60).toString().padStart(2, '0')}
        </span>
      )
    }
    return markers
  }

  return (
    <div className="timeline-container" ref={timelineRef}>
      {/* Time Ruler */}
      <div 
        className="timeline-ruler"
        onClick={handleTimelineClick}
      >
        {generateRulerMarkers()}
        
        {/* In/Out markers */}
        <div style={{
          position: 'absolute',
          left: `${timeToPixels(inPoint)}px`,
          top: 0,
          width: '2px',
          height: '100%',
          background: '#10b981',
          pointerEvents: 'none'
        }} />
        <div style={{
          position: 'absolute',
          left: `${timeToPixels(outPoint)}px`,
          top: 0,
          width: '2px',
          height: '100%',
          background: '#ef4444',
          pointerEvents: 'none'
        }} />
        
        {/* In/Out labels */}
        <div style={{
          position: 'absolute',
          left: `${timeToPixels(inPoint)}px`,
          top: '2px',
          transform: 'translateX(-50%)',
          fontSize: '9px',
          color: '#10b981',
          fontWeight: 'bold'
        }}>
          IN
        </div>
        <div style={{
          position: 'absolute',
          left: `${timeToPixels(outPoint)}px`,
          top: '2px',
          transform: 'translateX(-50%)',
          fontSize: '9px',
          color: '#ef4444',
          fontWeight: 'bold'
        }}>
          OUT
        </div>
      </div>
      
      {/* Tracks */}
      <div 
        className="timeline-tracks"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {tracks.map(track => (
          <div key={track.id} className="track">
            <div className="track-label">{track.label}</div>
            <div className="track-content">
              {/* Clips */}
              {track.clips.map(clip => (
                <div
                  key={clip.id}
                  className={`clip ${track.type} ${selectedClip?.id === clip.id ? 'selected' : ''}`}
                  style={{
                    left: `${timeToPixels(clip.start)}px`,
                    width: `${(clip.end - clip.start) * pixelsPerSecond}px`
                  }}
                  onMouseDown={(e) => handleClipMouseDown(e, clip, track.id)}
                >
                  {/* Resize handles */}
                  <div className="clip-handle left" />
                  <div className="clip-handle right" />
                  
                  {/* Clip content */}
                  <span style={{ 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis', 
                    whiteSpace: 'nowrap',
                    fontSize: '10px'
                  }}>
                    {clip.name}
                  </span>
                  
                  {/* Waveform visualization for audio - pre-computed to avoid re-render loops */}
                  {track.type === 'audio' && (
                    <div style={{
                      position: 'absolute',
                      bottom: '2px',
                      left: '2px',
                      right: '2px',
                      height: '12px',
                      background: 'rgba(255,255,255,0.3)',
                      borderRadius: '2px',
                      overflow: 'hidden'
                    }}>
                      {/* Pre-computed waveform bars based on clip id */}
                      {Array.from({ length: 20 }).map((_, i) => {
                        // Use deterministic height based on clip id and index
                        const seed = (clip.id + i) % 100
                        const height = Math.max(20, (seed * 137.5) % 100)
                        return (
                          <div key={i} style={{
                            position: 'absolute',
                            left: `${i * 5}%`,
                            bottom: 0,
                            width: '2px',
                            height: `${height}%`,
                            background: 'rgba(255,255,255,0.6)'
                          }} />
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        
        {/* Playhead */}
        <div 
          className="playhead"
          style={{ left: `${timeToPixels(currentTime)}px` }}
        />
      </div>
      
      {/* Drag ghost element */}
      {draggingClip && (
        <div style={{
          position: 'fixed',
          left: draggingClip.start,
          top: draggingClip.y,
          width: (draggingClip.end - draggingClip.start) * pixelsPerSecond,
          height: '32px',
          background: 'rgba(59, 130, 246, 0.5)',
          border: '2px solid #3b82f6',
          borderRadius: '4px',
          pointerEvents: 'none',
          zIndex: 1000,
          display: 'none' // Hidden by default, would follow mouse
        }} />
      )}
    </div>
  )
}

export default Timeline
