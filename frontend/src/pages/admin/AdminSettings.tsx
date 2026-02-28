import React from 'react';
import { Settings as SettingsIcon, Shield, Bell, Database, Globe, Lock, Save } from 'lucide-react';

export const AdminSettings: React.FC = () => {
  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
          Paramètres <span className="text-violet-600">Système</span> ⚙
        </h1>
        <p className="text-slate-500 font-medium">Configuration globale de la plateforme AuditPlatform.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-2">
          <button className="w-full flex items-center gap-3 px-6 py-4 bg-violet-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-violet-100 transition-all">
            <Shield className="w-5 h-5" />
            Sécurité & Accès
          </button>
          <button className="w-full flex items-center gap-3 px-6 py-4 bg-white border border-slate-100 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all">
            <Bell className="w-5 h-5" />
            Notifications
          </button>
          <button className="w-full flex items-center gap-3 px-6 py-4 bg-white border border-slate-100 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all">
            <Database className="w-5 h-5" />
            Base de Données
          </button>
          <button className="w-full flex items-center gap-3 px-6 py-4 bg-white border border-slate-100 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all">
            <Globe className="w-5 h-5" />
            Régional & Langues
          </button>
        </div>

        <div className="md:col-span-2 space-y-8">
          <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm space-y-8">
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-violet-600" />
                Politique de Sécurité
              </h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div>
                    <div className="text-sm font-bold text-slate-800">Authentification à deux facteurs (2FA)</div>
                    <div className="text-xs text-slate-400">Exiger le 2FA pour tous les administrateurs.</div>
                  </div>
                  <div className="w-12 h-6 bg-violet-600 rounded-full relative cursor-pointer">
                    <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full" />
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div>
                    <div className="text-sm font-bold text-slate-800">Expiration des sessions</div>
                    <div className="text-xs text-slate-400">Déconnecter automatiquement après 2h d'inactivité.</div>
                  </div>
                  <select className="bg-white border border-slate-200 rounded-lg px-3 py-1 text-xs font-bold outline-none">
                    <option>1 heure</option>
                    <option selected>2 heures</option>
                    <option>4 heures</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-6 pt-8 border-t border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <SettingsIcon className="w-5 h-5 text-violet-600" />
                Configuration IA
              </h3>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Modèle Gemini par défaut</label>
                  <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-violet-500 transition-all">
                    <option>gemini-3.1-pro-preview</option>
                    <option>gemini-3-flash-preview</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Seuil de confiance IA (%)</label>
                  <input type="range" className="w-full accent-violet-600" min="50" max="95" defaultValue="80" />
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 font-mono">
                    <span>50%</span>
                    <span>80%</span>
                    <span>95%</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button className="px-8 py-3 bg-violet-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-violet-100 hover:bg-violet-700 transition-all flex items-center gap-2">
                <Save className="w-4 h-4" />
                Enregistrer les modifications
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
