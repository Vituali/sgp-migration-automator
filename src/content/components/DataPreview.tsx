import React from "react";
import type { MigrationData } from "../../types/migration";

interface DataPreviewProps {
  data: Partial<MigrationData>;
  onUpdate?: (updates: Partial<MigrationData>) => void;
}

const DataPreview: React.FC<DataPreviewProps> = ({ data, onUpdate }) => {
  const fields = [
    { key: "loginOriginal", label: "Login", value: data.loginOriginal },
    { key: "ip", label: "Endereço IP", value: data.ip },
    { key: "serial", label: "Serial ONU", value: data.serial, critical: true },
    { key: "oltNome", label: "OLT", value: data.oltNome },
    { key: "templateNome", label: "Template", value: data.templateNome },
    { key: "wifiSsid", label: "Wi-Fi 2.4", value: data.wifiSsid },
    { key: "wifiPassword", label: "Senha 2.4", value: data.wifiPassword },
    { key: "wifiChannel", label: "Canal 2.4", value: data.wifiChannel },
    { key: "wifiSsid5", label: "Wi-Fi 5", value: data.wifiSsid5 },
    { key: "wifiPassword5", label: "Senha 5.0", value: data.wifiPassword5 },
    { key: "wifiChannel5", label: "Canal 5.0", value: data.wifiChannel5 },
  ];

  const handleEdit = (key: string, label: string, currentValue: string) => {
    const newValue = prompt(`Editar ${label}:`, currentValue);
    if (newValue !== null && onUpdate) {
      onUpdate({ [key]: newValue });
    }
  };

  return (
    <div className="sgp-card">
      <div className="sgp-card-title">Dados Coletados</div>
      {fields.map((field, idx) => {
        const isMissing = !field.value;
        if (isMissing && !field.critical) return null;

        return (
          <div
            key={idx}
            className="sgp-data-row"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ flex: 1 }}>
              <span className="sgp-data-label">{field.label}:</span>
              <span
                className={`sgp-data-value ${isMissing ? "sgp-text-error" : ""}`}
              >
                {field.value || "---------"}
              </span>
            </div>
            <button
              onClick={() =>
                handleEdit(field.key, field.label, field.value || "")
              }
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                fontSize: "0.8rem",
                opacity: 0.6,
                padding: "4px",
              }}
              title="Editar"
            >
              ✏️
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default DataPreview;
