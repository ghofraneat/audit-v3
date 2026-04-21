import React from 'react';
import { RouteProp, useRoute } from '@react-navigation/native';
import PlaceholderScreen from '../shared/PlaceholderScreen';

export type AuditeurStackParamList = {
  Checklist: { auditId?: string };
};

type R = RouteProp<AuditeurStackParamList, 'Checklist'>;

export default function ChecklistScreen() {
  const route = useRoute<R>();
  const id = route.params?.auditId;
  return (
    <PlaceholderScreen
      title="Checklist d'audit"
      subtitle={
        id
          ? `Audit #${id} — même flux que le web (/auditeur/audit/:id/checklist).`
          : 'Sélectionnez un audit depuis Mes Audits.'
      }
    />
  );
}