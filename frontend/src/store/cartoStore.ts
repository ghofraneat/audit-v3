import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Equipment {
  id: string;
  name: string;
  status: 'OK' | 'ALERTE' | 'MAINTENANCE';
}

export interface Line {
  id: string;
  name: string;
  equipments: Equipment[];
  status: 'ACTIF' | 'ALERTE' | 'MAINTENANCE';
  score: number;
}

export interface Zone {
  id: string;
  name: string;
  coords: [number, number];
  lines: Line[];
}

interface CartoState {
  zones: Zone[];
  addZone: (zone: Zone) => void;
  deleteZone: (id: string) => void;
  addLine: (zoneId: string, line: Line) => void;
  deleteLine: (zoneId: string, lineId: string) => void;
  addEquipment: (zoneId: string, lineId: string, equipment: Equipment) => void;
  deleteEquipment: (zoneId: string, lineId: string, equipmentId: string) => void;
}

const initialZones: Zone[] = [
  {
    id: 'cms02avs',
    name: 'CMS 02 AVS',
    coords: [36.8065, 10.1815],
    lines: [
      {
        id: '7',
        name: 'Ligne 7',
        status: 'ACTIF',
        score: 85,
        equipments: [
          { id: '7-1', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '7-2', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '7-3', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '7-4', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '7-5', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '7-6', name: 'Banc wifi ciduit', status: 'OK' },
        ]
      },
      {
        id: '8',
        name: 'Ligne 8',
        status: 'ACTIF',
        score: 78,
        equipments: [
          { id: '8-1', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '8-2', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '8-3', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '8-4', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '8-5', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '8-6', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '8-7', name: 'Banc wifi ciduit', status: 'OK' },
        ]
      },
      {
        id: '9',
        name: 'Ligne 9',
        status: 'ACTIF',
        score: 92,
        equipments: [
          { id: '9-1', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '9-2', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '9-3', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '9-4', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '9-5', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '9-6', name: 'Banc wifi ciduit', status: 'OK' },
        ]
      },
      {
        id: '10',
        name: 'Ligne 10',
        status: 'ACTIF',
        score: 88,
        equipments: [
          { id: '10-1', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '10-2', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '10-3', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '10-4', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '10-5', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '10-6', name: 'Banc wifi ciduit', status: 'OK' },
        ]
      },
      {
        id: '11',
        name: 'Ligne 11',
        status: 'ACTIF',
        score: 82,
        equipments: [
          { id: '11-1', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '11-2', name: 'Banc Audio_Vidéo', status: 'OK' },
          { id: '11-3', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '11-4', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '11-5', name: 'Banc wifi ciduit', status: 'OK' },
          { id: '11-6', name: 'Banc wifi ciduit', status: 'OK' },
        ]
      }
    ]
  },
  {
    id: 'integrationavs',
    name: 'Integration AVS',
    coords: [36.8080, 10.1830],
    lines: [
      {
        id: '1',
        name: 'Ligne 1',
        status: 'ACTIF',
        score: 90,
        equipments: [
          { id: '1-1', name: 'Téléchargement', status: 'OK' },
          { id: '1-2', name: 'BPO', status: 'OK' },
          { id: '1-3', name: 'BPO', status: 'OK' },
          { id: '1-4', name: 'Banc NFT', status: 'OK' },
          { id: '1-5', name: 'FSOS', status: 'OK' },
          { id: '1-6', name: 'Banc Etancheité', status: 'OK' },
          { id: '1-7', name: 'Banc Etancheité', status: 'OK' },
          { id: '1-8', name: 'Banc Etancheité', status: 'OK' },
          { id: '1-9', name: 'Banc Accoustique', status: 'OK' },
          { id: '1-10', name: 'Banc Accoustique', status: 'OK' },
          { id: '1-11', name: 'Banc Accoustique', status: 'OK' },
          { id: '1-12', name: 'Banc Accoustique', status: 'OK' },
        ]
      },
      {
        id: '2',
        name: 'Ligne 2',
        status: 'ACTIF',
        score: 84,
        equipments: [
          { id: '2-1', name: 'Téléchargement', status: 'OK' },
          { id: '2-2', name: 'BPO', status: 'OK' },
          { id: '2-3', name: 'BPO', status: 'OK' },
          { id: '2-4', name: 'Banc Etancheité', status: 'OK' },
          { id: '2-5', name: 'Banc NFT', status: 'OK' },
          { id: '2-6', name: 'FSOS', status: 'OK' },
        ]
      },
      {
        id: '3',
        name: 'Ligne 3',
        status: 'ACTIF',
        score: 87,
        equipments: [
          { id: '3-1', name: 'Téléchargement', status: 'OK' },
          { id: '3-2', name: 'BPO', status: 'OK' },
          { id: '3-3', name: 'BPO', status: 'OK' },
          { id: '3-4', name: 'FSOS', status: 'OK' },
          { id: '3-5', name: 'Banc Accoustique', status: 'OK' },
          { id: '3-6', name: 'Banc Accoustique', status: 'OK' },
          { id: '3-7', name: 'Banc Accoustique', status: 'OK' },
          { id: '3-8', name: 'Banc Accoustique', status: 'OK' },
        ]
      },
      {
        id: '4',
        name: 'Ligne 4',
        status: 'ACTIF',
        score: 81,
        equipments: [
          { id: '4-1', name: 'Téléchargement', status: 'OK' },
          { id: '4-2', name: 'BPO', status: 'OK' },
          { id: '4-3', name: 'BPO', status: 'OK' },
          { id: '4-4', name: 'FSOS', status: 'OK' },
        ]
      },
      {
        id: '5',
        name: 'Ligne 5',
        status: 'ACTIF',
        score: 79,
        equipments: [
          { id: '5-1', name: 'Téléchargement', status: 'OK' },
          { id: '5-2', name: 'BPO', status: 'OK' },
          { id: '5-3', name: 'BPO', status: 'OK' },
          { id: '5-4', name: 'FSOS', status: 'OK' },
        ]
      }
    ]
  }
];

export const useCartoStore = create<CartoState>()(
  persist(
    (set) => ({
      zones: initialZones,
      addZone: (zone) => set((state) => ({ zones: [...state.zones, zone] })),
      deleteZone: (id) => set((state) => ({ zones: state.zones.filter((z) => z.id !== id) })),
      addLine: (zoneId, line) => set((state) => ({
        zones: state.zones.map((z) => z.id === zoneId ? { ...z, lines: [...z.lines, line] } : z)
      })),
      deleteLine: (zoneId, lineId) => set((state) => ({
        zones: state.zones.map((z) => z.id === zoneId ? { ...z, lines: z.lines.filter((l) => l.id !== lineId) } : z)
      })),
      addEquipment: (zoneId, lineId, equipment) => set((state) => ({
        zones: state.zones.map((z) => z.id === zoneId ? {
          ...z,
          lines: z.lines.map((l) => l.id === lineId ? { ...l, equipments: [...l.equipments, equipment] } : l)
        } : z)
      })),
      deleteEquipment: (zoneId, lineId, equipmentId) => set((state) => ({
        zones: state.zones.map((z) => z.id === zoneId ? {
          ...z,
          lines: z.lines.map((l) => l.id === lineId ? { ...l, equipments: l.equipments.filter((e) => e.id !== equipmentId) } : l)
        } : z)
      })),
    }),
    {
      name: 'carto-storage',
    }
  )
);


