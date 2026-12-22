/**
 * The tick-box options shown to annotators: ICAP (anapatterns.org) patterns grouped at the
 * competent level, each with an optional finer AC code. Sources: Chan et al. 2015; Chan et al. 2022
 * (2021 classification tree); Andrade et al. 2024 (AC-30, AC-31, AC-XX).
 *
 * This is the one place to add, rename or reorder options. Changing ids breaks old answers, so add
 * new ids instead and bump CATALOG_VERSION.
 */

export const CATALOG_VERSION = 'icap-2024.1'

export type Compartment = 'nuclear' | 'cytoplasmic' | 'mitotic'

export const COMPARTMENTS: Array<{ id: Compartment; label: string; hint: string }> = [
  { id: 'nuclear', label: 'Nuclear', hint: 'Decides the ANA result.' },
  { id: 'cytoplasmic', label: 'Cytoplasmic', hint: 'Reported separately; cytoplasmic alone is ANA negative.' },
  { id: 'mitotic', label: 'Mitotic', hint: 'Judge on dividing cells only.' },
]

export interface PatternOption {
  code: string
  label: string
}

export interface PatternGroup {
  id: string
  compartment: Compartment
  label: string
  /** Short code label shown beside the name, e.g. "AC-4/5/31". */
  codes: string
  /** Finer choices. A group with one option has no finer pick. */
  options: PatternOption[]
  /** One-line description to help recognise the pattern. */
  hint: string
  /** "Other / unclassified": needs a short description. */
  other?: boolean
}

const g = (
  compartment: Compartment,
  id: string,
  label: string,
  codes: string,
  options: PatternOption[],
  hint: string,
  other = false,
): PatternGroup => ({ id, compartment, label, codes, options, hint, other })

/** Ordered by how often Indus sees them (8 Dec 2026 slides), then ICAP order. */
export const PATTERN_GROUPS: PatternGroup[] = [
  // Nuclear
  g('nuclear', 'n-homogeneous', 'Homogeneous', 'AC-1', [{ code: 'AC-1', label: 'Homogeneous' }],
    'Even, smooth staining of the whole nucleus; mitotic chromatin stained.'),
  g('nuclear', 'n-speckled', 'Speckled', 'AC-4/5/31', [
    { code: 'AC-4', label: 'Fine' },
    { code: 'AC-5', label: 'Large / coarse' },
    { code: 'AC-31', label: 'Myriad tiny dots' },
  ], 'Speckles across the nucleus; metaphase chromatin not stained.'),
  g('nuclear', 'n-nucleolar', 'Nucleolar', 'AC-8/9/10', [
    { code: 'AC-8', label: 'Homogeneous' },
    { code: 'AC-9', label: 'Clumpy' },
    { code: 'AC-10', label: 'Punctate' },
  ], 'Staining of the nucleoli.'),
  g('nuclear', 'n-centromere', 'Centromere', 'AC-3', [{ code: 'AC-3', label: 'Centromere' }],
    'Many discrete dots in interphase nuclei, lined up on the metaphase plate.'),
  g('nuclear', 'n-dfs', 'Dense fine speckled / metaphase stained', 'AC-2/30', [
    { code: 'AC-2', label: 'Dense fine speckled' },
    { code: 'AC-30', label: 'Fine speckled, metaphase stained' },
  ], 'Speckled nucleus with the metaphase plate stained.'),
  g('nuclear', 'n-dots', 'Nuclear dots', 'AC-6/7', [
    { code: 'AC-6', label: 'Multiple (6–20)' },
    { code: 'AC-7', label: 'Few (1–6)' },
  ], 'Distinct dots inside the nucleus.'),
  g('nuclear', 'n-envelope', 'Nuclear envelope', 'AC-11/12', [
    { code: 'AC-11', label: 'Smooth' },
    { code: 'AC-12', label: 'Punctate' },
  ], 'Staining of the nuclear rim.'),
  g('nuclear', 'n-pleomorphic', 'Pleomorphic', 'AC-13/14', [
    { code: 'AC-13', label: 'PCNA-like' },
    { code: 'AC-14', label: 'CENP-F-like' },
  ], 'Staining changes with the cell-cycle stage.'),
  g('nuclear', 'n-topo', 'Topo I-like', 'AC-29', [{ code: 'AC-29', label: 'Topo I-like' }],
    'Fine speckled nucleus with stained nucleoli and cytoplasm.'),
  g('nuclear', 'n-other', 'Other / unclassified', 'AC-XX', [{ code: 'AC-XX', label: 'Other' }],
    'A pattern not in this list. Describe it in a few words.', true),

  // Cytoplasmic
  g('cytoplasmic', 'c-fibrillar', 'Fibrillar', 'AC-15/16/17', [
    { code: 'AC-15', label: 'Linear' },
    { code: 'AC-16', label: 'Filamentous' },
    { code: 'AC-17', label: 'Segmented' },
  ], 'Fibres or filaments across the cytoplasm.'),
  g('cytoplasmic', 'c-speckled', 'Speckled', 'AC-19/20', [
    { code: 'AC-19', label: 'Dense fine' },
    { code: 'AC-20', label: 'Fine' },
  ], 'Speckles throughout the cytoplasm.'),
  g('cytoplasmic', 'c-golgi', 'Polar / Golgi-like', 'AC-22', [{ code: 'AC-22', label: 'Golgi-like' }],
    'Bright dots or a cluster on one side of the nucleus.'),
  g('cytoplasmic', 'c-reticular', 'Reticular / AMA', 'AC-21', [{ code: 'AC-21', label: 'Reticular / AMA' }],
    'Coarse granular network filling the cytoplasm.'),
  g('cytoplasmic', 'c-dots', 'Discrete dots', 'AC-18', [{ code: 'AC-18', label: 'Discrete dots' }],
    'A few distinct dots in the cytoplasm.'),
  g('cytoplasmic', 'c-rods', 'Rods and rings', 'AC-23', [{ code: 'AC-23', label: 'Rods and rings' }],
    'Distinct rod and ring shapes in the cytoplasm.'),
  g('cytoplasmic', 'c-other', 'Other / unclassified', 'AC-XX', [{ code: 'AC-XX', label: 'Other' }],
    'A pattern not in this list. Describe it in a few words.', true),

  // Mitotic
  g('mitotic', 'm-centrosome', 'Centrosome', 'AC-24', [{ code: 'AC-24', label: 'Centrosome' }],
    'One or two bright dots at the spindle poles.'),
  g('mitotic', 'm-spindle', 'Spindle fibres', 'AC-25', [{ code: 'AC-25', label: 'Spindle fibres' }],
    'Staining of the mitotic spindle.'),
  g('mitotic', 'm-numa', 'NuMA-like', 'AC-26', [{ code: 'AC-26', label: 'NuMA-like' }],
    'Spindle poles in mitosis; speckled nucleus in interphase.'),
  g('mitotic', 'm-bridge', 'Intercellular bridge', 'AC-27', [{ code: 'AC-27', label: 'Intercellular bridge' }],
    'Midbody staining between dividing cells.'),
  g('mitotic', 'm-chromosomes', 'Mitotic chromosomes', 'AC-28', [{ code: 'AC-28', label: 'Mitotic chromosomes' }],
    'Condensed chromosomes in mitotic cells only.'),
  g('mitotic', 'm-other', 'Other / unclassified', 'AC-XX', [{ code: 'AC-XX', label: 'Other' }],
    'A pattern not in this list. Describe it in a few words.', true),
]

export const GROUP_BY_ID: Record<string, PatternGroup> = Object.fromEntries(PATTERN_GROUPS.map((p) => [p.id, p]))

export function groupsFor(compartment: Compartment): PatternGroup[] {
  return PATTERN_GROUPS.filter((p) => p.compartment === compartment)
}

/** Indus intensity scale (slide 7, 8 Dec 2026). A visual estimate here, not a titre. */
export type Intensity = '1+' | '2+' | '3+'

export const INTENSITIES: Array<{ value: Intensity; label: string; grade: string; titre: string }> = [
  { value: '1+', label: '1+', grade: 'Weak positive', titre: '1:80' },
  { value: '2+', label: '2+', grade: 'Positive', titre: '1:160–1:320' },
  { value: '3+', label: '3+/4+', grade: 'Strong positive', titre: '>1:320' },
]

/** Optional estimated titer for the whole sample (asked for by Dr. Shahzad, Dec 2026). 'other' is typed in. */
export type Titer = '1:80' | '1:160' | '1:320' | '1:640' | 'other'

export const TITERS: Array<{ value: Titer; label: string }> = [
  { value: '1:80', label: '1:80' },
  { value: '1:160', label: '1:160' },
  { value: '1:320', label: '1:320' },
  { value: '1:640', label: '1:640' },
  { value: 'other', label: 'Other' },
]

export type ImageQuality = 'good' | 'blurry' | 'exposure' | 'few_cells' | 'unusable'

export const QUALITIES: Array<{ value: ImageQuality; label: string }> = [
  { value: 'good', label: 'Good' },
  { value: 'blurry', label: 'Blurry' },
  { value: 'exposure', label: 'Too bright / too dark' },
  { value: 'few_cells', label: 'Too few cells' },
  { value: 'unusable', label: 'Unusable' },
]
