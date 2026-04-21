export type UserRole = 'ADMIN' | 'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  status: 'PENDING' | 'ACCEPTED' | 'REFUSED' | 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  lastLogin?: string;
}

export interface Audit {
  id: string;
  type: 'TECHNIQUE' | 'SECURITE' | 'SOCIAL' | 'INTERNE' | 'EXTERNE' | 'CERTIF';
  zone: string;
  line: string;
  equipment: string;
  auditorId: string;
  auditorName: string;
  date: string;
  status: 'PLANIFIE' | 'EN_COURS' | 'TERMINE' | 'ANNULE';
  score?: number;
  progress?: number;
}

export interface Action {
  id: string;
  auditId: string;
  description: string;
  type: 'CORRECTIVE' | 'PREVENTIVE';
  responsible: string;
  deadline: string;
  status: 'OUVERTE' | 'EN_COURS' | 'CLOTUREE';
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: string;
  criticality: 'FAIBLE' | 'MOYEN' | 'CRITIQUE';
  type: 'AUTO' | 'MANUEL';
}

export interface ChecklistResponse {
  itemId: string;
  value: 'C' | 'NC' | 'NA';
  comment?: string;
}


