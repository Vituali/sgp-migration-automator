import React from 'react';

interface MigrationReportCardProps {
  completedReportsCount?: number;
  handleCopyReport?: () => void;
  handleClearReports?: () => void;
}

export const MigrationReportCard: React.FC<MigrationReportCardProps> = ({
  completedReportsCount,
  handleCopyReport,
  handleClearReports,
}) => {
  if (!completedReportsCount || completedReportsCount <= 0) return null;

  return (
    <div className="sgp-card animate-fade" style={{ border: '1px solid var(--sgp-success)', background: 'rgba(166, 227, 161, 0.05)' }}>
      <div className="sgp-card-title" style={{ color: 'var(--sgp-success)', fontSize: '0.8rem', marginBottom: '8px' }}>
        📋 RELATÓRIO DE CONCLUÍDOS
      </div>
      <p style={{ fontSize: '0.75rem', color: 'var(--sgp-text-muted)', margin: '0 0 10px 0', lineHeight: '1.4' }}>
        Você possui <b>{completedReportsCount}</b> migrações concluídas para colar no Excel (Ctrl+V).
      </p>
      <div className="sgp-flex-col-gap-8">
        <button
          className="sgp-btn sgp-btn-success"
          onClick={handleCopyReport}
          style={{ fontSize: '0.75rem', padding: '6px' }}
        >
          📋 Copiar para Planilha (Ctrl+V)
        </button>
        <button
          className="sgp-btn sgp-btn-secondary"
          onClick={handleClearReports}
          style={{ fontSize: '0.7rem', padding: '4px', opacity: 0.7 }}
        >
          🗑️ Limpar Relatórios
        </button>
      </div>
    </div>
  );
};
