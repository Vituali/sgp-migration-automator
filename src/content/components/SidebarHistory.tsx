import { memo } from "react";
import { type MigrationHistoryItem, storage } from "../../lib/storage";

interface SidebarHistoryProps {
  showHistory: boolean;
  history: MigrationHistoryItem[];
}

export const SidebarHistory = memo<SidebarHistoryProps>(
  ({ showHistory, history }) => {
    if (!showHistory) return null;

    return (
      <div className="sgp-history-container animate-fade">
        <div className="sgp-history-header">
          <span>Últimas 10 Migrações</span>
          <button type="button" onClick={() => storage.clearMigrationHistory()}>
            Limpar
          </button>
        </div>
        {history.length === 0 ? (
          <div className="sgp-history-empty">Nenhum registro ainda.</div>
        ) : (
          <div className="sgp-history-list">
            {history.map((item, id) => (
              <div key={id} className="sgp-history-item">
                <div className="sgp-history-item-main">
                  <span className="sgp-history-item-login">{item.login}</span>
                  <span className="sgp-history-item-time">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="sgp-history-item-name">{item.nome}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);
