import React from 'react';

const Navigation = ({ activeTab, onTabChange }) => {
  const tabs = [
    { id: 'image', label: '📁 Image Analysis', icon: '🖼️' },
    { id: 'video', label: '🎥 Live Video', icon: '📹' }
  ];

  return (
    <nav className="navigation" style={{
      display: 'flex',
      gap: '8px',
      marginBottom: '24px',
      borderBottom: '2px solid #e9ecef',
      paddingBottom: '16px'
    }}>
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
          style={{
            padding: '12px 24px',
            border: 'none',
            borderRadius: '8px',
            background: activeTab === tab.id ? '#007bff' : '#f8f9fa',
            color: activeTab === tab.id ? 'white' : '#495057',
            cursor: 'pointer',
            fontSize: '16px',
            fontWeight: activeTab === tab.id ? 'bold' : 'normal',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
          onMouseEnter={(e) => {
            if (activeTab !== tab.id) {
              e.target.style.background = '#e9ecef';
            }
          }}
          onMouseLeave={(e) => {
            if (activeTab !== tab.id) {
              e.target.style.background = '#f8f9fa';
            }
          }}
        >
          <span>{tab.icon}</span>
          {tab.label}
        </button>
      ))}
    </nav>
  );
};

export default Navigation;
