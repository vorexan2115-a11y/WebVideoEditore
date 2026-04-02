import React, { useState } from 'react'

const Properties = ({ 
  selectedClip, 
  textOverlays, 
  onAddText, 
  onApplyEffect,
  onUpdateOverlays,
  activeEffect
}) => {
  const [activeTab, setActiveTab] = useState('effects')
  const [textSettings, setTextSettings] = useState({
    text: '',
    x: 100,
    y: 100,
    scale: 1,
    opacity: 1,
    color: '#ffffff',
    start: 0,
    end: 5
  })

  // Effect presets
  const effects = [
    { id: 'grayscale', name: 'Grayscale', icon: '◼️' },
    { id: 'sepia', name: 'Sepia', icon: '🟫' },
    { id: 'blur', name: 'Gaussian Blur', icon: '💧' },
    { id: 'brightness', name: 'Brightness', icon: '☀️' },
    { id: 'contrast', name: 'Contrast', icon: '◐' },
    { id: 'saturate', name: 'Saturation', icon: '🌈' },
    { id: 'invert', name: 'Invert', icon: '🔄' },
    { id: 'hue-rotate', name: 'Hue Rotate', icon: '🎨' }
  ]

  // Transitions
  const transitions = [
    { id: 'fade', name: 'Fade', icon: '⬜' },
    { id: 'slide-left', name: 'Slide Left', icon: '⬅️' },
    { id: 'slide-right', name: 'Slide Right', icon: '➡️' },
    { id: 'dissolve', name: 'Dissolve', icon: '🌫️' },
    { id: 'wipe', name: 'Wipe', icon: '📐' }
  ]

  // Handle text overlay add
  const handleAddText = () => {
    if (!textSettings.text.trim()) return
    
    onAddText(textSettings.text, {
      x: textSettings.x,
      y: textSettings.y,
      scale: textSettings.scale,
      opacity: textSettings.opacity,
      color: textSettings.color,
      start: textSettings.start,
      end: textSettings.end
    })
    
    // Reset text input
    setTextSettings(prev => ({ ...prev, text: '' }))
  }

  // Handle slider change
  const handleSliderChange = (key, value) => {
    setTextSettings(prev => ({ ...prev, [key]: parseFloat(value) }))
  }

  // Delete text overlay
  const deleteOverlay = (id) => {
    onUpdateOverlays(prev => prev.filter(o => o.id !== id))
  }

  return (
    <div className="panel properties-panel">
      {/* Tabs */}
      <div className="properties-tabs">
        <button 
          className={`tab ${activeTab === 'effects' ? 'active' : ''}`}
          onClick={() => setActiveTab('effects')}
        >
          Effects
        </button>
        <button 
          className={`tab ${activeTab === 'text' ? 'active' : ''}`}
          onClick={() => setActiveTab('text')}
        >
          Text
        </button>
        <button 
          className={`tab ${activeTab === 'transitions' ? 'active' : ''}`}
          onClick={() => setActiveTab('transitions')}
        >
          Transitions
        </button>
      </div>
      
      {/* Content */}
      <div className="properties-content">
        {/* Effects Tab */}
        {activeTab === 'effects' && (
          <>
            <div className="property-group">
              <div className="property-label">Video Filters</div>
              {effects.map(effect => (
                <button
                  key={effect.id}
                  className="effect-btn"
                  onClick={() => onApplyEffect(activeEffect === effect.id ? null : effect.id)}
                  style={{
                    borderColor: activeEffect === effect.id ? '#3b82f6' : undefined,
                    background: activeEffect === effect.id ? 'rgba(59, 130, 246, 0.2)' : undefined
                  }}
                >
                  <span className="icon">{effect.icon}</span>
                  {effect.name}
                </button>
              ))}
            </div>
            
            {selectedClip && (
              <div className="property-group">
                <div className="property-label">Clip Properties</div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
                  <div>Name: {selectedClip.name}</div>
                  <div>Duration: {(selectedClip.end - selectedClip.start).toFixed(2)}s</div>
                  <div>In: {selectedClip.inPoint?.toFixed(2)}s</div>
                  <div>Out: {selectedClip.outPoint?.toFixed(2)}s</div>
                </div>
                
                <div className="slider-container">
                  <span className="slider-value">Speed</span>
                  <input 
                    type="range" 
                    className="slider"
                    min="0.25" 
                    max="4" 
                    step="0.25" 
                    defaultValue="1"
                  />
                  <span className="slider-value">1x</span>
                </div>
                
                <div className="slider-container">
                  <span className="slider-value">Opacity</span>
                  <input 
                    type="range" 
                    className="slider"
                    min="0" 
                    max="1" 
                    step="0.01" 
                    defaultValue="1"
                  />
                  <span className="slider-value">100%</span>
                </div>
              </div>
            )}
          </>
        )}
        
        {/* Text Tab */}
        {activeTab === 'text' && (
          <>
            <div className="property-group">
              <div className="property-label">Add Text Overlay</div>
              <input
                type="text"
                placeholder="Enter text..."
                value={textSettings.text}
                onChange={(e) => setTextSettings(prev => ({ ...prev, text: e.target.value }))}
                style={{ marginBottom: '12px' }}
              />
              
              <div className="slider-container">
                <span className="slider-value">X</span>
                <input 
                  type="range" 
                  className="slider"
                  min="0" 
                  max="1920" 
                  value={textSettings.x}
                  onChange={(e) => handleSliderChange('x', e.target.value)}
                />
                <span className="slider-value">{textSettings.x}</span>
              </div>
              
              <div className="slider-container">
                <span className="slider-value">Y</span>
                <input 
                  type="range" 
                  className="slider"
                  min="0" 
                  max="1080" 
                  value={textSettings.y}
                  onChange={(e) => handleSliderChange('y', e.target.value)}
                />
                <span className="slider-value">{textSettings.y}</span>
              </div>
              
              <div className="slider-container">
                <span className="slider-value">Scale</span>
                <input 
                  type="range" 
                  className="slider"
                  min="0.1" 
                  max="5" 
                  step="0.1"
                  value={textSettings.scale}
                  onChange={(e) => handleSliderChange('scale', e.target.value)}
                />
                <span className="slider-value">{textSettings.scale.toFixed(1)}</span>
              </div>
              
              <div className="slider-container">
                <span className="slider-value">Opacity</span>
                <input 
                  type="range" 
                  className="slider"
                  min="0" 
                  max="1" 
                  step="0.01"
                  value={textSettings.opacity}
                  onChange={(e) => handleSliderChange('opacity', e.target.value)}
                />
                <span className="slider-value">{Math.round(textSettings.opacity * 100)}%</span>
              </div>
              
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <div style={{ flex: 1 }}>
                  <div className="property-label">Start (s)</div>
                  <input
                    type="number"
                    value={textSettings.start}
                    onChange={(e) => setTextSettings(prev => ({ ...prev, start: parseFloat(e.target.value) || 0 }))}
                    step="0.1"
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <div className="property-label">End (s)</div>
                  <input
                    type="number"
                    value={textSettings.end}
                    onChange={(e) => setTextSettings(prev => ({ ...prev, end: parseFloat(e.target.value) || 0 }))}
                    step="0.1"
                  />
                </div>
              </div>
              
              <div style={{ marginBottom: '12px' }}>
                <div className="property-label">Color</div>
                <input
                  type="color"
                  value={textSettings.color}
                  onChange={(e) => setTextSettings(prev => ({ ...prev, color: e.target.value }))}
                  style={{ width: '100%', height: '32px', padding: 0, border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                />
              </div>
              
              <button className="btn" onClick={handleAddText}>
                ➕ Add Text Layer
              </button>
            </div>
            
            {/* Active Overlays */}
            {textOverlays.length > 0 && (
              <div className="property-group">
                <div className="property-label">Active Text Layers ({textOverlays.length})</div>
                {textOverlays.map(overlay => (
                  <div 
                    key={overlay.id}
                    style={{
                      padding: '8px',
                      background: '#2d2d2d',
                      borderRadius: '4px',
                      marginBottom: '8px',
                      fontSize: '11px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#f1f5f9', fontWeight: 500 }}>{overlay.text}</span>
                      <button 
                        onClick={() => deleteOverlay(overlay.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#ef4444',
                          cursor: 'pointer',
                          fontSize: '14px'
                        }}
                        title="Delete"
                      >
                        🗑️
                      </button>
                    </div>
                    <div style={{ color: '#64748b', marginTop: '4px' }}>
                      {overlay.start.toFixed(1)}s - {overlay.end.toFixed(1)}s • 
                      Pos: ({overlay.x}, {overlay.y})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        
        {/* Transitions Tab */}
        {activeTab === 'transitions' && (
          <div className="property-group">
            <div className="property-label">Video Transitions</div>
            {transitions.map(transition => (
              <button
                key={transition.id}
                className="effect-btn"
                onClick={() => onApplyEffect(transition.id)}
              >
                <span className="icon">{transition.icon}</span>
                {transition.name}
              </button>
            ))}
            
            <div className="property-group" style={{ marginTop: '20px' }}>
              <div className="property-label">Transition Duration</div>
              <div className="slider-container">
                <input 
                  type="range" 
                  className="slider"
                  min="0.1" 
                  max="2" 
                  step="0.1" 
                  defaultValue="0.5"
                />
                <span className="slider-value">0.5s</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Properties
