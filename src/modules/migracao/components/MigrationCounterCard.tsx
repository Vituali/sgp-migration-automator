/**
 * 🔢 NEXUS SGP — MigrationCounterCard (MigrationCounterCard.tsx)
 *
 * Card de contador de migrações concluídas com controles de
 * incremento, decremento, histórico e reset.
 */

import React from 'react';
import type { MigrationHistoryItem } from '../../../lib/storage';
import { SidebarHistory } from '../../../content/components';

interface MigrationCounterCardProps {
  count: number;
  stats: { totalSeconds: number; count: number };
  showHistory: boolean;
  history: MigrationHistoryItem[];
  onDecrement: () => void;
  onIncrement: (recordInHistory: boolean) => void;
  onResetCount: () => void;
  onToggleHistory: () => void;
}

export const MigrationCounterCard: React.FC<MigrationCounterCardProps> = ({
  count,
  stats,
  showHistory,
  history,
  onDecrement,
  onIncrement,
  onResetCount,
  onToggleHistory,
}) => (
  <div className="sgp-counter-card animate-fade">
    <div className="sgp-counter-title">Migrações Concluídas</div>
    <div className="sgp-counter-main">
      <div className="sgp-counter-value">{count}</div>

      {stats.count > 0 && (
        <div className="sgp-stats-mini">
          <div className="sgp-stats-label">Tempo Médio</div>
          <div className="sgp-stats-value">
            {Math.floor((stats.totalSeconds / stats.count) / 60)}m{' '}
            {Math.floor((stats.totalSeconds / stats.count) % 60)}s
          </div>
        </div>
      )}
    </div>

    <div className="sgp-counter-controls">
      <button title="Reduzir" className="sgp-counter-btn sgp-counter-btn-minus" onClick={onDecrement}>−</button>
      <button title="Aumentar" className="sgp-counter-btn sgp-counter-btn-plus" onClick={() => onIncrement(true)}>+</button>
      <button title="Lista de Clientes" className={`sgp-counter-btn ${showHistory ? 'active' : ''}`} onClick={onToggleHistory}>📜</button>
      <button title="Zerar Tudo" className="sgp-counter-btn sgp-counter-btn-reset" onClick={onResetCount}>↺</button>
    </div>

    <SidebarHistory showHistory={showHistory} history={history} />
  </div>
);

export default MigrationCounterCard;
