// Metro (empacotador do Expo). Única mudança: na versão web, troca alguns módulos nativos
// por versões feitas para o navegador (pasta src/shims).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const TROCAS_WEB = {
  'expo-haptics': path.resolve(__dirname, 'src/shims/expo-haptics.web.ts'),
};

const resolverPadrao = config.resolver.resolveRequest;
config.resolver.resolveRequest = (contexto, modulo, plataforma) => {
  if (plataforma === 'web' && TROCAS_WEB[modulo]) {
    return { type: 'sourceFile', filePath: TROCAS_WEB[modulo] };
  }
  return resolverPadrao ? resolverPadrao(contexto, modulo, plataforma) : contexto.resolveRequest(contexto, modulo, plataforma);
};

module.exports = config;
