export type LegalDocumentKey = 'terms' | 'privacy' | 'about';

export interface LegalSection {
  title: string;
  body?: string;
  bullets?: string[];
}

export interface LegalLink {
  label: string;
  url: string;
}

export interface LegalDocument {
  title: string;
  subtitle: string;
  updatedAt: string;
  sections: LegalSection[];
  links: LegalLink[];
}

export const LEGAL_DOCUMENTS: Record<LegalDocumentKey, LegalDocument> = {
  terms: {
    title: 'Termos de uso',
    subtitle: 'Condições para usar o GeoFito em fase MVP.',
    updatedAt: '11/06/2026',
    sections: [
      {
        title: 'Uso orientativo',
        body:
          'O GeoFito oferece apoio tecnológico para identificação visual de espécies, contexto ambiental e organização de informações de campo. As respostas são sugestões automatizadas e podem conter erro.',
      },
      {
        title: 'Não é laudo técnico',
        bullets: [
          'Identificações não substituem botânico, agrônomo, biólogo, veterinário, órgão ambiental ou laboratório.',
          'Informações legais e de licenciamento são orientação inicial e não substituem consulta formal ao órgão competente.',
          'Não use o app como única base para supressão vegetal, manejo químico, compra, venda, autuação, licenciamento, laudo ou decisão com risco ambiental, sanitário, produtivo ou jurídico.',
        ],
      },
      {
        title: 'Responsabilidade do usuário',
        bullets: [
          'Enviar fotos da mesma espécie quando fizer identificação múltipla.',
          'Informar origem correta das fotos e revisar os resultados antes de usar.',
          'Confirmar baixa confiança com especialista ou nova coleta fotográfica.',
          'Respeitar leis ambientais, sanitárias, trabalhistas e de proteção de dados aplicáveis.',
        ],
      },
      {
        title: 'Serviços de terceiros',
        body:
          'A identificação de plantas usa serviços externos especializados, como Pl@ntNet, quando configurados. A disponibilidade, limite de uso e qualidade desses serviços podem variar.',
      },
      {
        title: 'Fase de testes',
        body:
          'Este MVP pode ter instabilidades, ajustes de base legal, mudanças de interface e limitações de disponibilidade. O feedback do usuário pode ser usado para melhorar o produto.',
      },
    ],
    links: [
      { label: 'Código Florestal - Lei 12.651/2012', url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm' },
      { label: 'Lei da Mata Atlântica - Lei 11.428/2006', url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/lei/l11428.htm' },
      { label: 'Termos da API Pl@ntNet', url: 'https://my.plantnet.org/terms_of_use' },
    ],
  },
  privacy: {
    title: 'Privacidade e LGPD',
    subtitle: 'Como o GeoFito trata fotos, localização e dados de uso.',
    updatedAt: '11/06/2026',
    sections: [
      {
        title: 'Dados tratados',
        bullets: [
          'Dados de conta: nome, email, senha criptografada e perfil de uso.',
          'Fotos enviadas para identificação e seus metadados operacionais.',
          'Localização aproximada por GPS apenas quando autorizada e usada no fluxo da câmera.',
          'Bioma, município, estado e histórico de identificações.',
          'Feedback sobre acerto, erro ou incerteza dos resultados.',
        ],
      },
      {
        title: 'Finalidades',
        bullets: [
          'Identificar espécies e gerar ficha técnica/PDF.',
          'Detectar bioma, município e estado para contexto ambiental.',
          'Exibir legislação e mapa orientativo de licenciamento.',
          'Melhorar qualidade, segurança, depuração e métricas do MVP.',
        ],
      },
      {
        title: 'Fotos da galeria e GPS',
        body:
          'Fotos escolhidas da galeria não usam a localização atual como contexto da identificação. Fotos tiradas pela câmera do app podem usar GPS quando houver permissão e coordenada válida.',
      },
      {
        title: 'Compartilhamento',
        body:
          'Imagens podem ser enviadas a provedores externos de identificação vegetal, como Pl@ntNet, para retornar candidatos de espécie. O GeoFito deve informar qualquer novo provedor antes da publicação pública.',
      },
      {
        title: 'Direitos do titular',
        body:
          'Antes da publicação pública, o projeto deve definir canal oficial para solicitações de acesso, correção, exclusão, portabilidade e revogação de consentimento, conforme a LGPD.',
      },
      {
        title: 'Segurança e retenção',
        body:
          'O MVP usa autenticação por token e armazena dados no backend configurado. Para produção, use HTTPS, storage privado, backups, política de retenção e segregação de ambientes.',
      },
    ],
    links: [
      { label: 'LGPD - Lei 13.709/2018', url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm' },
      { label: 'Autoridade Nacional de Proteção de Dados', url: 'https://www.gov.br/anpd/pt-br' },
      { label: 'Termos da API Pl@ntNet', url: 'https://my.plantnet.org/terms_of_use' },
    ],
  },
  about: {
    title: 'Sobre o GeoFito',
    subtitle: 'Inteligência ambiental para apoio em campo.',
    updatedAt: '11/06/2026',
    sections: [
      {
        title: 'O que o app faz',
        bullets: [
          'Identifica plantas por foto usando IA especializada.',
          'Aceita múltiplas fotos da mesma espécie: folha, flor, fruto, caule/casca ou foto geral.',
          'Detecta bioma, município e estado quando há GPS autorizado.',
          'Gera histórico e PDF orientativo da identificação.',
          'Mostra legislação ambiental e fluxo orientativo de licenciamento por estado.',
        ],
      },
      {
        title: 'Como melhorar a precisão',
        bullets: [
          'Envie fotos nítidas, bem iluminadas e da mesma planta.',
          'Fotografe folha frente/verso, caule/casca, porte e flor/fruto quando existirem.',
          'Evite fundos confusos, zoom extremo, sombras fortes e folhas muito distantes.',
          'Use resultados de baixa confiança apenas como hipótese.',
        ],
      },
      {
        title: 'Limites conhecidos',
        body:
          'Fotos ruins, espécies parecidas, mudas jovens, plantas sem flor/fruto e imagens de partes isoladas podem reduzir a confiança. A legislação também muda por estado, município e atividade.',
      },
    ],
    links: [
      { label: 'Pl@ntNet', url: 'https://plantnet.org/en/' },
      { label: 'Cadastro Ambiental Rural', url: 'https://www.car.gov.br/' },
    ],
  },
};
