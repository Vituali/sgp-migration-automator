import React from "react";

interface SharedQueuePanelProps {
  titleLabel: string;
  queue: string[];
  queueIndex: number;
  queueStatuses: Record<string, string>;
  queueTabAssignments: Record<number, string>;
  showQueueStatus: boolean;
  setShowQueueStatus: (val: boolean) => void;
  setShowQueueModal: (val: boolean) => void;
  handleClearQueue: () => void;
  handleNextInQueue: () => void;
  onPlayQueueItem: (id: string) => void;
  queueLogins?: Record<string, string>;
}

export const SharedQueuePanel: React.FC<SharedQueuePanelProps> = ({
  titleLabel,
  queue,
  queueIndex,
  queueStatuses,
  queueTabAssignments,
  showQueueStatus,
  setShowQueueStatus,
  setShowQueueModal,
  handleClearQueue,
  handleNextInQueue,
  onPlayQueueItem,
  queueLogins,
}) => {
  return (
    <div className="sgp-queue-section animate-fade">
      <div className="sgp-queue-header">
        <label className="sgp-queue-label">{titleLabel}</label>
        {queue && queue.length > 0 && (
          <span className="sgp-queue-counter">
            {queueIndex + 1} / {queue.length}
          </span>
        )}
      </div>

      {!queue || queue.length === 0 ? (
        <button
          onClick={() => setShowQueueModal(true)}
          className="sgp-btn sgp-btn-secondary sgp-btn-mini-full"
        >
          📥 Importar Lista de Clientes
        </button>
      ) : (
        <div className="sgp-flex-col-gap-6">
          <div className="sgp-flex-row-gap-4">
            <button
              onClick={() => {
                const currentId = queue[queueIndex];
                if (currentId) {
                  onPlayQueueItem(currentId);
                }
              }}
              className="sgp-btn sgp-btn-primary sgp-btn-queue-action"
              title="Recarregar/Iniciar o cliente selecionado na fila"
              style={{
                flex: 2,
                fontSize: "0.75rem",
                padding: "6px",
                fontWeight: "bold",
              }}
            >
              ▶️ Atual: {queue[queueIndex]}
            </button>
            <button
              onClick={handleNextInQueue}
              className="sgp-btn sgp-btn-success sgp-btn-queue-action"
              title="Pular para o próximo da fila"
              disabled={queueIndex + 1 >= queue.length}
              style={{ flex: 1.5, fontSize: "0.75rem", padding: "6px" }}
            >
              ⏭️ Próximo
            </button>
            <button
              onClick={handleClearQueue}
              className="sgp-btn sgp-btn-error sgp-btn-queue-action"
              style={{ flex: 1, fontSize: "0.75rem", padding: "6px" }}
              title="Limpar Fila"
            >
              🗑️
            </button>
            <button
              onClick={() => setShowQueueStatus(!showQueueStatus)}
              className={`sgp-btn ${showQueueStatus ? "sgp-btn-primary" : "sgp-btn-secondary"} sgp-btn-queue-action`}
              style={{ flex: 1, fontSize: "0.75rem", padding: "6px" }}
              title="Ver status da fila"
            >
              📊
            </button>
          </div>

          {showQueueStatus && (
            <div className="sgp-queue-status-list">
              {queue.map((qId, idx) => {
                const rawSt = queueStatuses ? queueStatuses[qId] : undefined;
                const st = typeof rawSt === "string" ? rawSt : "";
                const isBeingProcessedByAnyTab =
                  queueTabAssignments && typeof queueTabAssignments === "object"
                    ? Object.values(queueTabAssignments).includes(qId)
                    : false;

                let color = "var(--sgp-text-muted)";
                let icon = "⏳";

                if (isBeingProcessedByAnyTab && !st) {
                  color = "var(--sgp-accent)";
                  icon = "▶️";
                } else if (
                  idx === queueIndex &&
                  !st &&
                  !isBeingProcessedByAnyTab
                ) {
                  color = "var(--sgp-accent)";
                  icon = "▶️";
                } else if (
                  st === "concluido full" ||
                  st === "concluido" ||
                  st === "já lançado"
                ) {
                  color = "#a6e3a1";
                  icon = "✅";
                } else if (st.includes("concluido .35")) {
                  color = "#f9e2af";
                  icon = "⚠️";
                } else if (
                  st.includes("offline") ||
                  st.includes("migrado") ||
                  st.includes("pulo")
                ) {
                  color = "#f38ba8";
                  icon = "❌";
                }

                return (
                  <div
                    key={`${qId}-${idx}`}
                    className="sgp-queue-item-row"
                    onClick={() => onPlayQueueItem(qId)}
                    style={{
                      color: color,
                      borderBottom:
                        idx < queue.length - 1
                          ? "1px dashed rgba(255,255,255,0.05)"
                          : "none",
                      cursor: "pointer",
                    }}
                    title="Clique para iniciar/continuar a migração deste contrato"
                  >
                    <span className="sgp-queue-item-name">
                      {icon} {qId}{" "}
                      {queueLogins?.[qId] ? `(${queueLogins[qId]})` : ""}
                    </span>
                    <span className="sgp-queue-item-status">
                      {st ||
                        (isBeingProcessedByAnyTab || idx === queueIndex
                          ? "em andamento"
                          : "")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
