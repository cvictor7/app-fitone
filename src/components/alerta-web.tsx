import { useEffect, useState } from 'react';
import { Alert, type AlertButton, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Texto } from '@/components/texto';
import { Cores, Espaco, Fontes, Raio } from '@/constants/theme';

// No navegador, o Alert.alert do React Native não faz nada (nem mostra, nem chama os botões).
// Aqui ele é trocado por uma caixinha igual à do app, com os mesmos botões. Só roda na versão web.

type Pedido = { titulo: string; mensagem?: string; botoes: AlertButton[] };

const fila: Pedido[] = [];
let avisar: (() => void) | null = null;

export function instalarAlertaWeb() {
  if (Platform.OS !== 'web') return;
  Alert.alert = (titulo, mensagem, botoes) => {
    fila.push({ titulo: titulo ?? '', mensagem: mensagem ?? undefined, botoes: botoes?.length ? botoes : [{ text: 'OK' }] });
    avisar?.();
  };
}

export function AlertaWebHost() {
  const [atual, setAtual] = useState<Pedido | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    avisar = () => setAtual((a) => a ?? fila.shift() ?? null);
    avisar();
    return () => {
      avisar = null;
    };
  }, []);

  if (!atual) return null;

  const fechar = (b?: AlertButton) => {
    setAtual(fila.shift() ?? null);
    // chama depois de fechar, para um Alert dentro do botão abrir em seguida
    setTimeout(() => b?.onPress?.(), 0);
  };
  const cancelar = atual.botoes.find((b) => b.style === 'cancel');
  // cancelar fica por último (embaixo), como no iPhone
  const ordenados = [...atual.botoes.filter((b) => b.style !== 'cancel'), ...(cancelar ? [cancelar] : [])];

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => fechar(cancelar)}>
      <Pressable style={estilos.fundo} onPress={() => (cancelar ? fechar(cancelar) : null)}>
        <Pressable style={estilos.caixa} onPress={() => {}}>
          <Texto variante="subtitulo" style={{ textAlign: 'center' }}>
            {atual.titulo}
          </Texto>
          {atual.mensagem ? (
            <Texto variante="corpo" cor={Cores.textoSecundario} style={{ textAlign: 'center' }}>
              {atual.mensagem}
            </Texto>
          ) : null}
          <View style={{ gap: Espaco.sm, marginTop: Espaco.sm }}>
            {ordenados.map((b, i) => {
              const principal = i === 0 && !b.style;
              return (
                <Pressable key={`${b.text}-${i}`} onPress={() => fechar(b)} style={[estilos.botao, principal && estilos.principal]}>
                  <Texto
                    variante="corpo"
                    cor={b.style === 'destructive' ? Cores.perigo : principal ? Cores.preto : Cores.texto}
                    style={{ fontFamily: Fontes.textoSemi }}>
                    {b.text ?? 'OK'}
                  </Texto>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: Espaco.lg },
  caixa: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Cores.superficie,
    borderRadius: Raio.lg,
    padding: Espaco.lg,
    gap: Espaco.sm,
    borderWidth: 1,
    borderColor: Cores.borda,
  },
  botao: {
    minHeight: 48,
    borderRadius: Raio.md,
    borderWidth: 1.5,
    borderColor: Cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  principal: { backgroundColor: Cores.verde, borderColor: Cores.verde },
});
