# Plugin QGIS Para Vazao Especifica

Este documento registra a proposta inicial para um plugin QGIS ligado ao GeoFito/fluxos de geoprocessamento.

## Objetivo

Criar um plugin QGIS que calcule vazao a partir de uma bacia hidrografica delineada por ponto de exutorio e uma vazao especifica informada pelo usuario.

Formula base:

```text
Q_L_s = qesp_L_s_km2 * area_km2 * coeficiente_a
Q_m3_s = Q_L_s / 1000
```

Onde:

```text
qesp_L_s_km2   vazao especifica em L/s/km2
area_km2       area da bacia em km2
coeficiente_a  coeficiente adimensional de ajuste
Q_L_s          vazao resultante em L/s
Q_m3_s         vazao resultante em m3/s
```

## Escopo Inicial

MVP recomendado:

1. Entrada: camada poligonal da bacia ja delineada.
2. Parametros: vazao especifica `qesp_L_s_km2` e `coeficiente_a`.
3. Saida: camada de bacia com campos `area_km2`, `q_l_s` e `q_m3_s`.

Depois do MVP:

1. Entrada: MDE/raster de elevacao e ponto de exutorio.
2. Delinear a bacia usando algoritmo existente do QGIS Processing, GRASS, SAGA, Whitebox ou plugin hidrologico ja instalado.
3. Calcular area e vazao automaticamente.

## Arquitetura Recomendada

Implementar como plugin de Processing do QGIS, para permitir uso na Caixa de Ferramentas, Modelador Grafico e execucao em lote.

Estrutura sugerida:

```text
qgis-plugin/hidro_q/
  metadata.txt
  __init__.py
  hidro_q_provider.py
  calculo_vazao_bacia.py
```

`metadata.txt` deve declarar:

```ini
[general]
name=HidroQ
description=Calcula vazao por vazao especifica em bacias hidrograficas
version=0.1.0
qgisMinimumVersion=3.28
author=GeoFito
category=Hydrology
hasProcessingProvider=True
```

## Cuidados Tecnicos

- Nao calcular area diretamente em CRS geografico como EPSG:4326.
- Reprojetar para CRS metrico adequado, como UTM da regiao da bacia, antes do calculo de area.
- Manter o resultado em L/s e tambem em m3/s.
- Se depender de outro plugin, conferir licenca e se ele expoe algoritmo no QGIS Processing.
- Se o delineamento vier de outro algoritmo, persistir os parametros usados para rastreabilidade.

## Proximos Passos

1. Confirmar qual plugin ou algoritmo existente sera usado para delinear bacias.
2. Criar prova de conceito recebendo poligono de bacia como entrada.
3. Validar area e vazao com um caso conhecido.
4. Evoluir para delineamento automatico a partir de MDE e ponto.
