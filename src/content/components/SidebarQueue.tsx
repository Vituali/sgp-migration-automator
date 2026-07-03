import { memo } from "react";
import { Icon } from "../../lib/Icon";

interface SidebarQueueProps {
  showQueueModal: boolean;
  setShowQueueModal: (val: boolean) => void;
  queueInput: string;
  setQueueInput: (val: string) => void;
  handleStartQueue: () => void;
}

export const SidebarQueue = memo<SidebarQueueProps>(
  ({
    showQueueModal,
    setShowQueueModal,
    queueInput,
    setQueueInput,
    handleStartQueue,
  }) => {
    if (!showQueueModal) return null;

    return (
      <div className="sgp-modal-overlay">
        <div className="sgp-card animate-scale sgp-modal-card">
          <div className="sgp-card-title">IMPORTAR FILA</div>
          <p className="sgp-modal-hint">
            Cole os IDs dos contratos abaixo (um por linha ou separados por
            vírgula):
          </p>
          <textarea
            value={queueInput}
            onChange={(e) => setQueueInput(e.target.value)}
            placeholder="Ex: 12568, 12702, 13054..."
            className="sgp-modal-textarea"
          />
          <div className="sgp-btn-row">
            <button
              onClick={handleStartQueue}
              className="sgp-btn sgp-btn-primary sgp-flex-1"
            >
              <Icon name="🚀" /> Iniciar
            </button>
            <button
              onClick={() => setShowQueueModal(false)}
              className="sgp-btn sgp-btn-secondary sgp-flex-1"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    );
  }
);
