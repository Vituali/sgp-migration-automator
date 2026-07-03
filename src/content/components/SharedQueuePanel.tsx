import { memo } from "react";
import { Icon } from "../../lib/Icon";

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

export const SharedQueuePanel = memo<SharedQueuePanelProps>(
  ({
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
              {queueIndex >= queue.length
                ? "Fim"
                : `${queueIndex + 1} / ${queue.length}`}
            </span>
          )}
        </div>

        {!queue || queue.length === 0 ? (
          <button
            onClick={() => setShowQueueModal(true)}
            className="sgp-btn sgp-btn-secondary sgp-btn-mini-full"
          >
            <Icon name="📥" /> Importar Lista de Clientes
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
                className="sgp-btn sgp-btn-primary sgp-btn-queue-action sgp-text-bold"
                title="Recarregar/Iniciar o cliente selecionado na fila"
                style={{ flex: 2 }}
              >
                <Icon name="▶️" /> Atual: {queue[queueIndex]}
              </button>
              <button
                onClick={handleNextInQueue}
                className="sgp-btn sgp-btn-success sgp-btn-queue-action"
                title="Pular para o próximo da fila"
                disabled={queueIndex + 1 >= queue.length}
                style={{ flex: 1.5 }}
              >
                <Icon name="⏭️" /> Próximo
              </button>
              <button
                onClick={handleClearQueue}
                className="sgp-btn sgp-btn-error sgp-btn-queue-action sgp-flex-1"
                title="Limpar Fila"
              >
                <Icon name="🗑️" />
              </button>
              <button
                onClick={() => setShowQueueStatus(!showQueueStatus)}
                className={`sgp-btn ${showQueueStatus ? "sgp-btn-primary" : "sgp-btn-secondary"} sgp-btn-queue-action sgp-flex-1`}
                title="Ver status da fila"
              >
                <Icon name="📊" />
              </button>
            </div>

            {showQueueStatus && (
              <div className="sgp-queue-status-list">
                {queue.map((qId, idx) => {
                  const rawSt = queueStatuses ? queueStatuses[qId] : undefined;
                  const st = typeof rawSt === "string" ? rawSt : "";
                  const isBeingProcessedByAnyTab =
                    queueTabAssignments &&
                    typeof queueTabAssignments === "object"
                      ? Object.values(queueTabAssignments).includes(qId)
                      : false;

                  let color = "var(--sgp-text-muted)";
                  let icon = <Icon name="⏳" />;

                  if (isBeingProcessedByAnyTab && !st) {
                    color = "var(--sgp-accent)";
                    icon = <Icon name="▶️" />;
                  } else if (
                    idx === queueIndex &&
                    !st &&
                    !isBeingProcessedByAnyTab
                  ) {
                    color = "var(--sgp-accent)";
                    icon = <Icon name="▶️" />;
                  } else if (st === "já lançado") {
                    color = "var(--sgp-accent)";
                    icon = <Icon name="📋" />;
                  } else if (st === "concluido full" || st === "concluido") {
                    color = "var(--sgp-success)";
                    icon = <Icon name="✅" />;
                  } else if (st.includes("concluido .35")) {
                    color = "var(--sgp-warning)";
                    icon = <Icon name="⚠️" />;
                  } else if (
                    st.includes("offline") ||
                    st.includes("migrado") ||
                    st.includes("pulo")
                  ) {
                    color = "var(--sgp-error)";
                    icon = <Icon name="❌" />;
                  }

                  return (
                    <div
                      key={`${qId}-${idx}`}
                      className="sgp-queue-item-row sgp-cursor-pointer"
                      onClick={() => onPlayQueueItem(qId)}
                      style={{
                        color: color,
                        borderBottom:
                          idx < queue.length - 1
                            ? "1px dashed rgba(255,255,255,0.05)"
                            : "none",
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
  }
);
