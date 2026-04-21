import api from './index';

export function getApiRootUrl(): string {
  const base = String(api.defaults.baseURL ?? '').replace(/\/+$/, '');
  if (!base) return '';
  return base.endsWith('/api') ? base.slice(0, -4) : base;
}

export function toAbsoluteUploadUrl(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const root = getApiRootUrl();
  if (!root) return url;
  return `${root}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const dashboardApi = {
  adminStats: () => api.get('/dashboard/stats').then((r) => r.data),
  superviseurStats: () => api.get('/dashboard/superviseur/stats').then((r) => r.data),
};

export const missionsApi = {
  list: (params?: Record<string, string | number | undefined>) =>
    api.get('/missions', { params }).then((r) => r.data),
};

export const planificationApi = {
  calendrier: (year: number, month: number) =>
    api.get('/planification', { params: { year, month } }).then((r) => r.data),
};

export const trackerApi = {
  get: () => api.get('/tracker').then((r) => r.data),
};

export const cartographieApi = {
  get: () => api.get('/cartographie').then((r) => r.data),
};

export const rapportsApi = {
  list: () => api.get('/rapports/list').then((r) => r.data),
  stats: () => api.get('/rapports/stats').then((r) => r.data),
  auditsClotures: () => api.get('/rapports/audits-clotures').then((r) => r.data),
  detail: (id: number | string) => api.get(`/rapports/${id}`).then((r) => r.data),
};

export const equipesApi = {
  get: () => api.get('/equipes').then((r) => r.data),
};

export const politiquesApi = {
  results: () => api.get('/politiques/results').then((r) => r.data),
};

export const commentairesApi = {
  list: () => api.get('/commentaires').then((r) => r.data),
  // Récupérer les audits disponibles pour commentaire
  listAudits: () => api.get('/commentaires/audits').then((r) => r.data),
  // Créer un nouveau commentaire
  create: (payload: { audit_id: number; tag: string; texte: string }) => 
    api.post('/commentaires', payload).then((r) => r.data),
  delete: (id: number) => api.delete(`/commentaires/${id}`).then((r) => r.data),
};

export const profileApi = {
  me: () => api.get('/users/me').then((r) => r.data),
};

export const authApi = profileApi;

export const auditExecutionApi = {
  get: (planifId: string | number) => api.get(`/planification/${planifId}/execution`).then((r) => r.data),
  start: (planifId: string | number) => api.post(`/planification/${planifId}/lancer`).then((r) => r.data),
  saveCritere: (
    auditId: string | number,
    critereId: string | number,
    payload: { reponse: 'CONFORME' | 'NON_CONFORME' | 'NA'; commentaire?: string }
  ) => api.patch(`/planification/audit/${auditId}/critere/${critereId}`, payload).then((r) => r.data),
  addAction: (
    auditId: string | number,
    payload: { description: string; type?: 'CORRECTIVE' | 'PREVENTIVE'; responsable_id?: number | null; date_limite?: string | null; critere_ref?: string | null }
  ) => api.post(`/planification/audit/${auditId}/action`, payload).then((r) => r.data as { message?: string; actionId?: number }),
  cloturer: (auditId: string | number, payload?: { observations?: string }) =>
    api.post(`/planification/audit/${auditId}/cloturer`, payload ?? {}).then((r) => r.data),
};

export const sshApi = {
  runCritere: (
    auditId: string | number,
    critereId: string | number,
    payload?: { ssh_host?: string; ssh_user?: string; ssh_password?: string; ssh_key?: string; ssh_port?: number }
  ) => api.post(`/planification/audit/${auditId}/critere/${critereId}/ssh-run`, payload ?? {}).then((r) => r.data),
  runAll: (
    auditId: string | number,
    payload?: { ssh_host?: string; ssh_user?: string; ssh_password?: string; ssh_key?: string; ssh_port?: number }
  ) => api.post(`/planification/audit/${auditId}/ssh-run-all`, payload ?? {}).then((r) => r.data),
  sessions: (auditId: string | number) => api.get(`/planification/audit/${auditId}/ssh-sessions`).then((r) => r.data),
};

export const uploadApi = {
  uploadResultatPhotos: async (auditId: number, critereId: number, uris: string[]) => {
    const form = new FormData();
    uris.forEach((uri, idx) => {
      form.append('photos', {
        uri,
        type: 'image/jpeg',
        name: `photo_${Date.now()}_${idx}.jpg`,
      } as unknown as Blob);
    });
    return api
      .post(`/upload/audit/${auditId}/critere/${critereId}/photos`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  
  uploadActionPhotos: async (
    actionId: number, 
    uris: string[], 
    type: 'avant' | 'apres' = 'avant'
  ) => {
    const form = new FormData();
    form.append('photoType', type);
    uris.forEach((uri, idx) => {
      const filename = uri.split('/').pop() || `photo_${idx}.jpg`;
      const match = /\.(\w+)$/.exec(filename);
      const ext = match?.[1] || 'jpg';
      const prefix = type === 'avant' ? 'avant' : 'apres';
      const name = `${prefix}_${Date.now()}_${idx}.${ext}`;
      form.append('photos', {
        uri,
        type: `image/${ext === 'png' ? 'png' : 'jpeg'}`,
        name,
      } as unknown as Blob);
    });
    return api
      .post(`/upload/action/${actionId}/photos`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data as { urls?: string[]; message?: string });
  },
  
  deletePhoto: async (filename: string) => {
    await api.delete(`/upload/photo/${filename}`);
  },
};

export const chatbotApi = {
  history: () => api.get('/chatbot/history').then((r) => r.data),
  clear: () => api.delete('/chatbot/history').then((r) => r.data),
  sendMessage: (message: string) => api.post('/chatbot/message', { message }).then((r) => r.data),
};