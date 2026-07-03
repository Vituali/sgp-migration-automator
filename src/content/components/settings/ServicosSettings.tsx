import { useState } from "react";
import { Icon } from "../../../lib/Icon";

export const ServicosSettings: React.FC = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="setting-group sgp-mb-0">
      <div
        onClick={() => setExpanded((p) => !p)}
        className="sgp-settings-collapsible-header"
      >
        <span className="sgp-settings-label-small">
          <Icon name="🛠️" size={14} /> Serviços
        </span>
        <span
          className={`sgp-settings-collapsible-arrow${expanded ? " expanded" : ""}`}
        >
          <Icon name="▼" size={10} />
        </span>
      </div>
      {expanded && (
        <div className="setting-control animate-fade sgp-text-italic sgp-text-muted sgp-text-center sgp-text-xs sgp-settings-content">
          Sem opções disponíveis no momento.
        </div>
      )}
    </div>
  );
};
