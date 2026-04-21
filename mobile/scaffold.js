//scaffold.js
const fs = require('fs');
const path = require('path');

const files = [
  'src/api/auth.api.ts',
  'src/api/planification.api.ts',
  'src/api/audit.api.ts',
  'src/api/notifications.api.ts',
  'src/api/dashboard.api.ts',
  'src/store/theme.store.ts',
  'src/screens/auditeur/ActionsScreen.tsx',
  'src/screens/auditeur/CommentairesScreen.tsx',
  'src/screens/manager/PlanificationScreen.tsx',
  'src/components/shared/AppHeader.tsx',
  'src/components/shared/KpiCard.tsx',
  'src/components/shared/StatusBadge.tsx',
  'src/components/shared/ScoreGauge.tsx',
  'src/components/shared/OfflineBanner.tsx',
  'src/components/shared/NotifBell.tsx',
  'src/components/audit/CritereRow.tsx',
  'src/components/audit/SSHConsole.tsx',
  'src/components/audit/PhotoCapture.tsx',
  'src/components/audit/ActionCard.tsx',
  'src/components/heatmap/MachineGrid.tsx',
  'src/hooks/useOffline.ts',
  'src/hooks/useNotifications.ts',
  'src/hooks/useBiometrics.ts'
];

files.forEach(f => {
  const dir = path.dirname(f);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  if (!fs.existsSync(f)) {
    let content = `// Stub for ${path.basename(f)}\n\n`;
    if (f.endsWith('.tsx')) {
      content += `import React from 'react';\nimport { View, Text } from 'react-native';\n\nexport default function ${path.basename(f, '.tsx')}() {\n  return (\n    <View><Text>${path.basename(f, '.tsx')}</Text></View>\n  );\n}\n`;
    } else if (f.includes('api')) {
      content += `import api from './index';\n\nexport const fetch${path.basename(f, '.api.ts')} = async () => {\n  return await api.get('/${path.basename(f, '.api.ts')}');\n};\n`;
    } else if (f.includes('store')) {
      content += `import { create } from 'zustand';\n\nexport const use${path.basename(f, '.store.ts').charAt(0).toUpperCase() + path.basename(f, '.store.ts').slice(1)}Store = create((set) => ({}));\n`;
    } else if (f.includes('hooks')) {
      content += `export const ${path.basename(f, '.ts')} = () => {\n  // hook logic\n};\n`;
    }
    fs.writeFileSync(f, content);
  }
});

console.log("Scaffolding complete.");
