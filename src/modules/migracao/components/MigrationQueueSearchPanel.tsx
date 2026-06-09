import React from 'react';
import { ContractSearch, SharedQueuePanel } from '../../../content/components';

interface MigrationQueueSearchPanelProps {
  isDestino: boolean;
  queue: string[];
  queueIndex: number;
  queueStatuses: Record<string, string>;
  queueTabAssignments: Record<number, string>;
  showQueueStatus: boolean;
  setShowQueueStatus: (val: boolean) => void;
  setShowQueueModal: (val: boolean) => void;
  handleClearQueue: () => void;
  handleNextInQueue: () => void;
  onPlayQueueItem: (currentId: string) => Promise<void>;
}

export const MigrationQueueSearchPanel: React.FC<MigrationQueueSearchPanelProps> = ({
  isDestino,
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
}) => {
  return (
    <>
      {isDestino ? (
        <div className="sgp-card sgp-card-waiting-start animate-fade" style={{ borderColor: 'var(--sgp-error, #f38ba8)' }}>
          <div className="sgp-card-title sgp-card-waiting-title" style={{ color: 'var(--sgp-error, #f38ba8)' }}>⚠️ MÓDULO DE MIGRAÇÃO</div>
          <p className="sgp-card-waiting-desc" style={{ marginBottom: 0 }}>
            Você está no servidor de destino <b>SGP .53</b>. <br /><br />
            Para iniciar o fluxo de uma nova migração, por favor acesse o servidor de origem <b>SGP .35</b>, entre no <b>contrato de internet</b> do cliente e inicie a migração por lá.
          </p>
        </div>
      ) : (
        <div className="sgp-card sgp-card-waiting-start animate-fade">
          {(!queue || queue.length === 0) ? (
            <>
              <div className="sgp-card-title sgp-card-waiting-title">🛰️ AGUARDANDO INÍCIO</div>
              <p className="sgp-card-waiting-desc">
                Para começar, <b>pesquise o cliente</b> no SGP .35, entre no <b>contrato de internet</b> dele e clique no botão <b>Iniciar Migração</b> que aparecerá logo abaixo.
              </p>
            </>
          ) : (
            <div style={{ marginBottom: '16px', fontSize: '0.75rem', color: 'var(--sgp-text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontWeight: 'bold', color: 'var(--sgp-accent)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>🤖 MODO FILA EM LOTE ATIVO</span>
              <span>Selecione um cliente na fila abaixo para iniciar. A busca rápida abaixo serve como fallback manual.</span>
            </div>
          )}

          <div className="sgp-mt-12">
            <ContractSearch />
          </div>

          <SharedQueuePanel
            titleLabel="FILA DE MIGRAÇÃO EM LOTE"
            queue={queue}
            queueIndex={queueIndex}
            queueStatuses={queueStatuses}
            queueTabAssignments={queueTabAssignments}
            showQueueStatus={showQueueStatus}
            setShowQueueStatus={setShowQueueStatus}
            setShowQueueModal={setShowQueueModal}
            handleClearQueue={handleClearQueue}
            handleNextInQueue={handleNextInQueue}
            onPlayQueueItem={onPlayQueueItem}
          />
        </div>
      )}
    </>
  );
};
