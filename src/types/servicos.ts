export interface ServicosData {
    contractId: string;
    servicesQueue: string[];
    activeService: string | null;
    status: 'idle' | 'running' | 'completed' | 'error';
    logs: string[];
    isServiceFormSubmitted: boolean;
    timestamp: number;
}
