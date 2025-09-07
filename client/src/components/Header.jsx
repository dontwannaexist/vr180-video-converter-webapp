import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogOut, User } from 'lucide-react';

const Header = () => {
  const { user, logout } = useAuth();

  return (
    <header className="header">
      <div className="container">
        <div className="header-content">
          <div className="logo">
            🎬 Video Platform
          </div>
          <nav className="nav">
            <span style={{ color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={16} />
              {user?.username}
            </span>
            <button
              onClick={logout}
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                color: 'white',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'background 0.3s ease'
              }}
              onMouseOver={(e) => e.target.style.background = 'rgba(255, 255, 255, 0.2)'}
              onMouseOut={(e) => e.target.style.background = 'rgba(255, 255, 255, 0.1)'}
            >
              <LogOut size={16} />
              Logout
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
