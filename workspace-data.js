export const boxPositions = ({ rows = 9, columns = 9 } = {}) => Array.from({ length: rows * columns }, (_, index) =>
  String.fromCharCode(65 + Math.floor(index / columns)) + (index % columns + 1));
const positions = boxPositions();

// Fictional but realistic contents for the demo box, grouped by row the way labs tend to organize them.
const seedRows = [
  ['Cell line', '1 mL', ['HEK293T · P8', 'HeLa · P14', 'CHO-K1 · P6', 'Jurkat E6-1', 'A549 · P11', 'MCF-7 · P9', 'U2OS · P5', 'K562 · P12']],
  ['Plasmid', '50 µL', ['pUC19', 'pcDNA3.1-EGFP', 'pLKO.1-shScramble', 'psPAX2', 'pMD2.G', 'pET-28a-His6', 'pX330-Cas9', 'pGL3-Basic']],
  ['Antibody', '100 µL', ['Anti-GAPDH', 'Anti-β-actin', 'Anti-CD3 FITC', 'Anti-CD19 PE', 'Anti-HA tag', 'Anti-FLAG M2', 'Goat anti-mouse HRP', 'Anti-p53']],
  ['Primer', '100 µM', ['GAPDH fwd', 'GAPDH rev', 'ACTB fwd', 'ACTB rev', 'M13 fwd', 'M13 rev', 'T7 promoter', 'CMV fwd']],
  ['Reagent', '500 U', ['Taq polymerase', 'dNTP mix 10 mM', 'T4 DNA ligase', 'EcoRI-HF', 'BamHI-HF', 'Proteinase K', 'RNase A', 'SYBR Green mix']],
  ['Sample', '200 µL', ['Serum S101', 'Serum S102', 'Serum S103', 'Plasma P201', 'Plasma P202', 'Lysate L07', 'Lysate L08', 'RNA R15']],
  ['Sample', '200 µL', ['RNA R16', 'RNA R17', 'cDNA C31', 'cDNA C32', 'gDNA G04', 'gDNA G05', 'Medium M03', 'Medium M04']],
  ['Sample', '200 µL', ['Tissue T22', 'Tissue T23', 'Biopsy B09', 'Biopsy B10', 'Serum S104', 'Plasma P203', 'Lysate L09', 'RNA R18']],
  ['Reagent', '1 mL', ['DNase I', 'Trypsin-EDTA', 'Protease inhibitor', 'BSA 10%', 'DTT 1 M', 'PMSF 100 mM']],
];
const seedOwners = ['A. Patel', 'M. Chen', 'J. Okafor', 'S. Novak'];
const seedExpiry = { 'HeLa · P14': '2026-12-18', 'Taq polymerase': '2026-12-22', 'Anti-p53': '2026-12-29', 'DTT 1 M': '2026-12-12' };
const sampleSeed = seedRows.flatMap(([type, quantity, names], row) => names.map((name, column) => ({ type, quantity, name, row, column })))
  .map(({ type, quantity, name, row, column }, index) => ({
    id: 'REF-' + String(index + 1).padStart(3, '0'),
    name, type, owner: seedOwners[(row + column) % seedOwners.length], quantity,
    expiration: seedExpiry[name] ?? '', notes: '', reference: 'REF-SMP-' + String(index + 1).padStart(3, '0'),
    box: 'box', position: String.fromCharCode(65 + row) + (column + 1), created: '2026-04-04', modified: '2026-06-22',
  }));

export const seed = {
  nodes: [
    { id: 'freezer', parent: '', name: 'Research Freezer', type: 'Freezer', description: '−80 °C · Room 214' },
    { id: 'shelf', parent: 'freezer', name: 'Shelf 1', type: 'Shelf' },
    { id: 'rack', parent: 'shelf', name: 'Rack A', type: 'Rack' },
    { id: 'box', parent: 'rack', name: 'Reference Samples - Batch A', type: 'Box', created: '2026-04-01' },
    { id: 'reserve', parent: 'rack', name: 'Reserve Samples', type: 'Box', created: '2026-04-01' },
    ...Array.from({ length: 7 }, (_, index) => ({
      id: 'batch-' + index, parent: 'rack', name: 'Reference Samples - Batch ' + String.fromCharCode(66 + index),
      type: 'Box', created: '2026-04-01',
    })),
    ...['Reagent Panels', 'Assay Controls', 'Reference Material'].map((name, index) => ({
      id: 'shelf-' + index, parent: 'freezer', name, type: 'Shelf',
    })),
    ...['shelf', 'shelf-0', 'shelf-1', 'shelf-2'].flatMap((parent, index) =>
      ['A', 'B', 'C', 'D'].slice(index ? 0 : 1).map((letter) => ({
        id: parent + '-' + letter, parent, name: 'Rack ' + letter, type: 'Rack',
      }))),
  ],
  samples: sampleSeed,
  history: [],
};

// A new lab starts empty: no demo samples, orders, instruments, or documents.
export const emptyWorkspace = () => ({
  nodes: [], samples: [], archived: [], history: [], reports: [],
  stockData: { items: [], orders: [], spaces: [], units: [], categories: [], trackers: [] },
  equipment: { instruments: [], bookings: [], training: [], waitlist: [] },
  notebook: { folders: [], documents: [], protocols: [] },
});
