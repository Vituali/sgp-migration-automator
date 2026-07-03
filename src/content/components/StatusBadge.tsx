import { memo } from "react";
import { Icon } from "../../lib/Icon";

interface StatusBadgeProps {
  status: "pending" | "running" | "done" | "error" | "manual";
}

const StatusBadge = memo<StatusBadgeProps>(({ status }) => {
  const getIcon = () => {
    switch (status) {
      case "done":
        return <Icon name="✅" />;
      case "error":
        return <Icon name="❌" />;
      case "running":
        return <Icon name="⏳" />;
      case "manual":
        return <Icon name="👤" />;
      default:
        return <Icon name="⚪" />;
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
});

export default StatusBadge;
