import React, { useRef, useEffect, useState } from 'react';
import { X, Play, Pause, Volume2, VolumeX, Maximize, RotateCcw } from 'lucide-react';

const VRViewer = ({ vrVideoPath, onClose, isVRMode = false, vrType = '180' }) => {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [vrSupported, setVrSupported] = useState(false);
  const [vrSession, setVrSession] = useState(null);

  useEffect(() => {
    // Check WebXR support
    if ('xr' in navigator) {
      navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
        setVrSupported(supported);
      });
    }

    // Handle fullscreen changes
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
    }
  };

  const toggleFullscreen = async () => {
    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    }
  };

  const enterVR = async () => {
    if (!vrSupported || !('xr' in navigator)) {
      alert('VR not supported on this device');
      return;
    }

    try {
      const session = await navigator.xr.requestSession('immersive-vr');
      setVrSession(session);
      
      // Set up VR rendering
      const gl = containerRef.current.getContext('webgl2');
      const xrRefSpace = await session.requestReferenceSpace('local');
      
      // Start VR session
      session.updateRenderState({
        baseLayer: new XRWebGLLayer(session, gl)
      });
      
      // VR render loop
      const renderLoop = (time, frame) => {
        const pose = frame.getViewerPose(xrRefSpace);
        if (pose) {
          // Render VR scene here
          // This would integrate with Three.js for proper VR rendering
        }
        session.requestAnimationFrame(renderLoop);
      };
      
      session.requestAnimationFrame(renderLoop);
      
      session.addEventListener('end', () => {
        setVrSession(null);
      });
      
    } catch (error) {
      console.error('Failed to enter VR:', error);
      alert('Failed to enter VR mode');
    }
  };

  const resetView = () => {
    if (videoRef.current) {
      // Reset video rotation/position for VR
      videoRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)';
    }
  };

  return (
    <div className="vr-viewer-overlay">
      <div 
        ref={containerRef}
        className={`vr-container ${isVRMode ? 'vr-mode' : ''}`}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: '#000',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* VR Video Element */}
        <div className="vr-video-wrapper" style={{ flex: 1, position: 'relative' }}>
          <video
            ref={videoRef}
            src={vrVideoPath}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              cursor: 'grab',
              transform: vrType === '180' ? 'scale(1.2)' : 'scale(1)', // Scale for 180° VR
              transformOrigin: 'center center'
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={() => {
              if (videoRef.current) {
                videoRef.current.volume = volume;
              }
            }}
          />
          
          {/* VR Controls Overlay */}
          <div className="vr-controls" style={{
            position: 'absolute',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '10px',
            background: 'rgba(0, 0, 0, 0.7)',
            padding: '10px 20px',
            borderRadius: '25px',
            alignItems: 'center'
          }}>
            <button
              onClick={togglePlay}
              style={{
                background: 'none',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                padding: '8px'
              }}
            >
              {isPlaying ? <Pause size={24} /> : <Play size={24} />}
            </button>
            
            <button
              onClick={toggleMute}
              style={{
                background: 'none',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                padding: '8px'
              }}
            >
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={handleVolumeChange}
              style={{
                width: '80px',
                margin: '0 10px'
              }}
            />
            
            <button
              onClick={resetView}
              style={{
                background: 'none',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                padding: '8px'
              }}
              title="Reset View"
            >
              <RotateCcw size={20} />
            </button>
            
            <button
              onClick={toggleFullscreen}
              style={{
                background: 'none',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                padding: '8px'
              }}
            >
              <Maximize size={20} />
            </button>
            
            {vrSupported && (
              <button
                onClick={enterVR}
                style={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  border: 'none',
                  color: 'white',
                  cursor: 'pointer',
                  padding: '8px 16px',
                  borderRadius: '20px',
                  fontWeight: '600'
                }}
              >
                🥽 Enter {vrType}° VR
              </button>
            )}
          </div>
        </div>
        
        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'rgba(0, 0, 0, 0.7)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            padding: '10px',
            borderRadius: '50%',
            zIndex: 1001
          }}
        >
          <X size={24} />
        </button>
        
        {/* VR Instructions */}
        {isVRMode && (
          <div style={{
            position: 'absolute',
            top: '20px',
            left: '20px',
            background: 'rgba(0, 0, 0, 0.8)',
            color: 'white',
            padding: '15px',
            borderRadius: '10px',
            maxWidth: '300px'
          }}>
            <h4>{vrType}° VR Controls:</h4>
            <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
              <li>Look around to explore the {vrType}° view</li>
              <li>Use mouse to drag and look around</li>
              <li>Click and drag to rotate the view</li>
              <li>Use VR headset for full immersion</li>
              {vrType === '180' && (
                <li>180° VR provides front-facing immersive experience</li>
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default VRViewer;
