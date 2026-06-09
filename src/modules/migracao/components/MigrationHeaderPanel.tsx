import React from 'react';
import { storage, type MigrationHistoryItem, type WorkMode } from '../../../lib/storage';
import { SidebarHistory, WorkPace } from '../../../content/components';

interface MigrationHeaderPanelProps {
  setWorkMode: (mode: WorkMode) => void;
  status: string;
  count: number;
  stats: { totalSeconds: number; count: number };
  showHistory: boolean;
  setShowHistory: (val: boolean) => void;
  history: MigrationHistoryItem[];
  showWorkPace: boolean;
  handleDecrement: () => void;
  handleIncrement: (recordInHistory: boolean) => void;
  handleResetCount: () => void;
  screen: string;
}

export const MigrationHeaderPanel: React.FC<MigrationHeaderPanelProps> = ({
  setWorkMode,
  status,
  count,
  stats,
  showHistory,
  setShowHistory,
  history,
  showWorkPace,
  handleDecrement,
  handleIncrement,
  handleResetCount,
  screen,
}) => {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 12px 16px 12px' }}>
        <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--sgp-accent)', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}>
          🚀 Módulo: Migração
        </span>
        {status === 'idle' && (
          <button
            className="sgp-btn sgp-btn-secondary"
            style={{ padding: '4px 8px', fontSize: '0.65rem', width: 'auto', background: 'rgba(255,255,255,0.05)', opacity: 0.6 }}
            onClick={async () => {
              setWorkMode('menu');
              await storage.setUiSettings({ currentMode: 'menu' });
            }}
          >
            Mudar Módulo
          </button>
        )}
      </div>

      {screen !== 'destino_auth_onu' && (
        <div className="sgp-counter-card animate-fade">
          <div className="sgp-counter-title">Migrações Concluídas</div>
          <div className="sgp-counter-main">
            <div className="sgp-counter-value">{count}</div>

            {stats.count > 0 && (
              <div className="sgp-stats-mini">
                <div className="sgp-stats-label">Tempo Médio</div>
                <div className="sgp-stats-value">
                  {Math.floor((stats.totalSeconds / stats.count) / 60)}m {Math.floor((stats.totalSeconds / stats.count) % 60)}s
                </div>
              </div>
            )}
          </div>
          <div className="sgp-counter-controls">
            <button title="Reduzir" className="sgp-counter-btn sgp-counter-btn-minus" onClick={handleDecrement}>−</button>
            <button title="Aumentar" className="sgp-counter-btn sgp-counter-btn-plus" onClick={() => handleIncrement(true)}>+</button>
            <button title="Lista de Clientes" className={`sgp-counter-btn ${showHistory ? 'active' : ''}`} onClick={() => setShowHistory(!showHistory)}>📜</button>
            <button title="Zerar Tudo" className="sgp-counter-btn sgp-counter-btn-reset" onClick={handleResetCount}>↺</button>
          </div>

          <SidebarHistory showHistory={showHistory} history={history} />
        </div>
      )}

      {status === 'idle' && showWorkPace && (
        <WorkPace currentCount={count} />
      )}
    </>
  );
};
