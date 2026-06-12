import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { API_ORIGIN } from './api';

interface IdentificationReport {
  commonName?: string;
  scientificName?: string;
  family?: string;
  category?: string;
  confidence?: number;
  biome?: string | null;
  stateCode?: string | null;
  stateName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationSource?: string | null;
  locationUsed?: boolean;
  imageUrl?: string | null;
  imageUrls?: string[];
  imageSources?: string[];
  iucnCategory?: string | null;
  conservationStatus?: string | null;
  description?: string | null;
  characteristics?: string | null;
  distribution?: string | null;
  managementInfo?: string | null;
  similarSpecies?: string[];
  sources?: string[];
  createdAt?: string;
}

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const absoluteImageUrl = (url?: string | null): string | null => {
  if (!url) return null;
  return url.startsWith('http') ? url : `${API_ORIGIN}${url}`;
};

const listItems = (items?: string[]): string => {
  if (!items?.length) return '<p>Nao informado.</p>';
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
};

const locationContextLabel = (identification: IdentificationReport): string => {
  if (identification.locationUsed) return 'GPS da camera usado na analise';
  if (identification.locationSource === 'gallery-no-location') return 'Nao usada: foto da galeria';
  if (identification.locationSource === 'mixed-no-location') return 'Nao usada: fotos mistas';
  if (identification.locationSource === 'camera-no-gps') return 'Nao usada: GPS indisponivel';
  return 'Nao usada na analise';
};

const section = (title: string, content?: string | null): string => `
  <section>
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(content || 'Nao informado.')}</p>
  </section>
`;

const buildHtml = (identification: IdentificationReport): string => {
  const imageUrls = (identification.imageUrls?.length ? identification.imageUrls : [identification.imageUrl])
    .map(absoluteImageUrl)
    .filter((url): url is string => Boolean(url));
  const createdAt = identification.createdAt
    ? new Date(identification.createdAt).toLocaleString('pt-BR')
    : new Date().toLocaleString('pt-BR');

  return `
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 28px; color: #1A1A1A; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    header { border-bottom: 4px solid #1F4A1F; padding-bottom: 16px; margin-bottom: 20px; }
    .eyebrow { color: #2D6A2D; font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; }
    h1 { font-size: 30px; margin: 6px 0 2px; }
    .scientific { color: #666; font-size: 18px; font-style: italic; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
    .meta div { background: #F5F0E8; border-radius: 8px; padding: 10px; }
    .label { color: #666; display: block; font-size: 10px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; }
    .value { display: block; font-size: 14px; font-weight: 700; margin-top: 3px; }
    .photos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin: 18px 0 8px; }
    .photos img { width: 100%; height: 190px; object-fit: cover; border-radius: 10px; border: 1px solid #E8E0D0; }
    section { border-top: 1px solid #E8E0D0; padding-top: 14px; margin-top: 14px; }
    h2 { color: #1F4A1F; font-size: 13px; letter-spacing: 1px; margin: 0 0 7px; text-transform: uppercase; }
    p, li { font-size: 14px; line-height: 1.55; }
    ul { padding-left: 18px; margin: 6px 0 0; }
    footer { color: #777; border-top: 1px solid #E8E0D0; font-size: 11px; line-height: 1.45; margin-top: 22px; padding-top: 12px; }
  </style>
</head>
<body>
  <header>
    <div class="eyebrow">GeoFito - ficha de identificacao</div>
    <h1>${escapeHtml(identification.commonName || 'Especie identificada')}</h1>
    <div class="scientific">${escapeHtml(identification.scientificName || 'Nome cientifico nao informado')}</div>
    <div class="meta">
      <div><span class="label">Familia</span><span class="value">${escapeHtml(identification.family || 'Nao informada')}</span></div>
      <div><span class="label">Confianca</span><span class="value">${escapeHtml(identification.confidence ?? 'N/A')}%</span></div>
      <div><span class="label">Bioma</span><span class="value">${escapeHtml(identification.biome || 'Nao informado')}</span></div>
      <div><span class="label">Estado</span><span class="value">${escapeHtml(identification.stateName || identification.stateCode || 'Nao informado')}</span></div>
      <div><span class="label">Coordenadas</span><span class="value">${identification.latitude && identification.longitude ? `${identification.latitude.toFixed(5)}, ${identification.longitude.toFixed(5)}` : 'Nao informadas'}</span></div>
      <div><span class="label">Localizacao</span><span class="value">${escapeHtml(locationContextLabel(identification))}</span></div>
      <div><span class="label">Gerado em</span><span class="value">${escapeHtml(createdAt)}</span></div>
    </div>
  </header>

  ${imageUrls.length ? `<div class="photos">${imageUrls.map((url) => `<img src="${escapeHtml(url)}" />`).join('')}</div>` : ''}

  ${section('Descricao', identification.description)}
  ${section('Caracteristicas observadas', identification.characteristics)}
  ${section('Distribuicao', identification.distribution)}
  ${section('Manejo / observacoes', identification.managementInfo)}
  <section>
    <h2>Conservacao</h2>
    <p>IUCN: ${escapeHtml(identification.iucnCategory || 'NE')} - ${escapeHtml(identification.conservationStatus || 'Nao avaliado')}</p>
  </section>
  <section>
    <h2>Especies similares</h2>
    ${listItems(identification.similarSpecies)}
  </section>
  <section>
    <h2>Fontes</h2>
    ${listItems(identification.sources)}
  </section>
  <footer>
    Identificacao automatizada. Use confirmacao de especialista quando houver impacto legal,
    ambiental, produtivo, sanitario ou economico.
  </footer>
</body>
</html>`;
};

export const generateIdentificationPdf = async (identification: IdentificationReport) => {
  const { uri } = await Print.printToFileAsync({
    html: buildHtml(identification),
    base64: false,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartilhar ficha GeoFito',
      UTI: 'com.adobe.pdf',
    });
    return uri;
  }

  await Print.printAsync({ uri });
  return uri;
};
