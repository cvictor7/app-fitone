import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { AlertaWebHost, instalarAlertaWeb } from '@/components/alerta-web';
import { InstalarApp } from '@/components/instalar-app';
import { ArquivosDeFonte, Cores, TemaAtual } from '@/constants/theme';
import { useSincronizarFila } from '@/lib/fila-envio';
import { ProvedorSessao, useSessao } from '@/lib/sessao';

// Segura a tela de abertura (logo) até as fontes e o login carregarem
SplashScreen.preventAutoHideAsync();

// versão web: o Alert do React Native não funciona no navegador; troca por uma caixinha própria
instalarAlertaWeb();

const Base = TemaAtual === 'claro' ? DefaultTheme : DarkTheme;
const TemaFitOne = {
  ...Base,
  colors: {
    ...Base.colors,
    primary: Cores.verde,
    background: Cores.fundo,
    card: Cores.fundo,
    text: Cores.texto,
    border: Cores.borda,
  },
};

export default function RootLayout() {
  const [fontesProntas, erroFontes] = useFonts(ArquivosDeFonte);
  if (!fontesProntas && !erroFontes) return null;

  return (
    <ThemeProvider value={TemaFitOne}>
      <StatusBar style={TemaAtual === 'claro' ? 'dark' : 'light'} />
      <ProvedorSessao>
        <View style={{ flex: 1 }}>
          <Navegacao />
          <InstalarApp />
          <AlertaWebHost />
        </View>
      </ProvedorSessao>
    </ThemeProvider>
  );
}

// Cada pessoa vê só as telas da etapa em que está:
// sem login → entrar; logado sem termos/nome → cadastro; sem academia → academia; pronto → abas.
function Navegacao() {
  const { carregando, sessao, perfil, aceitouTermos, gymId, papel } = useSessao();
  const segmentos = useSegments();

  const logado = !!sessao;
  const cadastroFeito = logado && aceitouTermos && !!perfil?.nome;
  const temAcademia = cadastroFeito && !!gymId;
  const ehPersonal = papel === 'personal' || papel === 'admin';

  // treinos feitos sem internet sobem sozinhos quando a conexão volta
  useSincronizarFila(temAcademia);

  useEffect(() => {
    if (!carregando) {
      SplashScreen.hideAsync();
      // app web: tira o ícone de abertura que fica atrás do app
      if (typeof document !== 'undefined') setTimeout(() => document.getElementById('abertura')?.remove(), 300);
    }
  }, [carregando]);

  // Personal cai direto nas abas dele; aluno nunca entra nas telas do personal
  useEffect(() => {
    if (carregando || !temAcademia) return;
    const noPersonal = segmentos[0] === 'personal';
    if (ehPersonal && !noPersonal) router.replace('/personal');
    if (!ehPersonal && noPersonal) router.replace('/');
  }, [carregando, temAcademia, ehPersonal, segmentos]);

  if (carregando) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Cores.fundo } }}>
      <Stack.Protected guard={!logado}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
      <Stack.Protected guard={logado && !cadastroFeito}>
        <Stack.Screen name="cadastro" />
      </Stack.Protected>
      <Stack.Protected guard={cadastroFeito && !temAcademia}>
        <Stack.Screen name="academia" />
      </Stack.Protected>
      <Stack.Protected guard={temAcademia && ehPersonal}>
        <Stack.Screen name="personal" />
      </Stack.Protected>
      <Stack.Protected guard={temAcademia && !ehPersonal}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="treino/[id]" />
        <Stack.Screen name="registro/[modalidade]" />
        <Stack.Screen name="blocos" options={{ gestureEnabled: false }} />
        <Stack.Screen name="sessao/[treinoId]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="sessao/concluido/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="sessao/compartilhar/[id]" />
        <Stack.Screen name="meu-plano/[id]" />
        <Stack.Screen name="historico" />
        <Stack.Screen name="desafio/[id]" />
        <Stack.Screen name="publicacao/[id]" />
        <Stack.Screen name="conversa/[id]" />
        <Stack.Screen name="publicar" />
        <Stack.Screen name="clube/[id]" />
        <Stack.Screen name="notificacoes" />
        <Stack.Screen name="conquistas" />
        <Stack.Screen name="checkin" />
        <Stack.Screen name="editar-perfil" />
        <Stack.Screen name="timer/[modalidade]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="gps/[modalidade]" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="privacidade" options={{ presentation: 'modal' }} />
      <Stack.Protected guard={logado}>
        <Stack.Screen name="excluir-conta" />
      </Stack.Protected>
    </Stack>
  );
}
