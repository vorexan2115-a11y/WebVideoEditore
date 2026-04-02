import React, { useEffect, useRef, useCallback, memo } from 'react'

/**
 * Preview Component - Canvas-based video preview with effects
 * Fixed: useRef violation, canvas drawImage issues, memory leaks
 */
const Preview = memo(({ videoRef, currentTime, textOverlays, activeEffect, isSource }) => {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const rafRef = useRef(null)
  const lastFrameTime = useRef(0)
  
  useEffect(() => {
    const canvasEl = canvasRef.current
    if (!canvasEl || !videoRef.current) return
    
    const ctx = canvasEl.getContext('2d')
    const video = videoRef.current
    
    // Set canvas size to match video
    if (video.videoWidth && video.videoHeight) {
      canvasEl.width = video.videoWidth
      canvasEl.height = video.videoHeight
    }
    
    // Draw video frame
    ctx.drawImage(video, 0, 0, canvasEl.width, canvasEl.height)
    
    // Apply CSS filters for effects
    if (activeEffect && !isSource) {
      ctx.save()
      switch (activeEffect) {
        case 'grayscale':
          ctx.filter = 'grayscale(100%)'
          break
        case 'sepia':
          ctx.filter = 'sepia(100%)'
          break
        case 'blur':
          ctx.filter = 'blur(5px)'
          break
        case 'brightness':
          ctx.filter = 'brightness(150%)'
          break
        case 'contrast':
          ctx.filter = 'contrast(150%)'
          break
        case 'saturate':
          ctx.filter = 'saturate(200%)'
          break
        default:
          break
      }
      ctx.drawImage(canvasEl, 0, 0)
      ctx.filter = 'none'
      ctx.restore()
    }
    
    // Draw text overlays (only on Program monitor)
    if (!isSource) {
      textOverlays.forEach(overlay => {
        if (currentTime >= overlay.start && currentTime <= overlay.end) {
          ctx.save()
          ctx.font = `${30 * overlay.scale}px Arial, sans-serif`
          ctx.fillStyle = overlay.color
          ctx.globalAlpha = overlay.opacity
          ctx.shadowColor = 'rgba(0,0,0,0.5)'
          ctx.shadowBlur = 4
          ctx.shadowOffsetX = 2
          ctx.shadowOffsetY = 2
          
          // Draw text
          ctx.fillText(overlay.text, overlay.x, overlay.y)
          
          // Draw bounding box if selected
          const metrics = ctx.measureText(overlay.text)
          const height = 30 * overlay.scale
          ctx.strokeStyle = '#3b82f6'
          ctx.lineWidth = 2
          ctx.strokeRect(
            overlay.x - 4,
            overlay.y - height + 4,
            metrics.width + 8,
            height + 8
          )
          
          ctx.restore()
        }
      })
    }
    
    // Draw in/out point indicators
    if (isSource) {
      // Could add source-specific overlays here
    }
  }, [currentTime, textOverlays, activeEffect, isSource, videoRef])
  
  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      const canvasEl = canvasRef.current
      if (!canvasEl || !videoRef.current) return
      
      // Maintain aspect ratio
      const video = videoRef.current
      const container = canvasEl.parentElement
      if (!container) return
      
      const containerWidth = container.clientWidth
      const containerHeight = container.clientHeight
      const videoRatio = video.videoWidth / video.videoHeight
      const containerRatio = containerWidth / containerHeight
      
      let width, height
      if (videoRatio > containerRatio) {
        width = containerWidth
        height = containerWidth / videoRatio
      } else {
        height = containerHeight
        width = containerHeight * videoRatio
      }
      
      canvasEl.style.width = `${width}px`
      canvasEl.style.height = `${height}px`
    }
    
    window.addEventListener('resize', handleResize)
    handleResize()
    
    return () => window.removeEventListener('resize', handleResize)
  }, [videoRef])
  
  // Get video element safely
  const videoElement = videoRef?.current
  const hasVideo = videoElement && videoElement.videoWidth > 0
  
  if (!hasVideo) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        height: '100%',
        color: '#64748b',
        fontSize: '14px'
      }}>
        No video loaded
      </div>
    )
  }
  
  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        style={{
          maxWidth: '100%',
          maxHeight: '100%',
          objectFit: 'contain'
        }}
      />
    </div>
  )
})

Preview.displayName = 'Preview'

export default Preview
