import React from 'react';
import { DataPreview, StepList } from '../../../content/components';
import { storage } from '../../../lib/storage';
import type { MigrationData, StepId } from '../../../types/migration';

interface MigrationActivePanelProps {
  data: MigrationData;
  screen: string;
  updateData: (updates: Partial<MigrationData>) => void;
  showDataPreview: boolean;
  isStepsVisible: boolean;
  setIsStepsVisible: (val: boolean) => void;
  steps: { id: StepId; label: string }[];
  currentStep: StepId | undefined;
  handleToggleStep: (stepId: StepId) => void;
}

export const MigrationActivePanel: React.FC<MigrationActivePanelProps> = ({
  data,
  screen,
  updateData,
  showDataPreview,
  isStepsVisible,
  setIsStepsVisible,
  steps,
  currentStep,
  handleToggleStep,
}) => {
  return (
    <>
      {data.status !== 'idle' && (
        <div className="sgp-card sgp-active-migration-card animate-fade">
          <div className="sgp-card-title">MIGRANDO AGORA:</div>
          <div className="sgp-flex-col-gap-4">
            <div className="sgp-flex-row-gap-8">
              <span className="sgp-active-login-val">
                {data.loginOriginal || '---'}
              </span>
            </div>
            <div className="sgp-active-name-sub">
              👤 {data.nomeCliente || 'Cliente s/ nome'}
            </div>
          </div>
        </div>
      )}

      {showDataPreview && data.status !== 'idle' &&
        !(screen === "origem_servico" && data.status === "collecting") &&
        screen !== 'destino_auth_onu' && (
          <div className="animate-fade sgp-mb-16">
            <DataPreview data={data} onUpdate={updateData} />
          </div>
        )}

      <>
        <div
          className="sgp-sidebar-section-header"
          onClick={() => {
            const next = !isStepsVisible;
            setIsStepsVisible(next);
            storage.setUiSettings({ isStepsVisible: next });
          }}
        >
          <span>ETAPAS DA MIGRAÇÃO</span>
          <span>{isStepsVisible ? '▼' : '▲'}</span>
        </div>

        {isStepsVisible && (
          <StepList steps={steps} completedSteps={data.completedSteps} currentStepId={currentStep} onToggleStep={handleToggleStep} />
        )}
      </>
    </>
  );
};
