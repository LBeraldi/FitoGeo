import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding GeoFito database...');

  const biomes = [
    {
      name: 'Cerrado',
      nameEn: 'Brazilian Savanna',
      area: 2036448,
      percentage: 23.9,
      states: ['GO', 'MT', 'MS', 'TO', 'BA', 'MG', 'PI', 'MA', 'SP', 'PR', 'RO', 'PA', 'AM', 'DF'],
      climate: 'Tropical sazonal',
      rainfall: '1.500 mm/ano',
      description: 'O Cerrado é a savana tropical mais rica em biodiversidade do mundo.',
    },
    {
      name: 'Mata Atlântica',
      nameEn: 'Atlantic Forest',
      area: 1315460,
      percentage: 15.5,
      states: ['RS', 'SC', 'PR', 'SP', 'RJ', 'MG', 'ES', 'BA', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA'],
      climate: 'Tropical úmido / Subtropical',
      rainfall: '1.200-2.500 mm/ano',
      description: 'Uma das florestas tropicais mais biodiversas do planeta.',
    },
    {
      name: 'Amazônia',
      nameEn: 'Amazon',
      area: 4196943,
      percentage: 49.3,
      states: ['AM', 'PA', 'MT', 'RO', 'RR', 'AP', 'TO', 'MA', 'AC'],
      climate: 'Equatorial úmido',
      rainfall: '2.500-3.500 mm/ano',
      description: 'A maior floresta tropical do mundo.',
    },
    {
      name: 'Caatinga',
      nameEn: 'Caatinga',
      area: 844453,
      percentage: 9.9,
      states: ['CE', 'RN', 'PB', 'PE', 'PI', 'AL', 'SE', 'BA', 'MG'],
      climate: 'Semiárido',
      rainfall: '250-700 mm/ano',
      description: 'O único bioma exclusivamente brasileiro.',
    },
    {
      name: 'Pampa',
      nameEn: 'Pampa',
      area: 176496,
      percentage: 2.1,
      states: ['RS'],
      climate: 'Subtropical',
      rainfall: '1.200-1.400 mm/ano',
      description: 'Campos temperados do sul do Brasil.',
    },
    {
      name: 'Pantanal',
      nameEn: 'Pantanal',
      area: 150355,
      percentage: 1.8,
      states: ['MT', 'MS'],
      climate: 'Tropical continental',
      rainfall: '1.000-1.400 mm/ano',
      description: 'A maior planície alagável do mundo.',
    },
  ];

  for (const biome of biomes) {
    await prisma.biomeData.upsert({
      where: { name: biome.name },
      update: {},
      create: biome,
    });
  }

  console.log('✅ Biomes seeded');
  console.log('🌍 GeoFito database ready!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
