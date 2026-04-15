import { useState, useEffect } from 'react'
import './App.css'
import { storage } from './lib/storage'
import type { UiSettings } from './lib/storage'

function App() {
  const [settings, setSettings] = useState<UiSettings>({ isStepsVisible: true, opacity: 0.95 })

  useEffect(() => {
    async function loadSettings() {
      const saved = await storage.getUiSettings()
      setSettings(saved)
    }
    loadSettings()
  }, [])

  const updateOpacity = (val: number) => {
    setSettings(prev => ({ ...prev, opacity: val }))
    storage.setUiSettings({ opacity: val })
  }

  const toggleSteps = () => {
    const next = !settings.isStepsVisible
    setSettings(prev => ({ ...prev, isStepsVisible: next }))
    storage.setUiSettings({ isStepsVisible: next })
  }

  return (
    <div className="popup-container">
      <div className="popup-header">
        <h1>Configurações Migração</h1>
      </div>

      <div className="setting-group">
        <span className="setting-label">Interface</span>
        <div className="setting-control" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.9rem' }}>Mostrar Etapas</span>
          <input 
            type="checkbox" 
            checked={settings.isStepsVisible} 
            onChange={toggleSteps} 
            style={{ width: 20, height: 20, cursor: 'pointer' }}
          />
        </div>
      </div>

      <div className="setting-group">
        <span className="setting-label">Opacidade da Sidebar</span>
        <div className="setting-control">
          <input 
            type="range" 
            min="0.3" 
            max="1" 
            step="0.05" 
            value={settings.opacity} 
            onChange={(e) => updateOpacity(parseFloat(e.target.value))} 
          />
          <div className="setting-info">
            <span>Transparente</span>
            <span>{Math.round(settings.opacity * 100)}%</span>
            <span>Sólido</span>
          </div>
        </div>
      </div>

      <div style={{ fontSize: '0.7rem', textAlign: 'center', color: 'var(--sgp-text-muted)', marginTop: 24 }}>
        SGP Migration Automator v1.0.0
      </div>
    </div>
  )
}

export default App
