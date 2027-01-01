export interface UserSettings {
  impact_g_threshold: number;
  gyro_dps_threshold: number;
  countdown_seconds: number;
  enable_voice_alerts: boolean;
  enable_sms_alerts: boolean;
  enable_whatsapp_alerts: boolean;
  allow_real_emergency_calls: boolean;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'user' | 'admin';
  blood_group: string;
  medical_notes: string;
  is_blacklisted: boolean;
  strike_count: number;
  settings: UserSettings;
  last_login_at?: string | null;
  login_count?: number;
  created_at: string;
}

export interface Contact {
  id: number;
  user_id: number;
  name: string;
  phone: string;
  relationship: string;
  whatsapp_opt_in: boolean;
  priority: number;
  created_at: string;
}

export interface AlertItem {
  id: number;
  incident_id: string;
  recipient_name: string;
  recipient_phone: string;
  channel: 'voice' | 'sms' | 'whatsapp' | 'gsm';
  status: string;
  message_body: string;
  provider_sid: string;
  is_sandbox: boolean;
  created_at: string;
}

export interface AgentStep {
  agent: string;
  status: 'running' | 'completed';
  severity?: string;
  provider?: string;
  alerts_count?: number;
  detail: string;
  timestamp?: string;
}

export interface POILocation {
  name?: string;
  lat?: number;
  lon?: number;
  distance_km?: number;
  phone?: string;
}

export interface Incident {
  id: string;
  user_id: number;
  trigger_type: string;
  severity: 'Normal' | 'Suspicious' | 'Critical';
  status: 'verifying' | 'escalated' | 'dispatched' | 'resolved_real' | 'cancelled' | 'strike';
  latitude: number;
  longitude: number;
  address: string;
  nearest_hospital: POILocation;
  nearest_police: POILocation;
  eta_minutes: number;
  agent_log: AgentStep[];
  audio_distress_detected: boolean;
  alerts: AlertItem[];
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  steps?: string[];
  disclaimer?: string;
  topic?: string;
}
