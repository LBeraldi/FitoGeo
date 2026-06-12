export interface LegislationItem {
  id: string;
  type: 'Federal' | 'Estadual' | 'Fitossanit.' | 'ICMBio' | 'MAPA';
  number: string;
  year?: number;
  title: string;
  description?: string;
  url?: string;
}

export interface BiomeLegislation {
  biomeName: string;
  reservaLegal: {
    percentage: string;
    details: string;
  };
  organs: string[];
  pra: string;
  legislations: LegislationItem[];
}

export interface LicensingStep {
  id: string;
  title: string;
  description: string;
}

export interface StateLicensing {
  stateCode: string;
  stateName: string;
  agency: string;
  portalUrl?: string;
  geoPortalUrl?: string;
  systems: string[];
  map: LicensingStep[];
  documents: string[];
  notes: string[];
  sources: string[];
  sourceLinks: Array<{ label: string; url: string }>;
}

const STATE_AGENCIES: Record<string, Omit<StateLicensing, 'map' | 'documents' | 'notes' | 'sourceLinks'>> = {
  AC: { stateCode: 'AC', stateName: 'Acre', agency: 'IMAC', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  AL: { stateCode: 'AL', stateName: 'Alagoas', agency: 'IMA/AL', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  AM: { stateCode: 'AM', stateName: 'Amazonas', agency: 'IPAAM', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  AP: { stateCode: 'AP', stateName: 'Amapa', agency: 'SEMA/AP', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  BA: { stateCode: 'BA', stateName: 'Bahia', agency: 'INEMA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  CE: { stateCode: 'CE', stateName: 'Ceara', agency: 'SEMACE', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  DF: { stateCode: 'DF', stateName: 'Distrito Federal', agency: 'Brasilia Ambiental', systems: ['Licenciamento ambiental distrital'], sources: ['Orgao ambiental distrital'] },
  ES: { stateCode: 'ES', stateName: 'Espirito Santo', agency: 'IEMA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  GO: { stateCode: 'GO', stateName: 'Goias', agency: 'SEMAD/GO', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  MA: { stateCode: 'MA', stateName: 'Maranhao', agency: 'SEMA/MA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  MG: { stateCode: 'MG', stateName: 'Minas Gerais', agency: 'SEMAD/MG', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  MS: {
    stateCode: 'MS',
    stateName: 'Mato Grosso do Sul',
    agency: 'IMASUL',
    portalUrl: 'https://www.imasul.ms.gov.br/setores/diretorias/licenciamento/',
    geoPortalUrl: 'https://portal-transparencia.imasul.ms.gov.br/',
    systems: ['SIRIEMA', 'SISLA', 'PIN MS', 'CAR-MS'],
    sources: [
      'IMASUL - Licenciamento Ambiental',
      'SIRIEMA - Modulo Eletronico de Licenciamento',
      'PIN MS - Portal de Informacoes e Geoposicionamento',
    ],
  },
  MT: { stateCode: 'MT', stateName: 'Mato Grosso', agency: 'SEMA/MT', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  PA: { stateCode: 'PA', stateName: 'Para', agency: 'SEMAS/PA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  PB: { stateCode: 'PB', stateName: 'Paraiba', agency: 'SUDEMA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  PE: { stateCode: 'PE', stateName: 'Pernambuco', agency: 'CPRH', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  PI: { stateCode: 'PI', stateName: 'Piaui', agency: 'SEMARH/PI', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  PR: { stateCode: 'PR', stateName: 'Parana', agency: 'IAT', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  RJ: { stateCode: 'RJ', stateName: 'Rio de Janeiro', agency: 'INEA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  RN: { stateCode: 'RN', stateName: 'Rio Grande do Norte', agency: 'IDEMA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  RO: { stateCode: 'RO', stateName: 'Rondonia', agency: 'SEDAM', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  RR: { stateCode: 'RR', stateName: 'Roraima', agency: 'FEMARH', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  RS: { stateCode: 'RS', stateName: 'Rio Grande do Sul', agency: 'FEPAM', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  SC: { stateCode: 'SC', stateName: 'Santa Catarina', agency: 'IMA/SC', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  SE: { stateCode: 'SE', stateName: 'Sergipe', agency: 'ADEMA', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  SP: { stateCode: 'SP', stateName: 'Sao Paulo', agency: 'CETESB', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
  TO: { stateCode: 'TO', stateName: 'Tocantins', agency: 'Naturatins', systems: ['Licenciamento ambiental estadual'], sources: ['Orgao ambiental estadual'] },
};

const createLicensingMap = (agency: string): LicensingStep[] => [
  {
    id: 'screening',
    title: '1. Enquadramento',
    description: `Confirme atividade, porte, potencial poluidor e competencia no ${agency} ou no orgao municipal habilitado.`,
  },
  {
    id: 'property',
    title: '2. Base territorial',
    description: 'Reuna CAR, poligono da area, matricula/posse, APP, Reserva Legal, outorga de agua e restricoes locais.',
  },
  {
    id: 'prior',
    title: '3. Autorizacoes previas',
    description: 'Verifique supressao de vegetacao, corte isolado, intervencao em APP, fauna, queima controlada e recursos hidricos.',
  },
  {
    id: 'lp',
    title: '4. Licenca Previa',
    description: 'Analisa viabilidade ambiental, localizacao e condicionantes antes da instalacao.',
  },
  {
    id: 'li',
    title: '5. Licenca de Instalacao',
    description: 'Autoriza implantar a atividade conforme estudos, projetos e condicionantes aprovadas.',
  },
  {
    id: 'lo',
    title: '6. Licenca de Operacao',
    description: 'Autoriza operar e exige acompanhamento das condicionantes, validade e renovacao.',
  },
];

const LICENSING_DOCUMENTS = [
  'Coordenadas e poligono da area',
  'CAR e informacoes do imovel rural, quando aplicavel',
  'Documento do requerente e comprovacao de posse/propriedade',
  'Descricao da atividade, porte e capacidade',
  'Mapas de APP, Reserva Legal, vegetacao nativa e corpos d agua',
  'Estudos ambientais exigidos pelo enquadramento',
];

const LICENSING_NOTES = [
  'Este mapa e orientativo e nao substitui consulta formal ao orgao ambiental competente.',
  'Municipios habilitados podem licenciar atividades de impacto local.',
  'Supressao vegetal, outorga de agua e intervencao em APP podem exigir autorizacoes separadas.',
];

const FEDERAL_SOURCE_LINKS = [
  { label: 'Codigo Florestal - Lei 12.651/2012', url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm' },
  { label: 'Cadastro Ambiental Rural - CAR', url: 'https://www.car.gov.br/' },
  { label: 'Consulta Publica do CAR', url: 'https://consulta.car.gov.br/' },
];

const getDefaultLicensing = (stateCode: string): StateLicensing | null => {
  const agency = STATE_AGENCIES[stateCode.toUpperCase()];
  if (!agency) return null;

  return {
    ...agency,
    map: createLicensingMap(agency.agency),
    documents: LICENSING_DOCUMENTS,
    notes: LICENSING_NOTES,
    sourceLinks: [
      ...FEDERAL_SOURCE_LINKS,
      ...(agency.portalUrl ? [{ label: `Portal ${agency.agency}`, url: agency.portalUrl }] : []),
      ...(agency.geoPortalUrl ? [{ label: `Geoportal ${agency.agency}`, url: agency.geoPortalUrl }] : []),
    ],
  };
};

const LEGISLATION_DATA: Record<string, BiomeLegislation> = {
  'Cerrado': {
    biomeName: 'Cerrado',
    reservaLegal: {
      percentage: '20% / 35%',
      details: '20% no Cerrado fora da Amazônia Legal; 35% no Cerrado dentro da Amazônia Legal',
    },
    organs: ['IBAMA', 'MAPA', 'SEMA estadual'],
    pra: 'CAR obrigatório em todo imóvel rural. Adesão ao PRA suspende sanções por desmatamento até 22/07/2008.',
    legislations: [
      {
        id: 'lei-12651-2012',
        type: 'Federal',
        number: 'Lei 12.651/2012',
        year: 2012,
        title: 'Código Florestal',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
        description: 'Estabelece normas gerais sobre a proteção da vegetação nativa, incluindo Reserva Legal e Áreas de Preservação Permanente.',
      },
      {
        id: 'in-mapa-2-2024',
        type: 'Fitossanit.',
        number: 'IN MAPA 2/2024',
        year: 2024,
        title: 'Vazio sanitário da soja',
        description: 'Regulamenta o período de vazio sanitário da soja para controle da ferrugem asiática. Proibição de soja viva de 15/06 a 15/09.',
      },
      {
        id: 'lei-11952-2009',
        type: 'Federal',
        number: 'Lei 11.952/2009',
        year: 2009,
        title: 'Regularização fundiária',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2009/lei/l11952.htm',
        description: 'Dispõe sobre a regularização fundiária das ocupações incidentes em terras situadas em áreas da União.',
      },
      {
        id: 'in-icmbio-9-2018',
        type: 'ICMBio',
        number: 'IN ICMBio 9/2018',
        year: 2018,
        title: 'Polinizadores nativos',
        description: 'Orientações para proteção de abelhas nativas sem ferrão e outros polinizadores do Cerrado.',
      },
    ],
  },
  'Mata Atlântica': {
    biomeName: 'Mata Atlântica',
    reservaLegal: {
      percentage: '20%',
      details: '20% de Reserva Legal para imóveis na Mata Atlântica, conforme Lei 12.651/2012',
    },
    organs: ['IBAMA', 'ICMBio', 'órgãos estaduais de meio ambiente'],
    pra: 'CAR obrigatório. Lei da Mata Atlântica (11.428/2006) estabelece restrições adicionais ao corte e supressão de vegetação.',
    legislations: [
      {
        id: 'lei-11428-2006',
        type: 'Federal',
        number: 'Lei 11.428/2006',
        year: 2006,
        title: 'Lei da Mata Atlântica',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/lei/l11428.htm',
        description: 'Dispõe sobre a utilização e proteção da vegetação nativa do Bioma Mata Atlântica. Restrições rigorosas ao corte de vegetação primária e secundária em estágio avançado.',
      },
      {
        id: 'lei-12651-2012-ma',
        type: 'Federal',
        number: 'Lei 12.651/2012',
        year: 2012,
        title: 'Código Florestal',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
        description: 'Normas gerais sobre proteção da vegetação nativa, APPs e Reserva Legal.',
      },
      {
        id: 'decreto-6660-2008',
        type: 'Federal',
        number: 'Decreto 6.660/2008',
        year: 2008,
        title: 'Regulamenta Lei da Mata Atlântica',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/decreto/D6660.htm',
        description: 'Regulamenta dispositivos da Lei 11.428/2006. Define estágios de regeneração da vegetação e espécies de corte permitido.',
      },
      {
        id: 'resolucao-conama-392-2007',
        type: 'Federal',
        number: 'Resolução CONAMA 392/2007',
        year: 2007,
        title: 'Vegetação secundária Mata Atlântica',
        description: 'Define vegetação primária e estágios de regeneração da Mata Atlântica nos estados do Rio de Janeiro e São Paulo.',
      },
    ],
  },
  'Amazônia': {
    biomeName: 'Amazônia',
    reservaLegal: {
      percentage: '80%',
      details: '80% de Reserva Legal para imóveis situados em área de floresta na Amazônia Legal',
    },
    organs: ['IBAMA', 'ICMBio', 'SEMA estadual', 'órgãos de defesa ambiental estaduais'],
    pra: 'CAR obrigatório. Políticas de combate ao desmatamento: PPCDAM e PPCerrado. Moratória da Soja e do Boi.',
    legislations: [
      {
        id: 'lei-12651-2012-am',
        type: 'Federal',
        number: 'Lei 12.651/2012',
        year: 2012,
        title: 'Código Florestal - Amazônia',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
        description: 'RL de 80% em florestas amazônicas. Proteção estrita de APPs em nascentes, rios e encostas.',
      },
      {
        id: 'decreto-7830-2012',
        type: 'Federal',
        number: 'Decreto 7.830/2012',
        year: 2012,
        title: 'SICAR e PRA',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/decreto/d7830.htm',
        description: 'Institui o Sistema de Cadastro Ambiental Rural (SICAR) e o Programa de Regularização Ambiental (PRA).',
      },
      {
        id: 'lei-14119-2021',
        type: 'Federal',
        number: 'Lei 14.119/2021',
        year: 2021,
        title: 'Política Nacional de Pagamento por Serviços Ambientais',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14119.htm',
        description: 'Institui a Política Nacional de Pagamento por Serviços Ambientais (PNPSA). Incentivos para quem preserva florestas.',
      },
    ],
  },
  'Caatinga': {
    biomeName: 'Caatinga',
    reservaLegal: {
      percentage: '20%',
      details: '20% de Reserva Legal. Caatinga nativa não pode ser suprimida sem autorização do órgão ambiental competente.',
    },
    organs: ['IBAMA', 'órgãos estaduais (SEMACE, IDEMA, CPRH, etc.)'],
    pra: 'CAR obrigatório. Proibição de desmatamento da Caatinga nativa sem autorização. Corte de espécies endêmicas como umburana e aroeira é restrito.',
    legislations: [
      {
        id: 'lei-12651-2012-ca',
        type: 'Federal',
        number: 'Lei 12.651/2012',
        year: 2012,
        title: 'Código Florestal',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
        description: 'Normas de proteção de vegetação nativa, APPs (rios temporários incluídos) e Reserva Legal.',
      },
      {
        id: 'resolucao-conama-477-2017',
        type: 'Federal',
        number: 'Resolução CONAMA 477/2017',
        year: 2017,
        title: 'Supressão da Caatinga',
        description: 'Dispõe sobre as atividades de supressão de vegetação nativa de Caatinga para uso alternativo do solo.',
      },
      {
        id: 'portaria-mma-443-2014',
        type: 'Federal',
        number: 'Portaria MMA 443/2014',
        year: 2014,
        title: 'Flora ameaçada',
        url: 'https://www.gov.br/mma/pt-br/assuntos/biodiversidade-e-biomas/fauna-e-flora',
        description: 'Lista nacional das espécies da flora brasileira ameaçadas de extinção, incluindo diversas espécies da Caatinga.',
      },
    ],
  },
  'Pampa': {
    biomeName: 'Pampa',
    reservaLegal: {
      percentage: '20%',
      details: '20% de Reserva Legal para imóveis na região do Pampa',
    },
    organs: ['IBAMA', 'FEPAM-RS', 'SEMA-RS'],
    pra: 'CAR obrigatório. Campo nativo do Pampa é considerado vegetação nativa e tem proteção equivalente. Conversão de campo nativo para lavoura requer licenciamento.',
    legislations: [
      {
        id: 'lei-12651-2012-pa',
        type: 'Federal',
        number: 'Lei 12.651/2012',
        year: 2012,
        title: 'Código Florestal',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
        description: 'Normas de proteção. Campo nativo incluído como fitofisionomia com restrições de uso.',
      },
      {
        id: 'resolucao-consema-rs-2019',
        type: 'Estadual',
        number: 'Resolução CONSEMA-RS 2019',
        year: 2019,
        title: 'Conversão de campo nativo no RS',
        description: 'Regulamenta o licenciamento ambiental para conversão de áreas de campo nativo no estado do Rio Grande do Sul.',
      },
    ],
  },
  'Pantanal': {
    biomeName: 'Pantanal',
    reservaLegal: {
      percentage: '35%',
      details: '35% de Reserva Legal para imóveis situados na região do Pantanal',
    },
    organs: ['IBAMA', 'ICMBio', 'SEMA-MT', 'IMASUL-MS'],
    pra: 'CAR obrigatório. Estatuto do Pantanal (Lei 15.228/2025) estabelece diretrizes específicas de uso, conservação, proteção e recuperação do bioma.',
    legislations: [
      {
        id: 'lei-15228-2025',
        type: 'Federal',
        number: 'Lei 15.228/2025',
        year: 2025,
        title: 'Estatuto do Pantanal',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15228.htm',
        description: 'Dispõe sobre o uso, a conservação, a proteção e a recuperação do bioma Pantanal.',
      },
      {
        id: 'lei-12651-2012-pt',
        type: 'Federal',
        number: 'Lei 12.651/2012',
        year: 2012,
        title: 'Código Florestal',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
        description: 'Áreas de inundação sazonal do Pantanal protegidas como APPs. RL de 35%.',
      },
      {
        id: 'decreto-ms-pantanal',
        type: 'Estadual',
        number: 'Dec. Est. MS 14.273/2015',
        year: 2015,
        title: 'Zoneamento Ecológico-Econômico do Pantanal/MS',
        description: 'Zoneamento ecológico-econômico do Pantanal no estado do Mato Grosso do Sul.',
      },
    ],
  },
};

export class LegislationService {
  getLegislationByBiome(biomeName: string): BiomeLegislation | null {
    return LEGISLATION_DATA[biomeName] || null;
  }

  getLicensingByState(stateCode: string): StateLicensing | null {
    return getDefaultLicensing(stateCode);
  }

  getAllLegislations(): BiomeLegislation[] {
    return Object.values(LEGISLATION_DATA);
  }

  searchLegislation(query: string, biomeName?: string): LegislationItem[] {
    const queryLower = query.toLowerCase();
    const sources = biomeName ? [LEGISLATION_DATA[biomeName]].filter(Boolean) : Object.values(LEGISLATION_DATA);

    const results: LegislationItem[] = [];
    for (const bio of sources) {
      if (!bio) continue;
      for (const leg of bio.legislations) {
        if (
          leg.title.toLowerCase().includes(queryLower) ||
          leg.number.toLowerCase().includes(queryLower) ||
          (leg.description || '').toLowerCase().includes(queryLower)
        ) {
          results.push(leg);
        }
      }
    }
    return results;
  }
}

export const legislationService = new LegislationService();
