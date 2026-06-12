import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 1800 });

export interface IpLocation {
  latitude: number;
  longitude: number;
  city: string;
  region: string;
  country: string;
  source: 'ip';
}

export async function detectLocationFromIp(ip: string): Promise<IpLocation | null> {
  // Strip local/private IPs — return default Brazil coords
  const isPrivate =
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('172.') ||
    ip === '::ffff:127.0.0.1';

  if (isPrivate) {
    // Default: Brasília, DF — centro do Brasil, Bioma Cerrado
    return {
      latitude: -15.7801,
      longitude: -47.9292,
      city: 'Brasília',
      region: 'Distrito Federal',
      country: 'BR',
      source: 'ip',
    };
  }

  const cached = cache.get<IpLocation>(ip);
  if (cached) return cached;

  try {
    const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,lat,lon,city,regionName,countryCode&lang=pt-BR`);
    const data = await response.json() as any;

    if (data.status !== 'success' || data.countryCode !== 'BR') {
      return null;
    }

    const result: IpLocation = {
      latitude: data.lat,
      longitude: data.lon,
      city: data.city,
      region: data.regionName,
      country: data.countryCode,
      source: 'ip',
    };

    cache.set(ip, result);
    return result;
  } catch {
    return null;
  }
}
