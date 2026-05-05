import React from "react";

interface SidebarQueueProps {
  showQueueModal: boolean;
  setShowQueueModal: (val: boolean) => void;
  queueInput: string;
  setQueueInput: (val: string) => void;
  handleStartQueue: () => void;
}

export const SidebarQueue: React.FC<SidebarQueueProps> = ({
  showQueueModal,
  setShowQueueModal,
  queueInput,
  setQueueInput,
  handleStartQueue
}) => {
  if (!showQueueModal) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.8)',
      zIndex: 20000000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20
    }}>
      <div className="sgp-card animate-scale" style={{ width: '100%', maxWidth: 300, border: '1px solid var(--sgp-accent)', background: '#1e1e2e' }}>
        <div className="sgp-card-title">IMPORTAR FILA</div>
        <p style={{ fontSize: '0.75rem', marginBottom: 12, opacity: 0.8 }}>
          Cole os IDs dos contratos abaixo (um por linha ou separados por vírgula):
        </p>
        <textarea
          value={queueInput}
          onChange={(e) => setQueueInput(e.target.value)}
          placeholder="Ex: 12568, 12702, 13054..."
          style={{
            width: '100%',
            height: 120,
            background: 'rgba(0,0,0,0.3)',
            border: '1px solid rgba(137, 180, 250, 0.3)',
            borderRadius: 6,
            padding: 8,
            color: '#fff',
            fontSize: '0.85rem',
            marginBottom: 12,
            resize: 'none',
            outline: 'none'
          }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={handleStartQueue} className="sgp-btn sgp-btn-primary" style={{ flex: 1 }}>
            🚀 Iniciar
          </button>
          <button onClick={() => setShowQueueModal(false)} className="sgp-btn sgp-btn-secondary" style={{ flex: 1 }}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
