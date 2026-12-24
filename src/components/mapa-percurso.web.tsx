import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Cores, Raio } from '@/constants/theme';

// Mapa do percurso na versão web (navegador / app instalado na tela de início).
// O react-native-maps só existe no app nativo; aqui é Leaflet com o mapa do OpenStreetMap
// (estilo escuro da CARTO), grátis e sem chave. Mesmas props do mapa nativo.

type Coord = { latitude: number; longitude: number };

const MANAUS: L.LatLngTuple = [-3.1, -60.02];

function bolinha(cor: string) {
  return L.divIcon({
    className: '',
    html: `<div style="width:14px;height:14px;border-radius:7px;background:${cor};border:3px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.5)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

export function MapaPercurso({
  trechos,
  seguir = false,
  mostrarEu = false,
  style,
}: {
  trechos: Coord[][];
  seguir?: boolean;
  mostrarEu?: boolean;
  style?: ViewStyle;
}) {
  const caixa = useRef<any>(null);
  const mapa = useRef<L.Map | null>(null);
  const camada = useRef<L.LayerGroup | null>(null);

  // cria o mapa uma vez
  useEffect(() => {
    const el = caixa.current as HTMLElement | null;
    if (!el || mapa.current) return;
    const m = L.map(el, { zoomControl: false, attributionControl: true }).setView(MANAUS, 13);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd',
      attribution: '© OpenStreetMap · © CARTO',
    }).addTo(m);
    camada.current = L.layerGroup().addTo(m);
    mapa.current = m;
    // o tamanho da caixa só fica certo depois do primeiro desenho
    setTimeout(() => m.invalidateSize(), 50);
    return () => {
      m.remove();
      mapa.current = null;
      camada.current = null;
    };
  }, []);

  const todos = trechos.flat();
  const ultimo = todos[todos.length - 1];
  const primeiro = todos[0];

  // desenha a linha e ajusta a câmera
  useEffect(() => {
    const m = mapa.current;
    const g = camada.current;
    if (!m || !g) return;
    g.clearLayers();
    trechos.forEach((t) => {
      if (t.length > 1) L.polyline(t.map((p) => [p.latitude, p.longitude] as L.LatLngTuple), { color: Cores.verde, weight: 5 }).addTo(g);
    });
    if (primeiro && !seguir) L.marker([primeiro.latitude, primeiro.longitude], { icon: bolinha('#2ecc71') }).addTo(g);
    if (ultimo && (seguir ? mostrarEu : todos.length > 1)) L.marker([ultimo.latitude, ultimo.longitude], { icon: bolinha(seguir ? '#4ea1ff' : '#e74c3c') }).addTo(g);

    if (seguir && ultimo) m.setView([ultimo.latitude, ultimo.longitude], Math.max(m.getZoom(), 16), { animate: true });
    else if (!seguir && todos.length > 1) m.fitBounds(L.latLngBounds(todos.map((p) => [p.latitude, p.longitude] as L.LatLngTuple)), { padding: [40, 40] });
    else if (ultimo) m.setView([ultimo.latitude, ultimo.longitude], 16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seguir, mostrarEu, ultimo?.latitude, ultimo?.longitude, todos.length]);

  return (
    <View style={[estilos.caixa, style]}>
      <View ref={caixa} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { overflow: 'hidden', borderRadius: Raio.lg, backgroundColor: Cores.superficie },
});
