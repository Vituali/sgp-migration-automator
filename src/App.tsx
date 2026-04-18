import { useState, useEffect } from 'react'
import './App.css'
import { storage } from './lib/storage'
import type { UiSettings } from './lib/storage'

function App() {
  const [settings, setSettings] = useState<UiSettings>({
    isStepsVisible: true,
    isStatusVisible: true,
    opacity: 0.95,
    isEnabled: true,
    isMasterEnabled: true,
    isFullyAutomatic: false,
    isDeveloperMode: false,
    isSimulationMode: false,
    showDataPreview: false
  })
  const [clickCount, setClickCount] = useState(0)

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

  const toggleStatus = () => {
    const next = !settings.isStatusVisible
    setSettings(prev => ({ ...prev, isStatusVisible: next }))
    storage.setUiSettings({ isStatusVisible: next })
  }

  const toggleMasterEnabled = () => {
    const next = !settings.isMasterEnabled
    setSettings(prev => ({ ...prev, isMasterEnabled: next }))
    storage.setUiSettings({ isMasterEnabled: next })
  }

  const toggleEnabled = () => {
    const next = !settings.isEnabled
    setSettings(prev => ({ ...prev, isEnabled: next }))
    storage.setUiSettings({ isEnabled: next })
  }

  const toggleFullyAutomatic = () => {
    const next = !settings.isFullyAutomatic
    setSettings(prev => ({ ...prev, isFullyAutomatic: next }))
    storage.setUiSettings({ isFullyAutomatic: next })
  }

  const toggleDataPreview = () => {
    const next = !settings.showDataPreview
    setSettings(prev => ({ ...prev, showDataPreview: next }))
    storage.setUiSettings({ showDataPreview: next })
  }

  const handleVersionClick = () => {
    const nextCount = clickCount + 1
    if (nextCount >= 10) {
      const nextDevMode = !settings.isDeveloperMode
      setSettings(prev => ({ ...prev, isDeveloperMode: nextDevMode }))
      storage.setUiSettings({ isDeveloperMode: nextDevMode })
      setClickCount(0)
    } else {
      setClickCount(nextCount)
    }
  }

  return (
    <div className="popup-container">
      <div className="popup-header">
        <h1>Configurações Migração</h1>
      </div>

      <div className="setting-group">
        <span className="setting-label">Geral</span>
        <div className={`setting-control master-control ${!settings.isMasterEnabled ? 'disabled' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '1rem', fontWeight: 'bold', color: settings.isMasterEnabled ? 'var(--sgp-accent)' : 'var(--sgp-text-muted)' }}>
                {settings.isMasterEnabled ? 'Extensão Ativa' : 'Extensão Desativada'}
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--sgp-text-muted)' }}>
                {settings.isMasterEnabled ? 'Sidebar e Automação disponíveis' : '100% oculto'}
              </span>
            </div>
            <label className="switch">
              <input type="checkbox" checked={settings.isMasterEnabled} onChange={toggleMasterEnabled} />
              <span className="slider"></span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--sgp-border)', paddingTop: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 'bold', color: settings.isEnabled ? 'var(--sgp-success)' : 'var(--sgp-error)' }}>
                {settings.isEnabled ? 'Automação Rodando' : 'Automação Parada'}
              </span>
              <span style={{ fontSize: '0.65rem', color: 'var(--sgp-text-muted)' }}>Cliques e preenchimento</span>
            </div>
            <label className="switch">
              <input type="checkbox" checked={settings.isEnabled} onChange={toggleEnabled} />
              <span className="slider"></span>
            </label>
          </div>
        </div>
      </div>

      <div className={`setting-group ${!settings.isMasterEnabled ? 'disabled-context' : ''}`}>
        <span className="setting-label">Interface</span>
        <div className="setting-control" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.9rem' }}>Mostrar Etapas</span>
            <input
              type="checkbox"
              checked={settings.isStepsVisible}
              onChange={toggleSteps}
              style={{ width: 20, height: 20, cursor: 'pointer' }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--sgp-border)', paddingTop: 12 }}>
            <span style={{ fontSize: '0.9rem' }}>Mostrar Status/Tela</span>
            <input
              type="checkbox"
              checked={settings.isStatusVisible}
              onChange={toggleStatus}
              style={{ width: 20, height: 20, cursor: 'pointer' }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--sgp-border)', paddingTop: 12 }}>
            <span style={{ fontSize: '0.9rem' }}>Mostrar Dados Coletados</span>
            <input
              type="checkbox"
              checked={settings.showDataPreview}
              onChange={toggleDataPreview}
              style={{ width: 20, height: 20, cursor: 'pointer' }}
            />
          </div>
        </div>
      </div>

      <div className={`setting-group ${!settings.isMasterEnabled ? 'disabled-context' : ''}`}>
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

      {settings.isDeveloperMode && (
        <div className={`setting-group advanced-only ${!settings.isMasterEnabled ? 'disabled-context' : ''}`}>
          <div className="setting-control" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: settings.isFullyAutomatic ? 'var(--sgp-error)' : 'var(--sgp-text-muted)' }}>
              Modo Putaria {settings.isFullyAutomatic ? '(ATIVADO)' : ''}
            </span>
            <label className="switch small">
              <input type="checkbox" checked={settings.isFullyAutomatic} onChange={toggleFullyAutomatic} />
              <span className="slider round"></span>
            </label>
          </div>
        </div>
      )}

      <div
        onClick={handleVersionClick}
        className="version-footer"
      >
        SGP Migration Automator v1.0.0 {settings.isDeveloperMode && "🛠️"}
      </div>
    </div>
  )
}

export default App
