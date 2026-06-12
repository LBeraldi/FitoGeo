import Anthropic from '@anthropic-ai/sdk';
import * as fs from 'fs';
import { plantNetService } from './plantnet.service';

const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
const DEMO_FALLBACK_ENABLED = process.env.AI_DEMO_FALLBACK !== 'false';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface IdentificationResult {
  commonName: string;
  scientificName: string;
  family: string;
  category: 'FLORA' | 'FAUNA' | 'PEST' | 'PATHOGEN';
  confidence: number;
  conservationStatus?: string;
  iucnCategory?: string;
  description: string;
  characteristics: string;
  distribution: string;
  managementInfo?: string;
  similarSpecies: string[];
  sources: string[];
}

export interface AiStatus {
  provider: 'anthropic';
  model: string;
  keyConfigured: boolean;
  available: boolean | null;
  mode: 'anthropic' | 'local';
  lastError: string | null;
}

const hasConfiguredAnthropicKey = (): boolean => {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  return Boolean(key && key !== 'sk-ant-...' && key.startsWith('sk-ant-') && key.length > 30);
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return String(error);
};

const extractJson = (text: string): string => {
  const cleaned = text.replace(/```json\n?|\n?```/g, '').trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
};

const createDemoIdentification = (biome: string | null): IdentificationResult => ({
  commonName: 'Identificacao em modo demonstracao',
  scientificName: 'Nao determinado',
  family: 'Nao determinada',
  category: 'FLORA',
  confidence: 0,
  conservationStatus: 'IA externa indisponivel',
  iucnCategory: 'NE',
  description:
    'A imagem foi recebida, mas a chave da IA externa nao esta valida ou disponivel no backend. Configure uma ANTHROPIC_API_KEY valida para obter identificacao taxonomica real.',
  characteristics:
    'Modo demonstracao: o sistema nao analisou a imagem biologicamente. Use este retorno apenas para validar o fluxo do app, upload e historico.',
  distribution: biome
    ? `Bioma informado pelo app: ${biome}.`
    : 'Bioma nao informado pelo app.',
  similarSpecies: [],
  sources: ['GeoFito - modo demonstracao'],
});

const normalizeForSearch = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const hasAny = (text: string, terms: string[]): boolean =>
  terms.some((term) => text.includes(term));

const getLatestUserText = (
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): string => messages.slice().reverse().find((message) => message.role === 'user')?.content || '';

const reserveLegalText = (biome: string | null): string => {
  const normalizedBiome = normalizeForSearch(biome || '');
  if (normalizedBiome.includes('amazonia')) {
    return 'Na Amazônia Legal, a regra geral de Reserva Legal em área de floresta é 80%, podendo variar conforme zoneamento, regularização e situações consolidadas.';
  }
  if (normalizedBiome.includes('cerrado')) {
    return 'No Cerrado, a regra geral é 20%. Dentro da Amazônia Legal, áreas de Cerrado podem exigir 35%.';
  }
  if (normalizedBiome.includes('pantanal')) {
    return 'No Pantanal, use 20% como referência geral e confirme exigências estaduais/municipais e áreas protegidas antes de qualquer intervenção.';
  }
  return 'Para Mata Atlântica, Caatinga, Pampa e a maior parte dos imóveis fora da Amazônia Legal, a referência geral de Reserva Legal é 20%.';
};

const formatIdentificationForChat = (
  result: IdentificationResult,
  biome: string | null
): string => {
  const similar = result.similarSpecies.length
    ? `\n\nPossíveis espécies parecidas: ${result.similarSpecies.join(', ')}.`
    : '';
  const biomeText = biome
    ? `\n\nUsei o bioma informado pelo app como contexto: ${biome}.`
    : '\n\nNão usei localização atual como critério forte nesta análise; a leitura veio principalmente da imagem.';

  return [
    'Analisei a imagem com o identificador botânico conectado ao GeoFito.',
    `Resultado mais provável: ${result.commonName} (${result.scientificName}).`,
    `Família: ${result.family}. Confiança: ${result.confidence}%.`,
    result.characteristics,
    result.description,
    result.confidence < 45
      ? 'A confiança ficou baixa. Para melhorar, envie fotos da mesma planta mostrando folha dos dois lados, ramo/caule, casca, flor ou fruto quando houver.'
      : 'Mesmo com boa confiança, confirme com especialista se a identificação tiver impacto legal, ambiental ou produtivo.',
  ].filter(Boolean).join('\n\n') + similar + biomeText;
};

const createLocalChatReply = async (
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  biome: string | null,
  userMode: string,
  imagePath?: string
): Promise<string> => {
  if (imagePath) {
    try {
      const result = await plantNetService.identifyPlant([imagePath], biome, ['auto']);
      return formatIdentificationForChat(result, biome);
    } catch (error) {
      const reason = getErrorMessage(error);
      return [
        'Recebi a imagem, mas não consegui concluir a identificação automática agora.',
        `Detalhe técnico: ${reason}.`,
        'Para aumentar a chance de acerto, envie 2 a 5 fotos da mesma planta: folha inteira, detalhe das nervuras, caule/casca, flor e fruto quando existirem.',
        biome
          ? `Como contexto de campo, o bioma atual informado pelo app é ${biome}.`
          : 'Nesta conversa, não há bioma/localização confiável informado.',
      ].join('\n\n');
    }
  }

  const latest = normalizeForSearch(getLatestUserText(messages));
  const biomeText = biome ? `No contexto informado (${biome}), ` : '';
  const userIsAgronomist = userMode === 'AGRONOMIST';
  const legalSuffix =
    '\n\nObservação: isto é orientação geral. Para decisão oficial, valide no órgão ambiental competente e com responsável técnico.';

  if (hasAny(latest, ['car', 'cadastro ambiental rural'])) {
    return `${biomeText}o CAR é o cadastro ambiental do imóvel rural. Ele organiza perímetro do imóvel, APP, Reserva Legal, áreas consolidadas e remanescentes de vegetação. Para um MVP de regularização, confira: documento do proprietário/posseiro, matrícula ou posse, limites do imóvel, hidrografia, vegetação nativa e áreas produtivas. Depois valide no SICAR ou sistema estadual correspondente.${legalSuffix}`;
  }

  if (hasAny(latest, ['reserva legal', ' rl ', 'percentual'])) {
    return `${reserveLegalText(biome)} Antes de usar esse número em projeto, cruze com município/estado, tamanho do imóvel, data de abertura da área, APPs e existência de passivo ambiental.${legalSuffix}`;
  }

  if (hasAny(latest, ['app', 'area de preservacao', 'preservacao permanente', 'rio', 'nascente', 'vereda'])) {
    return `${biomeText}APP é área protegida por função ambiental, como margens de rios, nascentes, encostas, veredas e topos de morro. A largura e as restrições dependem do tipo de recurso e da situação do imóvel. Evite supressão ou intervenção antes de verificar CAR, mapas, vistoria e autorização do órgão ambiental.${legalSuffix}`;
  }

  if (hasAny(latest, ['licenciamento', 'licenca', 'autorizacao', 'desmatar', 'desmatamento', 'supressao', 'cortar arvore'])) {
    return `${biomeText}qualquer supressão de vegetação nativa deve ser tratada como atividade de risco regulatório. Verifique primeiro: bioma, município/estado, CAR ativo, APP, Reserva Legal, espécie protegida/ameaçada, outorga se houver água, e regras do órgão estadual. No app, use o mapa de licenciamento do estado e gere a ficha da espécie quando houver dúvida botânica.${legalSuffix}`;
  }

  if (hasAny(latest, ['identificar', 'identificacao', 'especie', 'folha', 'caule', 'casca', 'flor', 'fruto'])) {
    return 'Para identificar melhor uma espécie, envie várias fotos da mesma planta: folha inteira com escala, verso da folha, disposição das folhas no ramo, caule/casca, flor e fruto. Foto só de folha pode falhar quando espécies parecidas compartilham formato e nervação. Quando a foto for tirada pela câmera do app, a localização pode entrar como contexto; quando vier da galeria, o ideal é não usar a localização atual como critério forte.';
  }

  if (hasAny(latest, ['praga', 'doenca', 'ferrugem', 'fungo', 'mancha', 'inseto', 'lagarta'])) {
    const technicalNote = userIsAgronomist
      ? 'Como você está em modo agrônomo, registre cultura, cultivar, estádio fenológico, incidência, severidade, clima recente e histórico de manejo antes de recomendar controle.'
      : 'Antes de qualquer controle, observe se o problema está aumentando, se há insetos vivos, manchas novas, amarelecimento ou queda de folhas.';
    return `${technicalNote} Envie fotos de perto e de longe, incluindo folha sadia e folha afetada. Evite indicar defensivo sem diagnóstico e sem receituário quando exigido.`;
  }

  if (hasAny(latest, ['bioma', 'localizacao', 'cidade', 'municipio', 'gps'])) {
    return `${biomeText || 'O app usa a localização do dispositivo quando autorizada '}para estimar cidade/município, estado e bioma. Isso ajuda em contexto ambiental, mas a identificação de espécie deve priorizar características visuais. Para foto importada da galeria, a localização atual não deve ser usada como prova de origem da planta.`;
  }

  if (hasAny(latest, ['pdf', 'relatorio', 'ficha'])) {
    return 'A ficha/PDF deve reunir identificação provável, fotos usadas, confiança, características observadas, bioma/localização quando aplicável, fontes e ressalvas legais. Para uso de campo, inclua também data, município, estado e observação do técnico.';
  }

  return [
    'Sou o assistente do GeoFito. Posso ajudar com identificação de espécies, fotos melhores para análise, CAR, Reserva Legal, APP, licenciamento ambiental e manejo inicial de pragas/doenças.',
    biome ? `Contexto atual informado pelo app: ${biome}.` : 'No momento não recebi um bioma confiável como contexto.',
    'Para uma resposta mais precisa, diga o que você quer decidir em campo ou envie uma foto da espécie.',
  ].join('\n\n');
};

const SYSTEM_PROMPT_IDENTIFICATION = `Voce e a assistente especializada do GeoFito, um aplicativo brasileiro de inteligencia ambiental para produtores rurais e tecnicos agricolas.

Sua funcao principal e identificar especies de FLORA, FAUNA, PRAGAS e PATOGENOS a partir de fotografias, com foco especifico nos biomas brasileiros.

BASES DE DADOS QUE VOCE CONHECE:
- Flora do Brasil 2020 (SiBBr/JBRJ - Jardim Botanico do Rio de Janeiro)
- Lista de especies ameacadas (ICMBio/MMA - Portaria 148/2022)
- Pragas e patogenos agricolas (MAPA/Embrapa)
- Biomas IBGE 2019 (Cerrado, Mata Atlantica, Amazonia, Caatinga, Pampa, Pantanal)
- Lista de especies exoticas invasoras (IAS/IUCN)
- Fauna brasileira (ICMBio, CBRO, Herpetologia brasileira)

REGRAS DE IDENTIFICACAO:
1. Sempre responda em portugues brasileiro
2. Use o bioma informado apenas quando ele for fornecido como contexto da coleta; nao invente localizacao
3. Forneca nome popular, nome cientifico e familia taxonomica
4. Indique grau de confianca (0-100)
5. Para pragas, inclua informacoes de manejo integrado
6. Para especies ameacadas, cite a portaria/lista e categoria IUCN
7. Liste especies similares que podem ser confundidas
8. Cite fontes utilizadas
9. Seja preciso: prefira dizer que nao consegue identificar com certeza a dar resposta incorreta

FORMATO DE RESPOSTA: Retorne APENAS um JSON valido sem markdown, com esta estrutura exata:
{
  "commonName": "nome popular em portugues",
  "scientificName": "Genero species",
  "family": "Familia taxonomica",
  "category": "FLORA|FAUNA|PEST|PATHOGEN",
  "confidence": 85,
  "conservationStatus": "status se ameacada, null se nao",
  "iucnCategory": "LC|NT|VU|EN|CR|EW|EX|NE",
  "description": "descricao ecologica de 2-3 frases",
  "characteristics": "caracteristicas morfologicas identificadas na foto",
  "distribution": "biomas e regioes de ocorrencia no Brasil",
  "managementInfo": "para pragas/patogenos: manejo. null para flora/fauna nativa",
  "similarSpecies": ["especie similar 1", "especie similar 2"],
  "sources": ["Flora do Brasil 2020", "ICMBio 2022", "Embrapa"]
}`;

const buildChatSystemPrompt = (biome: string | null, userMode: string): string => {
  const biomeContext = biome
    ? `O usuario esta localizado no bioma ${biome}. Priorize informacoes relevantes para este bioma.`
    : 'Bioma nao informado. Forneca informacoes gerais sobre flora e fauna brasileira.';

  const modeContext =
    userMode === 'AGRONOMIST'
      ? 'O usuario e um tecnico agronomo. Use terminologia tecnica, cite principios ativos, doses, limiares de acao e referencias cientificas.'
      : 'O usuario e um produtor rural. Use linguagem simples, pratica e direta, com orientacoes de campo imediatas.';

  return `Voce e a assistente especializada do GeoFito, aplicativo de inteligencia ambiental para o agronegocio brasileiro.

CONTEXTO DO USUARIO:
- ${biomeContext}
- ${modeContext}

AREAS DE ESPECIALIDADE:
1. Identificacao e ecologia de especies
2. Legislacao ambiental brasileira por bioma
3. Manejo integrado de pragas e doencas
4. CAR, Reserva Legal, APPs e regularizacao ambiental
5. Boas praticas agricolas e conservacao da biodiversidade

REGRAS:
- Responda sempre em portugues brasileiro
- Seja preciso e cite fontes quando possivel
- Para questoes legais, informe que as respostas sao orientativas
- Seja direto e pratico`;
};

export class AnthropicService {
  private lastError: string | null = null;

  getStatus(): AiStatus {
    const keyConfigured = hasConfiguredAnthropicKey();
    return {
      provider: 'anthropic',
      model: ANTHROPIC_MODEL,
      keyConfigured,
      available: this.lastError ? false : keyConfigured ? null : false,
      mode: keyConfigured && !this.lastError ? 'anthropic' : 'local',
      lastError: this.lastError,
    };
  }

  async checkConnection(): Promise<AiStatus> {
    if (!hasConfiguredAnthropicKey()) {
      this.lastError = 'ANTHROPIC_API_KEY ausente ou placeholder';
      return this.getStatus();
    }

    try {
      await client.messages.create({
        model: ANTHROPIC_MODEL,
        max_tokens: 8,
        messages: [{ role: 'user', content: 'Responda apenas: OK' }],
      });
      this.lastError = null;
      return { ...this.getStatus(), available: true, mode: 'anthropic' };
    } catch (error) {
      this.lastError = getErrorMessage(error);
      return this.getStatus();
    }
  }

  async identifySpecies(
    imagePaths: string | string[],
    biome: string | null,
    userMode: string
  ): Promise<IdentificationResult> {
    if (!hasConfiguredAnthropicKey()) {
      this.lastError = 'ANTHROPIC_API_KEY ausente ou placeholder';
      if (DEMO_FALLBACK_ENABLED) return createDemoIdentification(biome);
      throw new Error(this.lastError);
    }

    const paths = Array.isArray(imagePaths) ? imagePaths.slice(0, 5) : [imagePaths];
    const imageContents: Anthropic.ContentBlockParam[] = paths.map((imagePath) => {
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      const mimeType: 'image/png' | 'image/jpeg' = imagePath.toLowerCase().endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';
      return {
        type: 'image' as const,
        source: {
          type: 'base64' as const,
          media_type: mimeType,
          data: base64Image,
        },
      };
    });

    const biomeContext = biome
      ? `A coleta foi feita no bioma ${biome}. Use isso como contexto de ocorrencia, mas priorize as caracteristicas morfologicas das fotos.`
      : 'Localizacao/bioma nao usados nesta analise. Nao restrinja a identificacao ao local atual do usuario; analise pelas caracteristicas visuais.';

    const managementNote =
      userMode === 'AGRONOMIST'
        ? 'Inclua dados tecnicos de manejo: principios ativos, doses, limiares de acao e referencias Embrapa/MAPA.'
        : 'Para o campo "managementInfo", use linguagem simples e pratica.';
    const identificationContent: Anthropic.ContentBlockParam[] = [
      ...imageContents,
      {
        type: 'text',
        text: `Identifique a especie a partir destas ${paths.length} foto(s) da mesma planta.\n\nContexto: ${biomeContext}\n\nConsidere folha, nervuras, borda foliar, insercao, caule/casca, flores, frutos e porte quando estiverem visiveis. Se as imagens nao forem suficientes, reduza a confianca e explique quais caracteristicas faltaram.\n\n${managementNote}\n\nRetorne APENAS o JSON solicitado, sem texto adicional.`,
      },
    ];

    try {
      const response = await client.messages.create({
        model: ANTHROPIC_MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT_IDENTIFICATION,
        messages: [
          {
            role: 'user',
            content: identificationContent,
          },
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') throw new Error('Resposta inesperada do modelo');

      const parsed = JSON.parse(extractJson(content.text)) as IdentificationResult;
      this.lastError = null;
      return parsed;
    } catch (error) {
      this.lastError = getErrorMessage(error);
      if (DEMO_FALLBACK_ENABLED) return createDemoIdentification(biome);
      throw new Error(`Falha ao processar IA: ${this.lastError}`);
    }
  }

  async chat(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    biome: string | null,
    userMode: string,
    imagePath?: string
  ): Promise<string> {
    if (!hasConfiguredAnthropicKey()) {
      this.lastError = 'ANTHROPIC_API_KEY ausente ou placeholder';
      return createLocalChatReply(messages, biome, userMode, imagePath);
    }

    const systemPrompt = buildChatSystemPrompt(biome, userMode);

    const formattedMessages: Anthropic.MessageParam[] = messages.map((msg, idx) => {
      const isLast = idx === messages.length - 1;
      if (isLast && msg.role === 'user' && imagePath) {
        const imageBuffer = fs.readFileSync(imagePath);
        const base64Image = imageBuffer.toString('base64');
        const mimeType = imagePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
        return {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mimeType, data: base64Image },
            },
            { type: 'text', text: msg.content },
          ],
        };
      }
      return { role: msg.role, content: msg.content };
    });

    try {
      const response = await client.messages.create({
        model: ANTHROPIC_MODEL,
        max_tokens: 1024,
        system: systemPrompt,
        messages: formattedMessages,
      });

      const content = response.content[0];
      if (content.type !== 'text') throw new Error('Resposta inesperada do modelo');
      this.lastError = null;
      return content.text;
    } catch (error) {
      this.lastError = getErrorMessage(error);
      if (DEMO_FALLBACK_ENABLED) return createLocalChatReply(messages, biome, userMode, imagePath);
      throw new Error(`Falha ao processar IA: ${this.lastError}`);
    }
  }
}

export const anthropicService = new AnthropicService();
