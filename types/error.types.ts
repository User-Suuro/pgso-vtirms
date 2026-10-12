export interface DbConnectionStatus {
  isConnected: boolean;
  error?: string;
  host: string;
  port: number;
  database: string;
  user: string;
  latencyMs?: number;
  timestamp: string;
}
