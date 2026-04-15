import React from 'react';
import type { MigrationData } from '../../types/migration';

interface DataPreviewProps {
  data: Partial<MigrationData>;
}

const DataPreview: React.FC<DataPreviewProps> = ({ data }) => {
  const rows = [
    { label: 'Login', value: data.loginOriginal },
    { label: 'Serial ONU', value: data.serial },
    { label: 'OLT', value: data.oltNome },
    { label: 'PON', value: data.ponLabel },
    { label: 'Template', value: data.templateNome },
    { label: 'Wi-Fi 2.4', value: data.wifiSsid },
    { label: 'Wi-Fi 5', value: data.wifiSsid5 },
  ].filter(r => r.value);

  return (
    <div className="sgp-card">
      <div className="sgp-card-title">Dados Coletados</div>
      {rows.map((row, idx) => (
        <div key={idx} className="sgp-data-row">
          <span className="sgp-data-label">{row.label}:</span>
          <span className="sgp-data-value">{row.value}</span>
        </div>
      ))}
    </div>
  );
};

export default DataPreview;
