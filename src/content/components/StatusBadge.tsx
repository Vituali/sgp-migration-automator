import React from "react";

interface StatusBadgeProps {
  status: "pending" | "running" | "done" | "error" | "manual";
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const getIcon = () => {
    switch (status) {
      case "done":
        return "✅";
      case "error":
        return "❌";
      case "running":
        return "⏳";
      case "manual":
        return "👤";
      default:
        return "⚪";
    }
  };

  const getLabel = () => {
    switch (status) {
      case "done":
        return "Concluido";
      case "error":
        return "Erro";
      case "running":
        return "Andamento";
      case "manual":
        return "Ação Manual";
      default:
        return "Pendente";
    }
  };

  return (
    <div className={`sgp-badge sgp-badge-${status}`}>
      <span className="sgp-step-status">{getIcon()}</span>
      <span className="sgp-badge-label">{getLabel()}</span>
    </div>
  );
};

export default StatusBadge;
