import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Upload, Video, Trash2, Play, Download, Eye, Zap, Loader } from 'lucide-react';
import VRViewer from './VRViewer';

const Dashboard = () => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedVRVideo, setSelectedVRVideo] = useState(null);
  const [vrProcessingStatus, setVrProcessingStatus] = useState({});
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    try {
      const response = await axios.get('/api/videos');
      setVideos(response.data);
    } catch (error) {
      setError('Failed to load videos');
    } finally {
      setLoading(false);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const handleFileUpload = async (file) => {
    if (!file.type.startsWith('video/')) {
      setError('Please select a video file');
      return;
    }

    if (file.size > 100 * 1024 * 1024) { // 100MB limit
      setError('File size must be less than 100MB');
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setSuccess('Video uploaded successfully!');
      fetchVideos();
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      setError(error.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (videoId) => {
    if (!window.confirm('Are you sure you want to delete this video?')) {
      return;
    }

    try {
      await axios.delete(`/api/videos/${videoId}`);
      setSuccess('Video deleted successfully!');
      fetchVideos();
    } catch (error) {
      setError('Failed to delete video');
    }
  };

  const convertToVR = async (videoId) => {
    try {
      setVrProcessingStatus(prev => ({ ...prev, [videoId]: { status: 'starting', progress: 0 } }));
      
      const response = await axios.post(`/api/videos/${videoId}/convert-vr`);
      setSuccess('180° VR conversion started! This may take a few minutes.');
      
      // Poll for status updates
      const pollStatus = async () => {
        try {
          const statusResponse = await axios.get(`/api/videos/${videoId}/vr-status`);
          const status = statusResponse.data;
          
          setVrProcessingStatus(prev => ({
            ...prev,
            [videoId]: {
              status: status.processingStatus,
              progress: status.realTimeStatus?.progress || 0,
              message: status.realTimeStatus?.message || ''
            }
          }));
          
          if (status.processingStatus === 'processing') {
            setTimeout(pollStatus, 2000); // Poll every 2 seconds
          } else if (status.processingStatus === 'completed') {
            setSuccess('180° VR conversion completed! You can now view in VR mode.');
            fetchVideos(); // Refresh video list
          } else if (status.processingStatus === 'failed') {
            setError('VR conversion failed. Please try again.');
          }
        } catch (error) {
          console.error('Error polling VR status:', error);
        }
      };
      
      setTimeout(pollStatus, 1000); // Start polling after 1 second
      
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to start VR conversion');
    }
  };

  const openVRViewer = (video) => {
    if (video.vr_processed && video.vr_file_path) {
      const vrFilename = video.vr_file_path.split('/').pop();
      setSelectedVRVideo(`http://localhost:5000/api/vr/${vrFilename}`);
    } else {
      setError('This video has not been converted to 180° VR yet. Please convert it first.');
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div>
      {selectedVRVideo && (
        <VRViewer
          vrVideoPath={selectedVRVideo}
          onClose={() => setSelectedVRVideo(null)}
          isVRMode={true}
          vrType="180"
        />
      )}
      
      <div className="card">
        <h1 style={{ 
          fontSize: '32px', 
          fontWeight: '700', 
          color: '#333',
          marginBottom: '1rem',
          textAlign: 'center'
        }}>
          🥽 180° VR Experience Platform
        </h1>
        <p style={{ 
          color: '#6c757d', 
          textAlign: 'center',
          marginBottom: '2rem',
          fontSize: '16px'
        }}>
          Upload videos and transform them into immersive 180° VR experiences
        </p>

        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            {success}
          </div>
        )}

        <div
          className={`upload-area ${dragActive ? 'dragover' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileInput}
            style={{ display: 'none' }}
          />
          
          <div style={{ fontSize: '48px', marginBottom: '1rem' }}>
            {uploading ? (
              <div className="spinner" style={{ width: '48px', height: '48px', borderWidth: '4px' }}></div>
            ) : (
              <Upload size={48} color="#667eea" />
            )}
          </div>
          
          <h3 style={{ 
            fontSize: '20px', 
            fontWeight: '600', 
            color: '#333',
            marginBottom: '0.5rem'
          }}>
            {uploading ? 'Uploading...' : 'Drop your video here'}
          </h3>
          
          <p style={{ color: '#6c757d', marginBottom: '1rem' }}>
            or click to browse files
          </p>
          
          <p style={{ 
            fontSize: '14px', 
            color: '#999',
            margin: 0
          }}>
            Supports MP4, AVI, MOV, WMV, FLV, WebM (Max 100MB)
          </p>
        </div>
      </div>

      {videos.length > 0 ? (
        <div className="card">
          <h2 style={{ 
            fontSize: '24px', 
            fontWeight: '600', 
            color: '#333',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <Video size={24} />
            Your Videos ({videos.length})
          </h2>
          
          <div className="video-grid">
            {videos.map((video) => (
              <div key={video.id} className="video-card">
                <div className="video-thumbnail">
                  <Play size={48} color="#667eea" />
                </div>
                <div className="video-info">
                  <h3 className="video-title">
                    {video.original_name}
                  </h3>
                  <div className="video-meta">
                    <div>Size: {formatFileSize(video.file_size)}</div>
                    <div>Uploaded: {formatDate(video.uploaded_at)}</div>
                  </div>
                  {/* VR Status Indicator */}
                  {video.vr_processed && (
                    <div style={{
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: 'white',
                      padding: '4px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '600',
                      marginBottom: '0.5rem',
                      display: 'inline-block'
                    }}>
                      🥽 180° VR Ready
                    </div>
                  )}
                  
                  {vrProcessingStatus[video.id] && (
                    <div style={{
                      background: '#f8f9fa',
                      border: '1px solid #dee2e6',
                      borderRadius: '8px',
                      padding: '8px',
                      marginBottom: '0.5rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <Loader size={16} className="spinner" />
                        <span style={{ fontSize: '12px', fontWeight: '600' }}>
                          Converting to 180° VR... {vrProcessingStatus[video.id].progress}%
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#6c757d' }}>
                        {vrProcessingStatus[video.id].message}
                      </div>
                    </div>
                  )}

                  <div style={{ 
                    display: 'flex', 
                    gap: '4px',
                    marginTop: '1rem',
                    flexWrap: 'wrap'
                  }}>
                    <a
                      href={`http://localhost:5000${video.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn"
                      style={{ 
                        flex: 1, 
                        textAlign: 'center',
                        textDecoration: 'none',
                        fontSize: '12px',
                        padding: '6px 12px',
                        minWidth: '60px'
                      }}
                    >
                      <Play size={14} />
                      Play
                    </a>
                    
                    {video.vr_processed ? (
                      <button
                        onClick={() => openVRViewer(video)}
                        className="btn"
                        style={{ 
                          flex: 1,
                          fontSize: '12px',
                          padding: '6px 12px',
                          minWidth: '60px',
                          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                        }}
                      >
                        <Eye size={14} />
                        180° VR
                      </button>
                    ) : (
                      <button
                        onClick={() => convertToVR(video.id)}
                        className="btn"
                        style={{ 
                          flex: 1,
                          fontSize: '12px',
                          padding: '6px 12px',
                          minWidth: '60px',
                          background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                        }}
                        disabled={vrProcessingStatus[video.id]?.status === 'processing'}
                      >
                        <Zap size={14} />
                        Convert 180° VR
                      </button>
                    )}
                    
                    <a
                      href={`http://localhost:5000${video.url}`}
                      download={video.original_name}
                      className="btn btn-secondary"
                      style={{ 
                        flex: 1,
                        textAlign: 'center',
                        textDecoration: 'none',
                        fontSize: '12px',
                        padding: '6px 12px',
                        minWidth: '60px'
                      }}
                    >
                      <Download size={14} />
                      Download
                    </a>
                    
                    <button
                      onClick={() => handleDelete(video.id)}
                      className="btn btn-danger"
                      style={{ 
                        fontSize: '12px',
                        padding: '6px 8px',
                        minWidth: '40px'
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '64px', marginBottom: '1rem', opacity: 0.5 }}>
            📹
          </div>
          <h3 style={{ 
            fontSize: '20px', 
            fontWeight: '600', 
            color: '#6c757d',
            marginBottom: '0.5rem'
          }}>
            No videos yet
          </h3>
          <p style={{ color: '#999' }}>
            Upload your first video to get started
          </p>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
