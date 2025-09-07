import React from 'react';
import { Loader, CheckCircle, XCircle, Zap } from 'lucide-react';

const VRProcessingStatus = ({ status, progress, message, videoId }) => {
  const getStatusIcon = () => {
    switch (status) {
      case 'processing':
        return <Loader size={16} className="spinner" />;
      case 'completed':
        return <CheckCircle size={16} color="#28a745" />;
      case 'failed':
        return <XCircle size={16} color="#dc3545" />;
      case 'starting':
        return <Zap size={16} color="#ffc107" />;
      default:
        return null;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'processing':
        return '#007bff';
      case 'completed':
        return '#28a745';
      case 'failed':
        return '#dc3545';
      case 'starting':
        return '#ffc107';
      default:
        return '#6c757d';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'processing':
        return 'Converting to VR...';
      case 'completed':
        return 'VR Conversion Complete!';
      case 'failed':
        return 'VR Conversion Failed';
      case 'starting':
        return 'Starting VR Conversion...';
      default:
        return 'Unknown Status';
    }
  };

  if (!status || status === 'pending') {
    return null;
  }

  return (
    <div style={{
      background: '#f8f9fa',
      border: `2px solid ${getStatusColor()}`,
      borderRadius: '12px',
      padding: '12px',
      margin: '8px 0',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Progress Bar Background */}
      {status === 'processing' && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          height: '100%',
          width: `${progress}%`,
          background: `linear-gradient(90deg, ${getStatusColor()}20, ${getStatusColor()}40)`,
          transition: 'width 0.3s ease'
        }} />
      )}
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
        {getStatusIcon()}
        <span style={{ 
          fontSize: '14px', 
          fontWeight: '600',
          color: getStatusColor()
        }}>
          {getStatusText()}
        </span>
        {status === 'processing' && (
          <span style={{ 
            fontSize: '12px', 
            color: '#6c757d',
            marginLeft: 'auto'
          }}>
            {progress}%
          </span>
        )}
      </div>
      
      {message && (
        <div style={{ 
          fontSize: '12px', 
          color: '#6c757d',
          marginTop: '4px'
        }}>
          {message}
        </div>
      )}
      
      {status === 'processing' && (
        <div style={{
          width: '100%',
          height: '4px',
          background: '#e9ecef',
          borderRadius: '2px',
          marginTop: '8px',
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${progress}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${getStatusColor()}, ${getStatusColor()}80)`,
            transition: 'width 0.3s ease',
            borderRadius: '2px'
          }} />
        </div>
      )}
    </div>
  );
};

export default VRProcessingStatus;


