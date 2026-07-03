import { memo } from "react";
import type { StepId } from "../../types/migration";
import StatusBadge from "./StatusBadge";

interface StepItem {
  id: StepId;
  label: string;
}

interface StepListProps {
  steps: StepItem[];
  completedSteps: StepId[];
  currentStepId?: StepId;
  onToggleStep?: (id: StepId) => void;
}

const StepList = memo<StepListProps>(
  ({ steps, completedSteps, currentStepId, onToggleStep }) => {
    return (
      <ul className="sgp-step-list">
        {steps.map((step) => {
          const isDone = (completedSteps || []).includes(step.id);
          const isRunning = currentStepId === step.id;
          const status = isDone ? "done" : isRunning ? "running" : "pending";

          return (
            <li
              key={step.id}
              className={`sgp-step-item ${status === "running" ? "active" : ""} ${status === "done" ? "completed" : ""}`}
              onClick={() => onToggleStep?.(step.id)}
              title="Clique para alternar status manualmente"
            >
              <StatusBadge status={status} />
              <div className="sgp-step-label">{step.label}</div>
            </li>
          );
        })}
      </ul>
    );
  }
);

export default StepList;
